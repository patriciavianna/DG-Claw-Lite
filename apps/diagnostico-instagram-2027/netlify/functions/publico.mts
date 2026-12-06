// Rotas públicas do diagnóstico. São as únicas portas de entrada do visitante:
// cadastrar, salvar o próprio diagnóstico (com o token recebido no cadastro),
// pedir contato e ler as configurações públicas (links e dados do aviso).
import type { Config } from "@netlify/functions";
import { db } from "../lib/db.ts";
import { erro, json, lerJson, origemValida, texto, tratarErro } from "../lib/http.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Página de vendas da mentoria: pode registrar visitas e cliques (nada além disso).
const SITE_VENDAS = "https://divulgacaoemmaos.netlify.app";
const CONFIG_PUBLICA = ["link_mentoria", "link_contato", "controlador_nome", "contato_privacidade", "retencao_meses"];

// Mesmas opções aceitas pelo banco (salvar_momento); conferidas antes de gravar qualquer coisa.
const OPCOES_MOMENTO: Record<string, string[]> = {
  faturamento: ["ate_5k", "5k_15k", "15k_50k", "acima_50k", "nao_informado"],
  investimento: ["nada", "ate_300", "300_1000", "acima_1000", "nao_informado"],
  preferencia: ["sozinho", "individual", "fazer_por_mim", "nao_informado"],
};
const momentoValido = (m: Record<string, unknown>) =>
  Object.entries(OPCOES_MOMENTO).every(([k, opcoes]) => typeof m[k] === "string" && opcoes.includes(m[k] as string));

function sessao(corpo: Record<string, unknown>) {
  const leadId = texto(corpo.leadId, 40);
  const token = texto(corpo.token, 100);
  if (!leadId || !UUID.test(leadId) || !token) return null;
  return { leadId, token };
}

export default async (req: Request) => {
  const rota = new URL(req.url).pathname.replace(/\/+$/, "");
  try {
    if (rota === "/api/config" && req.method === "GET") {
      const linhas = await db.sql<{ chave: string; valor: string }>`
        select chave, valor from configuracoes where publica`;
      const publicas = linhas.filter((l) => CONFIG_PUBLICA.includes(l.chave));
      return new Response(JSON.stringify(Object.fromEntries(publicas.map((l) => [l.chave, l.valor]))), {
        headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=60" },
      });
    }

    if (req.method !== "POST") return erro("Método não permitido.", 405);

    if (rota === "/api/evento") {
      // Métrica anônima. O lead só é associado se o token do próprio cadastro conferir.
      // A página de vendas (outro domínio) só pode registrar eventos da página "vendas".
      const deVendas = req.headers.get("Origin") === SITE_VENDAS;
      if (!deVendas && !origemValida(req)) return erro("Origem não permitida.", 403);
      const corpo = await lerJson(req, 2_000);
      const pagina = texto(corpo.pagina, 30);
      if (deVendas && pagina !== "vendas") return erro("Origem não permitida.", 403);
      const s = deVendas ? null : sessao(corpo);
      const origem = typeof corpo.origem === "object" && corpo.origem ? corpo.origem : {};
      await db.sql`select registrar_evento(
        ${texto(corpo.tipo, 30)}, ${pagina},
        ${s?.leadId ?? null}::uuid, ${s?.token ?? null}, ${JSON.stringify(origem)}::jsonb)`;
      return new Response(null, {
        status: 204,
        headers: deVendas ? { "Access-Control-Allow-Origin": SITE_VENDAS, Vary: "Origin" } : {},
      });
    }

    if (!origemValida(req)) return erro("Origem não permitida.", 403);
    const corpo = await lerJson(req);

    if (rota === "/api/cadastro") {
      if (corpo.site) return erro("Pedido inválido.", 400); // campo-isca preenchido por robô
      const origem = typeof corpo.origem === "object" && corpo.origem ? corpo.origem : {};
      const [linha] = await db.sql<{ r: { id: string; token: string } }>`
        select registrar_lead(
          ${texto(corpo.nome, 200)}, ${texto(corpo.whatsapp, 30)}, ${texto(corpo.instagram, 100)},
          ${texto(corpo.email, 254)}, ${texto(corpo.negocio, 120)}, ${texto(corpo.segmento, 120)},
          ${corpo.aceiteAviso === true}, ${texto(corpo.versaoAviso, 40)},
          ${corpo.canalWhatsapp === true}, ${corpo.canalEmail === true},
          ${JSON.stringify(origem)}::jsonb
        ) as r`;
      return json({ leadId: linha.r.id, token: linha.r.token }, 201);
    }

    if (rota === "/api/diagnostico") {
      const s = sessao(corpo);
      if (!s) return erro("Cadastro não encontrado. Recomece o diagnóstico.", 403);
      const objeto = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? v : null);
      const respostas = objeto(corpo.respostas);
      const respostasTrafego = objeto(corpo.respostasTrafego);
      if (!respostas || !respostasTrafego) return erro("Respostas inválidas.", 400);
      // Parte 3 · Seu momento (opcional para quem ainda está com a versão anterior do app aberta)
      const momento = objeto(corpo.momento) as Record<string, unknown> | null;
      if (momento && !momentoValido(momento)) return erro("Respostas inválidas.", 400);
      const [linha] = await db.sql<{ r: unknown }>`
        select salvar_diagnostico(
          ${s.leadId}::uuid, ${s.token},
          ${JSON.stringify(respostas)}::jsonb, ${JSON.stringify(respostasTrafego)}::jsonb,
          ${texto(corpo.interesse, 10)}
        ) as r`;
      if (momento) {
        await db.sql`select salvar_momento(
          ${s.leadId}::uuid, ${s.token},
          ${texto(momento.faturamento, 20)}, ${texto(momento.investimento, 20)}, ${texto(momento.preferencia, 20)})`;
      }
      return json(linha.r);
    }

    if (rota === "/api/contato") {
      const s = sessao(corpo);
      if (!s) return erro("Cadastro não encontrado. Recomece o diagnóstico.", 403);
      await db.sql`select solicitar_contato(${s.leadId}::uuid, ${s.token})`;
      return json({ ok: true });
    }

    return erro("Rota não encontrada.", 404);
  } catch (e) {
    return tratarErro(e);
  }
};

export const config: Config = {
  path: ["/api/config", "/api/cadastro", "/api/diagnostico", "/api/contato", "/api/evento"],
};
