import type { ReactNode } from "react";
import { useServidor } from "../lib/servidor";
import { navegar } from "../lib/rotas";
import { Marca } from "./ui";

export function AvisoDemonstracao() {
  const servidor = useServidor();
  if (servidor !== false) return null;
  return (
    <div className="nao-imprimir bg-amber-100 px-4 py-2.5 text-center text-sm font-medium text-amber-950" role="status">
      <strong>Modo demonstração:</strong> o banco de dados ainda não foi configurado. Nenhum dado
      informado aqui está sendo armazenado.
    </div>
  );
}

export function Layout({ children, escuro }: { children: ReactNode; escuro?: boolean }) {
  return (
    <div className={`flex min-h-dvh flex-col ${escuro ? "fundo-escuro bg-preto text-branco" : ""}`}>
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-amarelo focus:px-4 focus:py-2 focus:text-preto"
      >
        Pular para o conteúdo
      </a>
      <AvisoDemonstracao />
      <header className="nao-imprimir mx-auto flex w-full max-w-3xl items-center justify-between px-5 pt-5">
        <button
          type="button"
          onClick={() => navegar("/")}
          className="rounded-xl"
          aria-label="Diagnóstico Instagram 2027 — início"
        >
          <Marca claro={escuro} />
        </button>
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            escuro ? "bg-white/10 text-amarelo" : "bg-preto text-amarelo"
          }`}
        >
          Diagnóstico 2027
        </span>
      </header>
      <main id="conteudo" className="mx-auto w-full max-w-3xl flex-1 px-4 pb-12 pt-6 sm:px-5">
        {children}
      </main>
      <footer
        className={`nao-imprimir mx-auto w-full max-w-3xl px-5 pb-8 text-center text-xs ${
          escuro ? "text-neutral-400" : "text-cinza-texto"
        }`}
      >
        <p>Mentoria Divulgação em Mãos · Patrícia Vianna e Patrícia Penha</p>
        <p className="mt-1">
          <a href="/privacidade" onClick={(e) => { e.preventDefault(); navegar("/privacidade"); }} className="underline underline-offset-2">
            Aviso de privacidade
          </a>
        </p>
      </footer>
    </div>
  );
}
