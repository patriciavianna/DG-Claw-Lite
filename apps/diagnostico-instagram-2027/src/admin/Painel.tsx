import { useState } from "react";
import { BarChart3, LogOut, Settings, Users, UserSquare2 } from "lucide-react";
import { Marca } from "../components/ui";
import type { Admin } from "./AdminApp";
import { Leads } from "./Leads";
import { Metricas } from "./Metricas";
import { Configuracoes } from "./Configuracoes";
import { Administradores } from "./Administradores";
import { podeAdministrar, rotuloPapel } from "./permissoes";

type Aba = "leads" | "metricas" | "config" | "admins";

const ABAS: { id: Aba; rotulo: string; Icone: typeof Users; restrita: boolean }[] = [
  { id: "leads", rotulo: "Leads", Icone: UserSquare2, restrita: false },
  { id: "metricas", rotulo: "Métricas", Icone: BarChart3, restrita: false },
  { id: "config", rotulo: "Configurações", Icone: Settings, restrita: true },
  { id: "admins", rotulo: "Equipe", Icone: Users, restrita: true },
];

export function Painel({ admin, aoSair }: { admin: Admin; aoSair: () => void }) {
  const [aba, setAba] = useState<Aba>("leads");

  return (
    <div className="min-h-dvh bg-cinza">
      <header className="bg-preto text-branco">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div className="flex items-center gap-4">
            <Marca claro />
            <span className="hidden font-titulo text-sm font-semibold text-neutral-300 sm:inline">
              Painel de Leads
            </span>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden text-neutral-400 md:inline">
              {admin.nome || admin.email} · {rotuloPapel(admin.papel)}
            </span>
            <button
              type="button"
              onClick={aoSair}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-white/10 px-3.5 font-medium hover:bg-white/20"
            >
              <LogOut className="size-4" aria-hidden /> Sair
            </button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4" aria-label="Seções do painel">
          {ABAS.filter((a) => !a.restrita || podeAdministrar(admin.papel)).map(({ id, rotulo, Icone }) => (
            <button
              key={id}
              type="button"
              onClick={() => setAba(id)}
              aria-current={aba === id ? "page" : undefined}
              className={`inline-flex shrink-0 items-center gap-2 rounded-t-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                aba === id ? "bg-cinza text-preto" : "text-neutral-300 hover:bg-white/10"
              }`}
            >
              <Icone className="size-4" aria-hidden /> {rotulo}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6">
        {aba === "leads" && <Leads admin={admin} />}
        {aba === "metricas" && <Metricas />}
        {aba === "config" && <Configuracoes />}
        {aba === "admins" && <Administradores admin={admin} />}
      </main>
    </div>
  );
}
