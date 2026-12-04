// Comunicação do diagnóstico público com o banco.
// Em modo demonstração (sem Supabase), nada é enviado nem armazenado.
import { supabase, bancoConfigurado } from "./supabase";
import { montarWhatsapp, normalizarInstagram, type DadosCadastro } from "./validacao";
import { lerOrigem } from "./utm";
import type { PerguntaId, Valor } from "./diagnostico";

export const VERSAO_AVISO = "v1-2026-12";

export interface Sessao {
  leadId: string;
  token: string;
  demo: boolean;
}

export async function registrarLead(d: DadosCadastro): Promise<Sessao> {
  if (!bancoConfigurado || !supabase) {
    return { leadId: "demo", token: "demo", demo: true };
  }
  const autoriza = d.autorizaMensagens;
  const { data, error } = await supabase.rpc("registrar_lead", {
    p_nome: d.nome.trim().replace(/\s+/g, " "),
    p_whatsapp: montarWhatsapp(d.ddi, d.telefone),
    p_instagram: normalizarInstagram(d.instagram),
    p_email: d.email.trim() || null,
    p_negocio: d.negocio.trim() || null,
    p_segmento: d.segmento.trim() || null,
    p_aceite_aviso: d.cienciaAviso,
    p_versao_aviso: VERSAO_AVISO,
    p_canal_whatsapp: autoriza && d.canalWhatsapp,
    p_canal_email: autoriza && d.canalEmail,
    p_origem: lerOrigem(),
  });
  if (error) throw error;
  const r = data as { id: string; token: string };
  return { leadId: r.id, token: r.token, demo: false };
}

export async function salvarDiagnostico(s: Sessao, respostas: Record<PerguntaId, Valor>): Promise<void> {
  if (s.demo || !supabase) return;
  const { error } = await supabase.rpc("salvar_diagnostico", {
    p_lead_id: s.leadId,
    p_token: s.token,
    p_respostas: respostas,
  });
  if (error) throw error;
}

export async function solicitarContato(s: Sessao): Promise<void> {
  if (s.demo || !supabase) return;
  const { error } = await supabase.rpc("solicitar_contato", { p_lead_id: s.leadId, p_token: s.token });
  if (error) throw error;
}
