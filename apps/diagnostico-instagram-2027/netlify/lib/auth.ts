// Autorização do painel: Netlify Identity + papéis (app_metadata.roles).
//   * "owner" (Principal):     tudo, inclusive convidar e remover pessoas.
//   * "admin" (Administradora): tudo, menos gerenciar a equipe.
//   * "atendimento":            vê leads, baixa CSV, muda status, observações
//                               e registra retirada de autorização.
//   * "consulta":               só vê e baixa CSV.
// Os e-mails em ADMIN_PRINCIPAIS (variável de ambiente do Netlify, lida só no
// servidor) são sempre "owner" — é assim que a primeira administradora entra.
import { getUser, type User } from "@netlify/identity";
import { ErroHttp } from "./http.ts";

/** Do maior para o menor acesso. */
export const PAPEIS = ["owner", "admin", "atendimento", "consulta"] as const;
export type Papel = (typeof PAPEIS)[number];

export type Acao = "ver" | "atender" | "administrar" | "equipe";

const PODE: Record<Acao, readonly Papel[]> = {
  ver: PAPEIS,
  atender: ["owner", "admin", "atendimento"],
  administrar: ["owner", "admin"],
  equipe: ["owner"],
};

export const ehPapel = (v: unknown): v is Papel => typeof v === "string" && (PAPEIS as readonly string[]).includes(v);

export const emailsPrincipais = () =>
  (process.env.ADMIN_PRINCIPAIS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

export function papelDe(u: Pick<User, "email" | "roles">): Papel | null {
  const email = u.email?.toLowerCase();
  if (email && emailsPrincipais().includes(email)) return "owner";
  return PAPEIS.find((p) => u.roles?.includes(p)) ?? null;
}

export async function exigirAdmin(acao: Acao = "ver"): Promise<{ user: User; papel: Papel; email: string }> {
  const user = await getUser();
  if (!user) throw new ErroHttp("Faça login para continuar.", 401);
  const papel = papelDe(user);
  if (!papel) throw new ErroHttp("Esta conta não tem acesso ao painel.", 403);
  if (!PODE[acao].includes(papel))
    throw new ErroHttp(
      acao === "equipe"
        ? "Apenas administradoras principais podem fazer isso."
        : "O seu nível de acesso não permite esta ação.",
      403,
    );
  return { user, papel, email: user.email ?? user.id };
}
