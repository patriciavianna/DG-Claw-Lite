import { lazy, Suspense } from "react";
import { useCaminho } from "./lib/rotas";
import { Fluxo } from "./pages/Fluxo";
import { Privacidade } from "./pages/Privacidade";
import { ResultadoCompartilhado } from "./pages/ResultadoCompartilhado";
import { Carregando } from "./components/ui";

// O painel só é baixado por quem acessa /admin
const AdminApp = lazy(() => import("./admin/AdminApp"));

// Links dos e-mails do Netlify Identity (convite, nova senha, confirmação)
// chegam na raiz do site; levamos para o painel, que conclui o processo.
if (/(invite_token|recovery_token|confirmation_token|email_change_token|access_token|error_description)=/.test(window.location.hash) && !window.location.pathname.startsWith("/admin")) {
  window.history.replaceState({}, "", `/admin${window.location.hash}`);
}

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
