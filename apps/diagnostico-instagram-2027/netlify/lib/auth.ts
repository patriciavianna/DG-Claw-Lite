// Autorização do painel: Netlify Identity + papéis.
//   * "owner" (principal): lê/edita leads e gerencia administradoras.
//   * "admin": lê/edita leads.
// Os e-mails em ADMIN_PRINCIPAIS (variável de ambiente do Netlify, lida só no
// servidor) são sempre "owner" — é assim que a primeira administradora entra.
import { getUser, type User } from "@netlify/identity";
import { ErroHttp } from "./http.ts";

export type Papel = "owner" | "admin";

export const emailsPrincipais = () =>
  (process.env.ADMIN_PRINCIPAIS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

export function papelDe(u: Pick<User, "email" | "roles">): Papel | null {
  const email = u.email?.toLowerCase();
  if (email && emailsPrincipais().includes(email)) return "owner";
  if (u.roles?.includes("owner")) return "owner";
  if (u.roles?.includes("admin")) return "admin";
  return null;
}

export async function exigirAdmin(precisaPrincipal = false): Promise<{ user: User; papel: Papel; email: string }> {
  const user = await getUser();
  if (!user) throw new ErroHttp("Faça login para continuar.", 401);
  const papel = papelDe(user);
  if (!papel) throw new ErroHttp("Esta conta não tem acesso ao painel.", 403);
  if (precisaPrincipal && papel !== "owner")
    throw new ErroHttp("Apenas administradoras principais podem fazer isso.", 403);
  return { user, papel, email: user.email ?? user.id };
}
