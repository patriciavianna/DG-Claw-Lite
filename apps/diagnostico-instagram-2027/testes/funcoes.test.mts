// Exercita as funções reais (publico, admin, retencao) contra o banco local.
import assert from "node:assert/strict";
import publico from "../netlify/functions/publico.mts";
import adminFn from "../netlify/functions/admin.mts";
import retencao from "../netlify/functions/retencao.mts";
import resumo from "../netlify/functions/resumo.mts";

const SITE = "https://diagnostico.exemplo.com";
const g = globalThis as Record<string, unknown>;

function logar(email: string | null, roles: string[] = []) {
  g.netlifyIdentityContext = email
    ? { url: `${SITE}/.netlify/identity`, user: { sub: `id-${email}`, email, app_metadata: { roles } } }
    : undefined;
}

async function chamar(fn: (r: Request) => Promise<Response>, metodo: string, caminho: string, corpo?: unknown, origem = SITE) {
  const r = await fn(new Request(SITE + caminho, {
    method: metodo,
    headers: { "Content-Type": "application/json", Origin: origem },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  }));
  const dados = await r.json().catch(() => null);
  return { status: r.status, dados };
}

let ok = 0;
const caso = async (nome: string, f: () => Promise<void>) => { await f(); ok++; console.log("  ✓", nome); };

// ---------------- Público ----------------
const cfg = await chamar(publico, "GET", "/api/config");
await caso("config pública só traz chaves públicas", async () => {
  assert.equal(cfg.status, 200);
  assert.equal(cfg.dados.link_mentoria, "https://divulgacaoemmaos.netlify.app/");
  assert.equal(cfg.dados.limite_qualificado, undefined);
});

const cad = await chamar(publico, "POST", "/api/cadastro", {
  nome: "Maria da Silva", whatsapp: "+5511987654321", instagram: "maria.doces", email: "maria@exemplo.com",
  aceiteAviso: true, versaoAviso: "v1-2026-12", canalWhatsapp: true, canalEmail: false,
  origem: { utm_source: "instagram", utm_medium: "organic", utm_campaign: "diagnostico2027", utm_content: "patricia_vianna" },
});
await caso("cadastro devolve id e token", async () => {
  assert.equal(cad.status, 201);
  assert.match(cad.dados.leadId, /^[0-9a-f-]{36}$/);
  assert.equal(typeof cad.dados.token, "string");
});
const sessao = cad.dados;

await caso("cadastro inválido vira erro 400 amigável", async () => {
  const r = await chamar(publico, "POST", "/api/cadastro", { nome: "Maria", whatsapp: "+5511987654321", instagram: "m", aceiteAviso: true });
  assert.equal(r.status, 400);
  assert.equal(r.dados.erro, "Informe o nome completo.");
});
await caso("sem ciência do aviso é recusado", async () => {
  const r = await chamar(publico, "POST", "/api/cadastro", { nome: "Maria Silva", whatsapp: "+5511987654321", instagram: "m" });
  assert.equal(r.status, 400);
});
await caso("POST vindo de outro site é bloqueado", async () => {
  const r = await chamar(publico, "POST", "/api/cadastro", {}, "https://golpe.exemplo.net");
  assert.equal(r.status, 403);
});
await caso("campo-isca preenchido é recusado", async () => {
  const r = await chamar(publico, "POST", "/api/cadastro", { site: "x" });
  assert.equal(r.status, 400);
});

const resp = { oferta: 2, bio: 0, destaques: 1, conteudo: 1, confianca: 0, conversao: 0, ia: 2 };
const respT = { anuncios: 1, publico: 1, medicao: 0, orcamento: 2 };
await caso("diagnóstico sem as perguntas de tráfego é recusado", async () => {
  const r = await chamar(publico, "POST", "/api/diagnostico", { ...sessao, respostas: resp });
  assert.equal(r.status, 400);
});
await caso("diagnóstico (duas frentes) calculado no servidor", async () => {
  const r = await chamar(publico, "POST", "/api/diagnostico", { ...sessao, respostas: resp, respostasTrafego: respT, interesse: "sim" });
  assert.equal(r.status, 200);
  assert.deepEqual(r.dados, {
    pontos: 6, percentual: 43, categoria: "desenvolvimento", prioridades: ["conversao", "bio", "confianca"],
    trafego: { pontos: 4, percentual: 50, categoria: "desenvolvimento", prioridades: ["medicao", "publico", "anuncios"] },
    frente: "ambas",
  });
});
await caso("token errado não grava", async () => {
  const r = await chamar(publico, "POST", "/api/diagnostico", { leadId: sessao.leadId, token: "x", respostas: resp, respostasTrafego: respT, interesse: "sim" });
  assert.equal(r.status, 403);
});
await caso("pedido de contato registrado", async () => {
  const r = await chamar(publico, "POST", "/api/contato", sessao);
  assert.equal(r.status, 200);
});

// ---------------- Painel: sem login / sem papel ----------------
logar(null);
await caso("painel sem login → 401", async () => {
  assert.equal((await chamar(adminFn, "GET", "/api/admin/leads")).status, 401);
});
logar("curiosa@exemplo.com", []);
await caso("conta sem papel → 403", async () => {
  assert.equal((await chamar(adminFn, "GET", "/api/admin/leads")).status, 403);
});

// ---------------- Painel: administradora ----------------
// ---------------- Níveis Consulta e Atendimento ----------------
const idLead = async () => (await chamar(adminFn, "GET", "/api/admin/leads")).dados[0].id as string;
logar("leitora@exemplo.com", ["consulta"]);
await caso("consulta: vê leads, mas não altera, não exclui, não configura", async () => {
  const r = await chamar(adminFn, "GET", "/api/admin/leads");
  assert.equal(r.status, 200);
  const id = r.dados[0].id;
  assert.equal((await chamar(adminFn, "PATCH", `/api/admin/leads/${id}`, { status: "contatado" })).status, 403);
  assert.equal((await chamar(adminFn, "DELETE", `/api/admin/leads/${id}`)).status, 403);
  assert.equal((await chamar(adminFn, "PUT", "/api/admin/config", { chave: "link_contato", valor: "" })).status, 403);
  assert.equal((await chamar(adminFn, "GET", "/api/admin/usuarios")).status, 403);
  assert.equal((await chamar(adminFn, "GET", "/api/admin/eu")).dados.papel, "consulta");
  // dados da equipe: cada uma só edita os próprios; WhatsApp validado no servidor
  assert.equal((await chamar(adminFn, "PATCH", "/api/admin/eu", { nome: "Ana", whatsapp: "123" })).status, 400);
  assert.equal((await chamar(adminFn, "PATCH", "/api/admin/usuarios/qualquer", { nome: "Ana" })).status, 403);
});
logar("atende@exemplo.com", ["atendimento"]);
await caso("atendimento: muda status e observações, mas não exclui nem configura", async () => {
  const id = await idLead();
  const r = await chamar(adminFn, "PATCH", `/api/admin/leads/${id}`, { status: "interessado", observacoes: "ligar amanhã" });
  assert.equal(r.status, 200);
  assert.equal(r.dados.status, "interessado");
  assert.equal((await chamar(adminFn, "DELETE", `/api/admin/leads/${id}`)).status, 403);
  assert.equal((await chamar(adminFn, "POST", "/api/admin/retencao", {})).status, 403);
  assert.equal((await chamar(adminFn, "PUT", "/api/admin/config", { chave: "link_contato", valor: "" })).status, 403);
  assert.equal((await chamar(adminFn, "POST", "/api/admin/usuarios", { email: "x@exemplo.com", papel: "owner" })).status, 403);
  // acompanhamento: data de retorno e responsável
  const a = await chamar(adminFn, "PATCH", `/api/admin/leads/${id}`, { retornoEm: "2027-01-15", responsavel: "Atende@Exemplo.com" });
  assert.equal(a.status, 200);
  assert.equal(String(a.dados.retorno_em).slice(0, 10), "2027-01-15");
  assert.equal(a.dados.responsavel, "atende@exemplo.com");
  assert.equal((await chamar(adminFn, "PATCH", `/api/admin/leads/${id}`, { retornoEm: "amanhã" })).status, 400);
  assert.equal((await chamar(adminFn, "PATCH", `/api/admin/leads/${id}`, { responsavel: "<script>" })).status, 400);
  const limpo = await chamar(adminFn, "PATCH", `/api/admin/leads/${id}`, { retornoEm: null, responsavel: null });
  assert.equal(limpo.dados.retorno_em, null);
  assert.equal(limpo.dados.responsavel, null);
  // devolve o lead como estava, para os próximos testes
  await chamar(adminFn, "PATCH", `/api/admin/leads/${id}`, { status: "reuniao_solicitada", observacoes: "" });
});

logar("ana@exemplo.com", ["admin"]);
await caso("administradora vê leads, sem token_hash", async () => {
  const r = await chamar(adminFn, "GET", "/api/admin/leads");
  assert.equal(r.status, 200);
  assert.equal(r.dados.length, 1);
  const l = r.dados[0];
  assert.equal(l.token_hash, undefined);
  assert.equal(l.status, "reuniao_solicitada");
  assert.equal(l.percentual, 43);
  assert.equal(l.qualificado, true);
  assert.equal(l.abordagem, "ambas");
  assert.equal(l.percentual_trafego, 50);
  assert.equal(l.interesse_trafego, "sim");
  assert.equal(l.utm_content, "patricia_vianna");
  assert.equal(l.canal_whatsapp, true);
});
await caso("muda status com autor no histórico", async () => {
  const r = await chamar(adminFn, "PATCH", `/api/admin/leads/${sessao.leadId}`, { status: "matriculado" });
  assert.equal(r.status, 200);
  assert.equal(r.dados.status, "matriculado");
  const h = await chamar(adminFn, "GET", `/api/admin/leads/${sessao.leadId}/historico`);
  assert.ok(h.dados.some((e: { para: string; alterado_por: string }) => e.para === "matriculado" && e.alterado_por === "ana@exemplo.com"));
});
await caso("status inválido recusado", async () => {
  assert.equal((await chamar(adminFn, "PATCH", `/api/admin/leads/${sessao.leadId}`, { status: "vip" })).status, 400);
});
await caso("revoga autorização de mensagens", async () => {
  const r = await chamar(adminFn, "PATCH", `/api/admin/leads/${sessao.leadId}`, { revogarMensagens: true });
  assert.equal(r.dados.autoriza_mensagens, false);
  assert.ok(r.dados.mensagens_revogadas_em);
});
await caso("salva configuração (só https)", async () => {
  assert.equal((await chamar(adminFn, "PUT", "/api/admin/config", { chave: "link_contato", valor: "javascript:x" })).status, 400);
  assert.equal((await chamar(adminFn, "PUT", "/api/admin/config", { chave: "link_contato", valor: "https://wa.me/5511900000000" })).status, 200);
  const c = await chamar(publico, "GET", "/api/config");
  assert.equal(c.dados.link_contato, "https://wa.me/5511900000000");
});
await caso("administradora comum não gerencia acessos", async () => {
  assert.equal((await chamar(adminFn, "POST", "/api/admin/usuarios", { email: "x@exemplo.com" })).status, 403);
});
await caso("escrita no painel vinda de outro site é bloqueada", async () => {
  assert.equal((await chamar(adminFn, "PATCH", `/api/admin/leads/${sessao.leadId}`, { status: "novo" }, "https://golpe.exemplo.net")).status, 403);
});

// ---------------- Principal via ADMIN_PRINCIPAIS ----------------
logar("dona@exemplo.com", []);
await caso("Parte 3 · Seu momento: salva, valida e aparece no painel e nas métricas", async () => {
  const base = { ...sessao, respostas: { oferta: 2, bio: 0, destaques: 1, conteudo: 1, confianca: 0, conversao: 0, ia: 2 },
    respostasTrafego: { anuncios: 1, publico: 1, medicao: 0, orcamento: 2 }, interesse: "sim" };
  const ruim = await chamar(publico, "POST", "/api/diagnostico", { ...base, momento: { faturamento: "rico", investimento: "nada", preferencia: "sozinho" } });
  assert.equal(ruim.status, 400);
  const ok = await chamar(publico, "POST", "/api/diagnostico", { ...base, momento: { faturamento: "acima_50k", investimento: "acima_1000", preferencia: "fazer_por_mim" } });
  assert.equal(ok.status, 200);
  const lead = (await chamar(adminFn, "GET", "/api/admin/leads")).dados.find((l: { id: string }) => l.id === sessao.leadId);
  assert.equal(lead.faturamento, "acima_50k");
  assert.equal(lead.potencial_alto, true);
  const m = await chamar(adminFn, "GET", "/api/admin/metricas?dias=7");
  assert.equal(m.dados.momento.potencial_alto, 1);
  assert.equal(m.dados.momento.preferencia.fazer_por_mim, 1);
});
await caso("eventos: diagnóstico, página de vendas (com CORS) e bloqueios", async () => {
  const vendas = "https://divulgacaoemmaos.netlify.app";
  assert.equal((await chamar(publico, "POST", "/api/evento", { tipo: "clique_mentoria", pagina: "resultado", ...sessao })).status, 204);
  const r = await publico(new Request(SITE + "/api/evento", {
    method: "POST", headers: { "Content-Type": "text/plain", Origin: vendas },
    body: JSON.stringify({ tipo: "clique_compra", pagina: "vendas", origem: { utm_source: "diagnostico" } }),
  }));
  assert.equal(r.status, 204);
  assert.equal(r.headers.get("Access-Control-Allow-Origin"), vendas);
  assert.equal((await chamar(publico, "POST", "/api/evento", { tipo: "visita", pagina: "inicio" }, vendas)).status, 403);
  assert.equal((await chamar(publico, "POST", "/api/evento", { tipo: "visita", pagina: "vendas" }, "https://golpe.exemplo.net")).status, 403);
  assert.equal((await chamar(publico, "POST", "/api/evento", { tipo: "hack", pagina: "inicio" })).status, 400);
  const m = await chamar(adminFn, "GET", "/api/admin/metricas?dias=7");
  assert.equal(m.dados.cliques_mentoria, 1);
  assert.equal(m.dados.vendas_compra, 1);
  const lead = (await chamar(adminFn, "GET", "/api/admin/leads")).dados.find((l: { id: string }) => l.id === sessao.leadId);
  assert.ok(lead.clicou_mentoria_em);
});
await caso("cadastro manual: atendimento cadastra, consulta não; sem aviso nem autorização", async () => {
  const antes = g.netlifyIdentityContext;
  const novo = { nome: "Maurício Móveis", whatsapp: "+55 21 99611-2570", negocio: "Móveis Inteligentes", segmento: "Móveis planejados",
    origem: "Empresários SA", status: "contatado", observacoes: "Indicação", responsavel: "dona@exemplo.com", retornoEm: "2026-12-10" };
  logar("leitora@exemplo.com", ["consulta"]);
  assert.equal((await chamar(adminFn, "POST", "/api/admin/leads", novo)).status, 403);
  logar("atende@exemplo.com", ["atendimento"]);
  assert.equal((await chamar(adminFn, "POST", "/api/admin/leads", { ...novo, whatsapp: "123" })).status, 400);
  const r = await chamar(adminFn, "POST", "/api/admin/leads", novo);
  assert.equal(r.status, 201);
  assert.equal(r.dados.cadastrado_por, "atende@exemplo.com");
  assert.equal(r.dados.origem, "Empresários SA");
  assert.equal(r.dados.aviso_privacidade_em, null);
  assert.equal(r.dados.autoriza_mensagens, false);
  assert.equal(r.dados.retorno_em.slice(0, 10), "2026-12-10");
  g.netlifyIdentityContext = antes;
  assert.equal((await chamar(adminFn, "DELETE", `/api/admin/leads/${r.dados.id}`)).status, 200);
});
await caso("resumo diário: só com a chave, só números", async () => {
  const pedir = (chave?: string) => resumo(new Request(SITE + "/api/resumo", { headers: chave ? { Authorization: `Bearer ${chave}` } : {} }));
  delete process.env.RESUMO_TOKEN;
  assert.equal((await pedir("qualquer")).status, 401); // sem a variável, a rota fica desligada
  process.env.RESUMO_TOKEN = "k".repeat(40);
  assert.equal((await pedir()).status, 401);
  assert.equal((await pedir("x".repeat(40))).status, 401);
  const viaCabecalho = await resumo(new Request(SITE + "/api/resumo", { headers: { "X-Resumo-Chave": "k".repeat(40), Authorization: "Bearer errada" } }));
  assert.equal(viaCabecalho.status, 200); // cabeçalho próprio vale mesmo com outro Authorization
  const r = await pedir("k".repeat(40));
  assert.equal(r.status, 200);
  const d = await r.json();
  assert.ok(Number(d.leads_novos) >= 1);
  assert.equal(JSON.stringify(d).includes("maria"), false); // nenhum dado pessoal
  assert.ok(Array.isArray(d.precisam) && Array.isArray(d.vieram) && Array.isArray(d.principais_origens));
  assert.ok(d.vieram.some((v: { canal: string }) => ["pago", "organico", "direto"].includes(v.canal)));
  // fila de atendimento: números inteiros, sem dados pessoais
  for (const k of ["sem_atendimento", "sem_atendimento_ha_mais_de_24h", "pediram_conversa_aguardando", "qualificados_sem_atendimento", "sem_responsavel", "retornos_vencidos"])
    assert.ok(Number.isInteger(Number(d.fila[k])), k);
  assert.ok(Number(d.fila.sem_atendimento) >= Number(d.fila.sem_atendimento_ha_mais_de_24h));
});
await caso("e-mail em ADMIN_PRINCIPAIS é principal", async () => {
  const r = await chamar(adminFn, "GET", "/api/admin/eu");
  assert.equal(r.dados.papel, "owner");
});
await caso("retenção manual e agendada rodam", async () => {
  const r = await chamar(adminFn, "POST", "/api/admin/retencao", {});
  assert.equal(r.dados.apagados, 0);
  await retencao();
});
await caso("exclusão (LGPD)", async () => {
  assert.equal((await chamar(adminFn, "DELETE", `/api/admin/leads/${sessao.leadId}`)).status, 200);
  assert.equal((await chamar(adminFn, "GET", "/api/admin/leads")).dados.length, 0);
});

console.log(`OK — ${ok} verificações das funções passaram.`);
process.exit(0);
