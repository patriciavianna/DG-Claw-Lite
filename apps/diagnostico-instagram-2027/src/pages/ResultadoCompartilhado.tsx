import { Layout } from "../components/Layout";
import { Aviso, Botao } from "../components/ui";
import { Resultado } from "./Resultado";
import { Conversao } from "./Conversao";
import { decodificarCompartilhado } from "../lib/diagnostico";
import { navegar } from "../lib/rotas";
import { registrarEvento } from "../lib/api";
import { useEffect } from "react";

export function ResultadoCompartilhado() {
  const respostas = decodificarCompartilhado(new URLSearchParams(window.location.search).get("r"));
  const fazerOMeu = () => navegar("/");
  const valido = respostas !== null;
  useEffect(() => {
    if (valido) registrarEvento("visita", "compartilhado");
  }, [valido]);

  return (
    <Layout>
      {respostas ? (
        <>
          <Resultado respostas={respostas.perfil} trafego={respostas.trafego} compartilhado aoRefazer={fazerOMeu} />
          <Conversao sessao={null} modo="compartilhado" contatoJaPedido={false} aoPedirContato={() => {}} />
        </>
      ) : (
        <div className="space-y-4">
          <Aviso tipo="alerta" titulo="Link de resultado inválido">
            Este link não contém um diagnóstico válido.
          </Aviso>
          <Botao onClick={fazerOMeu}>Fazer o meu diagnóstico</Botao>
        </div>
      )}
    </Layout>
  );
}
