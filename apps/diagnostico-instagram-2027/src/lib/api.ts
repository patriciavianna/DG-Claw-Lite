// Chamadas do diagnóstico público. Em modo demonstração nada é enviado.
import { chamarApi, servidorDisponivel } from "./servidor";
import { montarWhatsapp, normalizarInstagram, type DadosCadastro } from "./validacao";
import { lerOrigem } from "./utm";
import type { Interesse, Momento, RespostasPerfil, RespostasTrafego } from "./diagnostico";

export const VERSAO_AVISO = "v3-2026-12";

export interface Sessao {
  leadId: string;
  token: string;
  demo: boolean;
}

export async function registrarLead(d: DadosCadastro): Promise<Sessao> {
  if (!(await servidorDisponivel())) return { leadId: "demo", token: "demo", demo: true };
  const r = await chamarApi<{ leadId: string; token: string }>("/api/cadastro", {
    corpo: {
      nome: d.nome.trim().replace(/\s+/g, " "),
      whatsapp: montarWhatsapp(d.ddi, d.telefone),
      instagram: normalizarInstagram(d.instagram),
      email: d.email.trim() || null,
      negocio: d.negocio.trim() || null,
      segmento: d.segmento.trim() || null,
      aceiteAviso: d.cienciaAviso,
      versaoAviso: VERSAO_AVISO,
      canalWhatsapp: d.autorizaMensagens && d.canalWhatsapp,
      canalEmail: d.autorizaMensagens && d.canalEmail,
      origem: lerOrigem(),
    },
  });
  return { leadId: r.leadId, token: r.token, demo: false };
}

export async function salvarDiagnostico(
  s: Sessao,
  r: { perfil: RespostasPerfil; trafego: RespostasTrafego; interesse: Interesse; momento: Momento },
): Promise<void> {
  if (s.demo) return;
  await chamarApi("/api/diagnostico", {
    corpo: { leadId: s.leadId, token: s.token, respostas: r.perfil, respostasTrafego: r.trafego, interesse: r.interesse, momento: r.momento },
  });
}

export async function solicitarContato(s: Sessao): Promise<void> {
  if (s.demo) return;
  await chamarApi("/api/contato", { corpo: { leadId: s.leadId, token: s.token } });
}

export type PaginaEvento = "inicio" | "resultado" | "compartilhado";

/**
 * Métrica anônima (visita ou clique em "QUERO CONHECER A MENTORIA").
 * Nunca atrapalha a pessoa: falhas são ignoradas, e no modo demonstração nada é enviado.
 * A visita conta uma vez por aba do navegador.
 */
export function registrarEvento(tipo: "visita" | "clique_mentoria", pagina: PaginaEvento, s?: Sessao | null): void {
  try {
    if (tipo === "visita") {
      const chave = `dim-visita-${pagina}`;
      if (sessionStorage.getItem(chave)) return;
      sessionStorage.setItem(chave, "1");
    }
  } catch {
    /* sem storage: conta mesmo assim */
  }
  void servidorDisponivel().then((ok) => {
    if (!ok || s?.demo) return;
    const origem = lerOrigem();
    fetch("/api/evento", {
      method: "POST",
      keepalive: true, // o clique abre outra aba: o pedido termina mesmo assim
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tipo,
        pagina,
        leadId: s?.leadId,
        token: s?.token,
        origem: { utm_source: origem.utm_source, utm_content: origem.utm_content ?? origem.utm_campaign },
      }),
    }).catch(() => {});
  });
}
