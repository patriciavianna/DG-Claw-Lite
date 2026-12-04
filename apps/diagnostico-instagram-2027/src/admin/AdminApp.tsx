import { useCallback, useEffect, useState } from "react";
import { getSettings, getUser, handleAuthCallback, logout } from "@netlify/identity";
import { chamarApi, ErroApi, servidorDisponivel } from "../lib/servidor";
import { Aviso, Botao, Carregando, Marca } from "../components/ui";
import { Login } from "./Login";
import { DefinirSenha } from "./DefinirSenha";
import { Painel } from "./Painel";

export interface Admin {
  email: string;
  nome: string | null;
  papel: "owner" | "admin";
}

type Estado =
  | { tipo: "carregando" }
  | { tipo: "sem-servidor" }
  | { tipo: "sem-identity" }
  | { tipo: "login"; aviso?: string }
  | { tipo: "senha"; convite: boolean; token?: string }
  | { tipo: "sem-acesso"; email: string; motivo: string }
  | { tipo: "painel"; admin: Admin };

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
  const [estado, setEstado] = useState<Estado>({ tipo: "carregando" });

  useEffect(() => {
    document.title = "Painel de Leads — Divulgação em Mãos";
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);

  const verificar = useCallback(async () => {
    setEstado({ tipo: "carregando" });
    let usuario;
    try {
      usuario = await getUser();
    } catch {
      return setEstado({ tipo: "sem-identity" });
    }
    if (!usuario) return setEstado({ tipo: "login" });
    try {
      const admin = await chamarApi<Admin>("/api/admin/eu");
      setEstado({ tipo: "painel", admin });
    } catch (e) {
      if (e instanceof ErroApi && (e.status === 401 || e.status === 403)) {
        setEstado({ tipo: "sem-acesso", email: usuario.email ?? "", motivo: e.message });
      } else {
        setEstado({ tipo: "login", aviso: e instanceof Error ? e.message : undefined });
      }
    }
  }, []);

  useEffect(() => {
    (async () => {
      if (!(await servidorDisponivel())) return setEstado({ tipo: "sem-servidor" });
      try {
        await getSettings();
      } catch {
        return setEstado({ tipo: "sem-identity" });
      }
      try {
        const r = await handleAuthCallback();
        window.history.replaceState({}, "", "/admin");
        if (r?.type === "invite" && r.token) return setEstado({ tipo: "senha", convite: true, token: r.token });
        if (r?.type === "recovery") return setEstado({ tipo: "senha", convite: false });
      } catch {
        window.history.replaceState({}, "", "/admin");
        return setEstado({ tipo: "login", aviso: "O link usado expirou ou já foi usado. Peça um novo." });
      }
      verificar();
    })();
  }, [verificar]);

  const sair = async () => {
    try {
      await logout();
    } finally {
      setEstado({ tipo: "login" });
    }
  };

  switch (estado.tipo) {
    case "carregando":
      return <Carregando texto="Verificando acesso…" />;
    case "sem-servidor":
      return (
        <Moldura>
          <Aviso tipo="alerta" titulo="Painel indisponível neste endereço">
            O painel só funciona no site publicado no Netlify, com o banco de dados ativo. Se você
            está testando no computador, use <code>npx netlify dev</code> (veja o README).
          </Aviso>
        </Moldura>
      );
    case "sem-identity":
      return (
        <Moldura>
          <Aviso tipo="alerta" titulo="Login ainda não ativado">
            Para usar o painel, ative o Netlify Identity: no painel do Netlify, abra este projeto →
            Project configuration → Identity → Enable Identity. Depois, em Registration, escolha
            “Invite only” (veja o README).
          </Aviso>
        </Moldura>
      );
    case "login":
      return (
        <Moldura>
          {estado.aviso && <Aviso tipo="alerta" className="mb-4">{estado.aviso}</Aviso>}
          <Login aoEntrar={verificar} />
        </Moldura>
      );
    case "senha":
      return (
        <Moldura>
          <DefinirSenha convite={estado.convite} token={estado.token} aoConcluir={verificar} />
        </Moldura>
      );
    case "sem-acesso":
      return (
        <Moldura>
          <Aviso tipo="erro" titulo="Acesso não autorizado">
            {estado.motivo} ({estado.email}). Peça a uma administradora principal que libere o seu
            acesso.
          </Aviso>
          <Botao className="mt-5 w-full" variante="escuro" onClick={sair}>
            Sair
          </Botao>
        </Moldura>
      );
    case "painel":
      return <Painel admin={estado.admin} aoSair={sair} />;
  }
}
