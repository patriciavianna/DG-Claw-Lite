import { useCallback, useEffect, useState, type FormEvent } from "react";
import { UserPlus } from "lucide-react";
import { supabase, mensagemDeErro } from "../lib/supabase";
import { Aviso, Botao, Campo, Carregando } from "../components/ui";
import type { Admin } from "./AdminApp";
import { dataHora } from "./tipos";

interface Linha extends Admin {
  criado_em: string;
}

async function chamarFuncao(corpo: Record<string, unknown>): Promise<{ mensagem?: string }> {
  const { data, error } = await supabase!.functions.invoke("admin-usuarios", { body: corpo });
  if (error) {
    // A função devolve { erro: "..." } com mensagem amigável
    const ctx = (error as { context?: Response }).context;
    if (ctx && typeof ctx.json === "function") {
      const corpoErro = await ctx.json().catch(() => null);
      if (corpoErro?.erro) throw new Error(corpoErro.erro);
    }
    throw new Error("Não foi possível falar com o servidor. Confirme se a função admin-usuarios foi publicada.");
  }
  return data as { mensagem?: string };
}

export function Administradores({ admin }: { admin: Admin }) {
  const [lista, setLista] = useState<Linha[] | null>(null);
  const [email, setEmail] = useState("");
  const [nome, setNome] = useState("");
  const [papel, setPapel] = useState<"admin" | "owner">("admin");
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "erro" | "sucesso"; texto: string } | null>(null);
  const dona = admin.papel === "owner";

  const carregar = useCallback(async () => {
    const { data } = await supabase!
      .from("administradores")
      .select("user_id, email, nome, papel, criado_em")
      .order("criado_em");
    setLista((data as Linha[]) ?? []);
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const executar = async (corpo: Record<string, unknown>, sucesso: string) => {
    setAviso(null);
    try {
      const r = await chamarFuncao(corpo);
      setAviso({ tipo: "sucesso", texto: r.mensagem ?? sucesso });
      await carregar();
      return true;
    } catch (e) {
      setAviso({ tipo: "erro", texto: e instanceof Error ? e.message : mensagemDeErro(e) });
      return false;
    }
  };

  const convidar = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      setAviso({ tipo: "erro", texto: "Informe um e-mail válido." });
      return;
    }
    setEnviando(true);
    const ok = await executar(
      { acao: "convidar", email: email.trim(), nome: nome.trim(), papel, redirectTo: `${window.location.origin}/admin` },
      "Convite enviado.",
    );
    setEnviando(false);
    if (ok) {
      setEmail("");
      setNome("");
      setPapel("admin");
    }
  };

  if (!lista) return <Carregando />;

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold">Administradoras</h1>
        <p className="text-sm text-cinza-texto">
          Quem pode acessar o painel. <strong>Principal</strong> também gerencia acessos;{" "}
          <strong>Administradora</strong> vê e atualiza leads.
        </p>
      </div>

      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}

      <ul className="divide-y divide-cinza-borda rounded-2xl bg-branco">
        {lista.map((a) => (
          <li key={a.user_id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="font-semibold">
                {a.nome || a.email} {a.user_id === admin.user_id && <span className="text-xs text-cinza-texto">(você)</span>}
              </p>
              <p className="text-xs text-cinza-texto">{a.email} · desde {dataHora(a.criado_em)}</p>
            </div>
            {dona && a.user_id !== admin.user_id ? (
              <div className="flex items-center gap-2">
                <select
                  aria-label={`Papel de ${a.email}`}
                  value={a.papel}
                  onChange={(e) => executar({ acao: "alterar_papel", user_id: a.user_id, papel: e.target.value }, "Papel alterado.")}
                  className="min-h-10 rounded-xl border border-cinza-borda px-2 text-sm"
                >
                  <option value="admin">Administradora</option>
                  <option value="owner">Principal</option>
                </select>
                <Botao
                  variante="fantasma"
                  className="text-red-700"
                  onClick={() =>
                    window.confirm(`Remover o acesso de ${a.email}? A conta de login também será apagada.`) &&
                    executar({ acao: "remover", user_id: a.user_id }, "Acesso removido.")
                  }
                >
                  Remover
                </Botao>
              </div>
            ) : (
              <span className="rounded-full bg-cinza px-3 py-1 text-xs font-semibold">
                {a.papel === "owner" ? "Principal" : "Administradora"}
              </span>
            )}
          </li>
        ))}
      </ul>

      {dona ? (
        <form onSubmit={convidar} className="space-y-3 rounded-2xl bg-branco p-4" noValidate>
          <h2 className="flex items-center gap-2 font-bold">
            <UserPlus className="size-5" aria-hidden /> Convidar administradora
          </h2>
          <p className="text-sm text-cinza-texto">
            A pessoa recebe um e-mail com link para criar a própria senha. Nenhuma senha passa por aqui.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo id="conv-email" rotulo="E-mail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Campo id="conv-nome" rotulo="Nome" marcador="opcional" value={nome} onChange={(e) => setNome(e.target.value)} />
          </div>
          <label className="block text-sm font-semibold" htmlFor="conv-papel">Permissão</label>
          <select id="conv-papel" value={papel} onChange={(e) => setPapel(e.target.value as "admin" | "owner")}
            className="min-h-11 w-full rounded-xl border border-cinza-borda px-3 text-sm sm:w-auto">
            <option value="admin">Administradora (vê e atualiza leads)</option>
            <option value="owner">Principal (também gerencia acessos)</option>
          </select>
          <div>
            <Botao type="submit" carregando={enviando}>Enviar convite</Botao>
          </div>
        </form>
      ) : (
        <Aviso tipo="info">Somente administradoras principais podem convidar ou remover acessos.</Aviso>
      )}
    </div>
  );
}
