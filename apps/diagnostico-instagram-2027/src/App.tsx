import { lazy, Suspense } from "react";
import { useCaminho } from "./lib/rotas";
import { Fluxo } from "./pages/Fluxo";
import { Privacidade } from "./pages/Privacidade";
import { ResultadoCompartilhado } from "./pages/ResultadoCompartilhado";
import { Carregando } from "./components/ui";

// O painel só é baixado por quem acessa /admin
const AdminApp = lazy(() => import("./admin/AdminApp"));

export default function App() {
  const caminho = useCaminho().replace(/\/+$/, "") || "/";

  if (caminho === "/admin" || caminho.startsWith("/admin/")) {
    return (
      <Suspense fallback={<Carregando texto="Abrindo o painel…" />}>
        <AdminApp />
      </Suspense>
    );
  }
  if (caminho === "/privacidade") return <Privacidade />;
  if (caminho === "/resultado") return <ResultadoCompartilhado />;
  return <Fluxo />;
}
