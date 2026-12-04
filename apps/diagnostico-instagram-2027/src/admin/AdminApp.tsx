import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase, tipoLinkAuth } from "../lib/supabase";
import { Aviso, Botao, Carregando, Marca } from "../components/ui";
import { Login } from "./Login";
import { DefinirSenha } from "./DefinirSenha";
import { Painel } from "./Painel";

export interface Admin {
  user_id: string;
  email: string;
  nome: string | null;
  papel: "owner" | "admin";
}

function Moldura({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-preto px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Marca claro />
        </div>
        <div className="rounded-3xl bg-branco p-6 sm:p-8">{children}</div>
        <p className="mt-6 text-center text-xs text-neutral-500">Painel de Leads — Divulgação em Mãos · acesso restrito</p>
      </div>
    </div>
  );
}

export default function AdminApp() {
  const [sessao, setSessao] = useState<Session | null | undefined>(undefined);
  const [admin, setAdmin] = useState<Admin | null | undefined>(undefined);
  const [definirSenha, setDefinirSenha] = useState(tipoLinkAuth !== null);

  useEffect(() => {
    document.title = "Painel de Leads — Divulgação em Mãos";
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSessao(data.session));
    const { data } = supabase.auth.onAuthStateChange((evento, s) => {
      if (evento === "PASSWORD_RECOVERY") setDefinirSenha(true);
      setSessao(s);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!supabase || sessao === undefined) return;
    if (!sessao) {
      setAdmin(null);
      return;
    }
    setAdmin(undefined);
    supabase
      .from("administradores")
      .select("user_id, email, nome, papel")
      .eq("user_id", sessao.user.id)
      .maybeSingle()
      .then(({ data }) => setAdmin((data as Admin) ?? null));
  }, [sessao?.user.id]);

  const sair = async () => {
    await supabase?.auth.signOut();
    setDefinirSenha(false);
  };

  if (!supabase) {
    return (
      <Moldura>
        <Aviso tipo="alerta" titulo="Banco de dados não configurado">
          O painel precisa do Supabase. Defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY e publique
          novamente (veja o README).
        </Aviso>
      </Moldura>
    );
  }

  if (sessao === undefined) return <Carregando texto="Verificando acesso…" />;

  if (definirSenha && sessao) {
    return (
      <Moldura>
        <DefinirSenha convite={tipoLinkAuth === "invite"} aoConcluir={() => setDefinirSenha(false)} />
      </Moldura>
    );
  }

  if (!sessao) {
    return (
      <Moldura>
        <Login />
      </Moldura>
    );
  }

  if (admin === undefined) return <Carregando texto="Verificando permissões…" />;

  if (admin === null) {
    return (
      <Moldura>
        <Aviso tipo="erro" titulo="Acesso não autorizado">
          A conta {sessao.user.email} não tem permissão para acessar o painel. Peça a uma
          administradora principal que libere o seu acesso.
        </Aviso>
        <Botao className="mt-5 w-full" variante="escuro" onClick={sair}>
          Sair
        </Botao>
      </Moldura>
    );
  }

  return <Painel admin={admin} aoSair={sair} />;
}
