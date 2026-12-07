// API do painel /admin. Toda rota exige login do Netlify Identity com papel
// "admin" ou "owner" (ou e-mail listado em ADMIN_PRINCIPAIS).
import type { Config } from "@netlify/functions";
import { admin, type User } from "@netlify/identity";
import { randomBytes } from "node:crypto";
import { db } from "../lib/db.ts";
import { ehPapel, emailsPrincipais, exigirAdmin, papelDe, type Acao } from "../lib/auth.ts";
import { ErroHttp, erro, json, lerJson, origemValida, texto, tratarErro } from "../lib/http.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUS = ["novo", "contatado", "interessado", "reuniao_solicitada", "matriculado", "recusado"];
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function descreverUsuario(u: User) {
  return {
    id: u.id,
    email: u.email ?? "",
    nome: (u.userMetadata?.full_name as string | undefined) ?? u.name ?? null,
    papel: papelDe(u),
    principalFixa: !!u.email && emailsPrincipais().includes(u.email.toLowerCase()),
    confirmado: !!u.confirmedAt,
    ultimoAcesso: u.lastSignInAt ?? null,
    criadoEm: u.createdAt ?? null,
  };
}

async function todosUsuarios(): Promise<User[]> {
  const todos: User[] = [];
  for (let page = 1; page <= 20; page++) {
    const lote = await admin.listUsers({ page, perPage: 100 });
    todos.push(...lote);
    if (lote.length < 100) break;
  }
  return todos;
}

export default async (req: Request) => {
  const partes = new URL(req.url).pathname.replace(/\/+$/, "").split("/").slice(3); // depois de /api/admin
  const [recurso, id, sub] = partes;
  const m = req.method;

  try {
    if (!origemValida(req)) return erro("Origem não permitida.", 403);
    // Nível exigido por rota (conferido aqui, no servidor, não só na tela)
    const acao: Acao =
      recurso === "usuarios" ? (m === "GET" ? "administrar" : "equipe")
      : recurso === "leads" && (m === "PATCH" || m === "POST") ? "atender"
      : recurso === "leads" && m === "DELETE" ? "administrar"
      : (recurso === "config" && m !== "GET") || recurso === "retencao" ? "administrar"
      : "ver";
    const eu = await exigirAdmin(acao);

    // ---- Quem sou eu --------------------------------------------------------
    if (recurso === "eu" && m === "GET") {
      return json({ email: eu.email, papel: eu.papel, nome: (eu.user.userMetadata?.full_name as string) ?? null });
    }

    // ---- Leads --------------------------------------------------------------
    if (recurso === "leads") {
      if (!id && m === "GET") {
        const linhas = await db.sql`
          select v.*,
            (select min(e.criado_em) from eventos e
              where e.lead_id = v.id and e.tipo = 'clique_mentoria') as clicou_mentoria_em
          from vw_leads v order by v.criado_em desc limit 50000`;
        return json(linhas);
      }
      if (!id && m === "POST") {
        // Cadastro manual (indicação, grupo de empresários, WhatsApp): sem diagnóstico,
        // sem ciência do aviso e sem autorização de mensagens. Fica registrado quem cadastrou.
        const corpo = await lerJson(req);
        const status = texto(corpo.status, 30) || "novo";
        if (!STATUS.includes(status)) return erro("Status inválido.", 400);
        const retorno = texto(corpo.retornoEm, 10) || null;
        if (retorno !== null && !/^\d{4}-\d{2}-\d{2}$/.test(retorno)) return erro("Data de retorno inválida.", 400);
        const responsavel = (texto(corpo.responsavel, 254) ?? "").trim().toLowerCase() || null;
        if (responsavel !== null && !EMAIL.test(responsavel)) return erro("Responsável inválido.", 400);
        const [linha] = await db.sql<{ id: string }>`
          select admin_criar_lead(
            ${eu.email}, ${texto(corpo.nome, 200)}, ${texto(corpo.whatsapp, 30)}, ${texto(corpo.instagram, 100)},
            ${texto(corpo.email, 254)}, ${texto(corpo.negocio, 120)}, ${texto(corpo.segmento, 120)},
            ${texto(corpo.origem, 100)}, ${status}, ${texto(corpo.observacoes, 5000)},
            ${responsavel}, ${retorno}::date) as id`;
        console.log(`Lead ${linha.id} cadastrado manualmente por ${eu.email}`);
        const [lead] = await db.sql`select v.*, null as clicou_mentoria_em from vw_leads v where v.id = ${linha.id}::uuid`;
        return json(lead, 201);
      }
      if (!id || !UUID.test(id)) return erro("Lead inválido.", 400);

      if (sub === "historico" && m === "GET") {
        const linhas = await db.sql`
          select id, evento, de, para, alterado_por, alterado_em
          from historico_lead where lead_id = ${id}::uuid order by alterado_em desc`;
        return json(linhas);
      }
      if (!sub && m === "PATCH") {
        const corpo = await lerJson(req);
        const status = corpo.status === undefined ? null : texto(corpo.status, 30);
        if (status !== null && !STATUS.includes(status)) return erro("Status inválido.", 400);
        const mudarObs = corpo.observacoes !== undefined;
        const obs = mudarObs ? texto(corpo.observacoes, 5000) : null;
        const revogar = corpo.revogarMensagens === true;
        // Acompanhamento: data de retorno (AAAA-MM-DD ou null) e responsável (e-mail ou null)
        const mudarRetorno = corpo.retornoEm !== undefined;
        const retorno = mudarRetorno ? texto(corpo.retornoEm, 10) : null;
        if (retorno !== null && !/^\d{4}-\d{2}-\d{2}$/.test(retorno)) return erro("Data de retorno inválida.", 400);
        const mudarResp = corpo.responsavel !== undefined;
        const responsavel = mudarResp ? (texto(corpo.responsavel, 254) ?? "").trim().toLowerCase() || null : null;
        if (responsavel !== null && !EMAIL.test(responsavel)) return erro("Responsável inválido.", 400);
        await db.sql`select admin_atualizar_lead(${id}::uuid, ${eu.email}, ${status}, ${obs}, ${mudarObs}, ${revogar})`;
        if (mudarRetorno || mudarResp) {
          await db.sql`
            update leads set
              retorno_em  = case when ${mudarRetorno} then ${retorno}::date else retorno_em end,
              responsavel = case when ${mudarResp} then ${responsavel} else responsavel end
            where id = ${id}::uuid`;
        }
        const [lead] = await db.sql`select * from vw_leads where id = ${id}::uuid`;
        return json(lead);
      }
      if (!sub && m === "DELETE") {
        const apagados = await db.sql`delete from leads where id = ${id}::uuid returning id`;
        if (!apagados.length) return erro("Lead não encontrado.", 404);
        console.log(`Lead ${id} excluído por ${eu.email}`);
        return json({ ok: true });
      }
    }

    // ---- Métricas do funil -------------------------------------------------
    if (recurso === "metricas" && m === "GET") {
      const dias = Number(new URL(req.url).searchParams.get("dias")) || 30;
      const periodo = Math.min(Math.max(Math.trunc(dias), 1), 3650);
      const [linha] = await db.sql<{ r: Record<string, unknown>; m: unknown }>`
        select metricas_funil(${periodo}) as r, metricas_momento(${periodo}) as m`;
      return json({ ...linha.r, momento: linha.m });
    }

    // ---- Pessoas que podem atender (para escolher o responsável) ----------
    if (recurso === "pessoas" && m === "GET") {
      const pessoas = (await todosUsuarios())
        .map(descreverUsuario)
        .filter((u) => u.papel && u.papel !== "consulta")
        .map((u) => ({ email: u.email, nome: u.nome }));
      return json(pessoas);
    }

    // ---- Configurações ----------------------------------------------------
    if (recurso === "config") {
      if (m === "GET") {
        return json(await db.sql`select chave, valor, descricao, atualizado_em, atualizado_por from configuracoes order by chave`);
      }
      if (m === "PUT") {
        const corpo = await lerJson(req);
        const chave = texto(corpo.chave, 60);
        const valor = texto(corpo.valor, 2000) ?? "";
        if (!chave) return erro("Configuração inválida.", 400);
        await db.sql`select admin_salvar_config(${chave}, ${valor}, ${eu.email})`;
        return json({ ok: true });
      }
    }

    // ---- Retenção manual --------------------------------------------------
    if (recurso === "retencao" && m === "POST") {
      const [linha] = await db.sql<{ apagados: number }>`select aplicar_retencao() as apagados`;
      return json({ apagados: linha.apagados });
    }

    // ---- Administradoras (Netlify Identity) -------------------------------
    if (recurso === "usuarios") {
      if (!id && m === "GET") {
        return json((await todosUsuarios()).map(descreverUsuario));
      }
      if (!id && m === "POST") {
        const corpo = await lerJson(req);
        const email = (texto(corpo.email, 254) ?? "").trim().toLowerCase();
        const nome = (texto(corpo.nome, 120) ?? "").trim();
        const papel = ehPapel(corpo.papel) ? corpo.papel : "admin";
        if (!EMAIL.test(email)) return erro("E-mail inválido.", 400);
        const existente = (await todosUsuarios()).find((u) => u.email?.toLowerCase() === email);
        if (existente) {
          await admin.updateUser(existente.id, {
            app_metadata: { ...(existente.appMetadata ?? {}), roles: [papel] },
          });
          return json({ ok: true, jaExistia: true });
        }
        // Cria a conta com senha aleatória que ninguém conhece; o navegador da
        // administradora em seguida dispara o e-mail para a pessoa criar a própria senha.
        await admin.createUser({
          email,
          password: randomBytes(32).toString("base64url"),
          data: { app_metadata: { roles: [papel] }, user_metadata: nome ? { full_name: nome } : {} },
        });
        return json({ ok: true, jaExistia: false }, 201);
      }
      if (!id) return erro("Rota não encontrada.", 404);
      const alvo = await admin.getUser(id).catch(() => null);
      if (!alvo) return erro("Usuária não encontrada.", 404);
      if (alvo.id === eu.user.id) return erro("Você não pode alterar ou remover o seu próprio acesso.", 400);
      if (alvo.email && emailsPrincipais().includes(alvo.email.toLowerCase()))
        return erro("Esta administradora principal é definida em ADMIN_PRINCIPAIS, no Netlify.", 400);

      if (m === "PATCH") {
        const corpo = await lerJson(req);
        const papel = ehPapel(corpo.papel) ? corpo.papel : null;
        const outros = ((alvo.appMetadata?.roles as string[] | undefined) ?? []).filter((r) => !ehPapel(r));
        await admin.updateUser(alvo.id, {
          app_metadata: { ...(alvo.appMetadata ?? {}), roles: papel ? [...outros, papel] : outros },
        });
        return json({ ok: true });
      }
      if (m === "DELETE") {
        await admin.deleteUser(alvo.id);
        return json({ ok: true });
      }
    }

    return erro("Rota não encontrada.", 404);
  } catch (e) {
    if (e instanceof ErroHttp) return erro(e.message, e.status);
    const msg = (e as Error)?.message ?? "";
    if (/identity/i.test(msg) && /not|missing|enable/i.test(msg)) {
      return erro("O Netlify Identity ainda não foi ativado neste projeto.", 503);
    }
    return tratarErro(e);
  }
};

export const config: Config = { path: "/api/admin/*" };
