// Utilidades HTTP compartilhadas pelas funções.

export const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });

export const erro = (mensagem: string, status = 400) => json({ erro: mensagem }, status);

/** Só aceita escrita vinda do próprio site (bloqueia formulários de outros domínios). */
export function origemValida(req: Request): boolean {
  if (req.method === "GET" || req.method === "HEAD") return true;
  const origem = req.headers.get("Origin");
  if (!origem) return true; // navegadores sempre enviam Origin em fetch POST; ferramentas sem Origin não carregam cookies
  try {
    return new URL(origem).host === new URL(req.url).host;
  } catch {
    return false;
  }
}

/** Lê JSON com limite de tamanho. */
export async function lerJson(req: Request, limite = 16_000): Promise<Record<string, unknown>> {
  const texto = await req.text();
  if (texto.length > limite) throw new ErroHttp("Pedido grande demais.", 413);
  try {
    const v = JSON.parse(texto || "{}");
    if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error();
    return v as Record<string, unknown>;
  } catch {
    throw new ErroHttp("Pedido inválido.", 400);
  }
}

export class ErroHttp extends Error {
  status: number;
  constructor(mensagem: string, status = 400) {
    super(mensagem);
    this.status = status;
  }
}

/** Converte erros do banco/código em respostas amigáveis, sem vazar detalhes internos. */
export function tratarErro(e: unknown): Response {
  if (e instanceof ErroHttp) return erro(e.message, e.status);
  // O driver embrulha o erro do PostgreSQL em "cause"
  const externo = e as { code?: string; message?: string; cause?: unknown };
  const pg = (externo?.code ? externo : (externo?.cause as typeof externo)) ?? externo;
  // Mensagens que o próprio banco escreve em português para o usuário
  if (pg?.code === "22023") return erro(pg.message ?? "Dados inválidos.", 400);
  if (pg?.code === "54000") return erro(pg.message ?? "Muitas tentativas.", 429);
  if (pg?.code === "42501") return erro(pg.message ?? "Sem permissão.", 403);
  if (pg?.code === "22P02" || pg?.code === "23514") return erro("Valor inválido.", 400);
  // Registra só o código e a mensagem, nunca os parâmetros (que contêm dados pessoais)
  console.error("Erro na função:", pg?.code ?? "", (pg?.message ?? String(e)).slice(0, 300));
  return erro("Erro inesperado. Tente novamente em instantes.", 500);
}

export const texto = (v: unknown, max = 300): string | null =>
  typeof v === "string" ? v.slice(0, max) : null;
