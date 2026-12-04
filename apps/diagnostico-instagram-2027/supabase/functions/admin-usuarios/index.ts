// Edge Function: gestão de administradores do painel.
// Roda no servidor do Supabase. A chave service_role é lida do ambiente da
// função (definida automaticamente pelo Supabase) e NUNCA vai para o navegador.
//
// Só administradores com papel "owner" podem convidar, alterar ou remover.
//
// Ações (POST JSON):
//   { "acao": "convidar", "email": "...", "nome": "...", "papel": "admin"|"owner", "redirectTo": "https://.../admin" }
//   { "acao": "alterar_papel", "user_id": "...", "papel": "admin"|"owner" }
//   { "acao": "remover", "user_id": "..." }

import { createClient } from "npm:@supabase/supabase-js@2";

const ORIGENS_PERMITIDAS = (Deno.env.get("ADMIN_ALLOWED_ORIGINS") ?? "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

function cabecalhosCors(origem: string | null): Record<string, string> {
  const permitida =
    origem && (ORIGENS_PERMITIDAS.length === 0 || ORIGENS_PERMITIDAS.includes(origem))
      ? origem
      : ORIGENS_PERMITIDAS[0] ?? "null";
  return {
    "Access-Control-Allow-Origin": permitida,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PAPEIS = new Set(["admin", "owner"]);

Deno.serve(async (req) => {
  const cors = cabecalhosCors(req.headers.get("Origin"));
  const responder = (status: number, corpo: unknown) =>
    new Response(JSON.stringify(corpo), {
      status,
      headers: { ...cors, "Content-Type": "application/json" },
    });

  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return responder(405, { erro: "Método não permitido." });

  const url = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  // 1. Quem está chamando?
  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) return responder(401, { erro: "Faça login novamente." });

  const clienteUsuario = createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: dadosUsuario, error: erroUsuario } = await clienteUsuario.auth.getUser();
  if (erroUsuario || !dadosUsuario.user) return responder(401, { erro: "Sessão inválida. Faça login novamente." });
  const chamador = dadosUsuario.user;

  const servico = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: meuRegistro } = await servico
    .from("administradores")
    .select("papel")
    .eq("user_id", chamador.id)
    .maybeSingle();
  if (meuRegistro?.papel !== "owner") {
    return responder(403, { erro: "Apenas administradores principais podem gerenciar acessos." });
  }

  // 2. O que foi pedido?
  let corpo: Record<string, unknown>;
  try {
    corpo = await req.json();
  } catch {
    return responder(400, { erro: "Pedido inválido." });
  }

  const contarOwners = async () => {
    const { count } = await servico
      .from("administradores")
      .select("user_id", { count: "exact", head: true })
      .eq("papel", "owner");
    return count ?? 0;
  };

  switch (corpo.acao) {
    case "convidar": {
      const email = String(corpo.email ?? "").trim().toLowerCase();
      const nome = String(corpo.nome ?? "").trim().slice(0, 120) || null;
      const papel = String(corpo.papel ?? "admin");
      const redirectTo = typeof corpo.redirectTo === "string" ? corpo.redirectTo : undefined;
      if (!EMAIL_RE.test(email)) return responder(400, { erro: "E-mail inválido." });
      if (!PAPEIS.has(papel)) return responder(400, { erro: "Papel inválido." });

      // Convida (o Supabase envia e-mail com link para definir a senha).
      // O redirectTo precisa estar na lista "Redirect URLs" do Supabase Auth.
      let userId: string | undefined;
      const convite = await servico.auth.admin.inviteUserByEmail(email, { redirectTo });
      if (convite.data?.user) {
        userId = convite.data.user.id;
      } else {
        // Usuário já existe no Auth: localiza e só concede o acesso.
        for (let pagina = 1; pagina <= 20 && !userId; pagina++) {
          const { data, error } = await servico.auth.admin.listUsers({ page: pagina, perPage: 200 });
          if (error) break;
          userId = data.users.find((u) => u.email?.toLowerCase() === email)?.id;
          if (data.users.length < 200) break;
        }
        if (!userId) {
          return responder(400, { erro: `Não foi possível convidar: ${convite.error?.message ?? "erro desconhecido"}` });
        }
      }

      const { error } = await servico.from("administradores").upsert({
        user_id: userId,
        email,
        nome,
        papel,
        criado_por: chamador.id,
      });
      if (error) return responder(500, { erro: "Não foi possível registrar o administrador." });
      return responder(200, {
        ok: true,
        mensagem: convite.data?.user
          ? "Convite enviado por e-mail. A pessoa define a própria senha pelo link."
          : "Essa pessoa já tinha conta; o acesso ao painel foi liberado.",
      });
    }

    case "alterar_papel": {
      const userId = String(corpo.user_id ?? "");
      const papel = String(corpo.papel ?? "");
      if (!UUID_RE.test(userId) || !PAPEIS.has(papel)) return responder(400, { erro: "Pedido inválido." });
      if (papel === "admin") {
        const { data: alvo } = await servico.from("administradores").select("papel").eq("user_id", userId).maybeSingle();
        if (alvo?.papel === "owner" && (await contarOwners()) <= 1) {
          return responder(400, { erro: "É preciso manter pelo menos um administrador principal." });
        }
      }
      const { error } = await servico.from("administradores").update({ papel }).eq("user_id", userId);
      if (error) return responder(500, { erro: "Não foi possível alterar o papel." });
      return responder(200, { ok: true });
    }

    case "remover": {
      const userId = String(corpo.user_id ?? "");
      if (!UUID_RE.test(userId)) return responder(400, { erro: "Pedido inválido." });
      if (userId === chamador.id) return responder(400, { erro: "Você não pode remover o seu próprio acesso." });
      // Remove o acesso ao painel e a conta de login.
      const { error } = await servico.from("administradores").delete().eq("user_id", userId);
      if (error) return responder(500, { erro: "Não foi possível remover o acesso." });
      await servico.auth.admin.deleteUser(userId);
      return responder(200, { ok: true });
    }

    default:
      return responder(400, { erro: "Ação desconhecida." });
  }
});
