// Comunicação com as Netlify Functions (/api/...).
import { useEffect, useState } from "react";

export class ErroApi extends Error {
  constructor(mensagem: string, public status: number) {
    super(mensagem);
  }
}

export async function chamarApi<T>(caminho: string, opcoes: { metodo?: string; corpo?: unknown } = {}): Promise<T> {
  let resp: Response;
  try {
    resp = await fetch(caminho, {
      method: opcoes.metodo ?? (opcoes.corpo ? "POST" : "GET"),
      headers: opcoes.corpo ? { "Content-Type": "application/json" } : undefined,
      body: opcoes.corpo ? JSON.stringify(opcoes.corpo) : undefined,
      credentials: "same-origin",
    });
  } catch {
    throw new ErroApi("Não foi possível conectar. Verifique sua internet e tente novamente.", 0);
  }
  const tipo = resp.headers.get("Content-Type") ?? "";
  const dados = tipo.includes("application/json") ? await resp.json().catch(() => null) : null;
  if (!resp.ok) {
    throw new ErroApi(
      (dados as { erro?: string } | null)?.erro ?? "Algo deu errado. Tente novamente em instantes.",
      resp.status,
    );
  }
  if (!tipo.includes("application/json")) throw new ErroApi("Servidor indisponível.", 503);
  return dados as T;
}

export function mensagemDeErro(e: unknown): string {
  if (e instanceof ErroApi || e instanceof Error) return e.message;
  return "Algo deu errado. Tente novamente em instantes.";
}

// ---------------------------------------------------------------------------
// Modo demonstração: se as funções/banco não respondem (ex.: rodando só o
// front-end localmente, ou banco ainda não criado), nada é armazenado e o
// app avisa claramente.
// ---------------------------------------------------------------------------
let sondagem: Promise<Record<string, string> | null> | null = null;

/** Configurações públicas, ou null se o servidor não estiver disponível. */
export function lerConfigServidor(): Promise<Record<string, string> | null> {
  sondagem ??= chamarApi<Record<string, string>>("/api/config").catch(() => null);
  return sondagem;
}

export async function servidorDisponivel(): Promise<boolean> {
  return (await lerConfigServidor()) !== null;
}

/** undefined = verificando; true = banco ativo; false = modo demonstração. */
export function useServidor(): boolean | undefined {
  const [ok, setOk] = useState<boolean | undefined>(undefined);
  useEffect(() => {
    let vivo = true;
    servidorDisponivel().then((v) => vivo && setOk(v));
    return () => {
      vivo = false;
    };
  }, []);
  return ok;
}
