import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = (import.meta.env.VITE_SUPABASE_URL ?? "").trim();
const chave = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? "").trim();

/** Tipo de link de e-mail do Auth (convite ou recuperação), lido antes do cliente limpar a URL. */
export const tipoLinkAuth: "invite" | "recovery" | null = (() => {
  const m = (window.location.hash + window.location.search).match(/type=(invite|recovery)/);
  return m ? (m[1] as "invite" | "recovery") : null;
})();

/** Sem URL e chave configuradas, o app entra em modo demonstração. */
export const bancoConfigurado = /^https:\/\/\S+$/.test(url) && chave.length > 20 && !url.includes("SEU-PROJETO");

export const supabase: SupabaseClient | null = bancoConfigurado
  ? createClient(url, chave, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: "dim-admin-auth",
      },
    })
  : null;

/** Traduz erros do banco/rede para mensagens amigáveis. */
export function mensagemDeErro(e: unknown): string {
  const err = e as { message?: string; code?: string } | null;
  const msg = err?.message ?? "";
  if (/Failed to fetch|NetworkError|Load failed/i.test(msg))
    return "Não foi possível conectar. Verifique sua internet e tente novamente.";
  // Mensagens que o próprio banco escreve em português para o usuário
  if (err?.code && ["22023", "54000", "42501"].includes(err.code) && msg) return msg;
  if (/Invalid login credentials/i.test(msg)) return "E-mail ou senha incorretos.";
  if (/Email not confirmed/i.test(msg)) return "Confirme seu e-mail pelo link recebido antes de entrar.";
  if (/rate limit/i.test(msg)) return "Muitas tentativas seguidas. Aguarde alguns minutos.";
  if (/Password should be/i.test(msg)) return "A senha precisa ter pelo menos 8 caracteres.";
  return "Algo deu errado. Tente novamente em instantes.";
}
