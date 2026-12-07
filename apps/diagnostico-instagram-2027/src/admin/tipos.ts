import type { Faturamento, Interesse, Investimento, PerguntaId, Preferencia, TrafegoId, Valor } from "../lib/diagnostico";

export type Status = "novo" | "contatado" | "interessado" | "reuniao_solicitada" | "matriculado" | "recusado";

export const STATUS: { id: Status; rotulo: string; cor: string }[] = [
  { id: "novo", rotulo: "Novo", cor: "bg-sky-100 text-sky-900" },
  { id: "contatado", rotulo: "Contatado", cor: "bg-violet-100 text-violet-900" },
  { id: "interessado", rotulo: "Interessado", cor: "bg-amber-100 text-amber-900" },
  { id: "reuniao_solicitada", rotulo: "Reunião solicitada", cor: "bg-orange-100 text-orange-900" },
  { id: "matriculado", rotulo: "Matriculado", cor: "bg-emerald-100 text-emerald-900" },
  { id: "recusado", rotulo: "Recusado", cor: "bg-rose-100 text-rose-900" },
];

export const rotuloStatus = (s: Status) => STATUS.find((x) => x.id === s)?.rotulo ?? s;

export const CATEGORIA_ROTULO: Record<string, string> = {
  atencao: "Precisa de atenção",
  desenvolvimento: "Em desenvolvimento",
  boa_base: "Boa base inicial",
};

export const CATEGORIA_TRAFEGO_ROTULO: Record<string, string> = {
  iniciando: "Iniciando",
  desenvolvimento: "Em desenvolvimento",
  estruturado: "Estruturado",
};

/** Frente prioritária (mesma regra do banco). Leads antigos, sem tráfego, só têm organizacao/trafego. */
export const ABORDAGEM_ROTULO: Record<string, string> = {
  ambas: "Perfil e tráfego · as duas mentoras",
  organizacao: "Organização do perfil · Patrícia Vianna",
  trafego: "Tráfego pago · Patrícia Penha",
  otimizacao: "Otimização · as duas mentoras",
};

export const ABORDAGEM_CURTA: Record<string, string> = {
  ambas: "Perfil + tráfego",
  organizacao: "Perfil",
  trafego: "Tráfego",
  otimizacao: "Otimização",
};

export interface Lead {
  id: string;
  nome: string;
  whatsapp: string;
  instagram: string | null;
  email: string | null;
  negocio: string | null;
  segmento: string | null;
  cadastro_original_id: string | null;
  aviso_privacidade_em: string | null;
  versao_aviso: string;
  autoriza_mensagens: boolean;
  canal_whatsapp: boolean;
  canal_email: boolean;
  autoriza_mensagens_em: string | null;
  mensagens_revogadas_em: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  referrer: string | null;
  origem: string;
  status: Status;
  observacoes: string | null;
  contato_solicitado_em: string | null;
  retorno_em: string | null;
  responsavel: string | null;
  criado_em: string;
  atualizado_em: string;
  respostas: Record<PerguntaId, Valor> | null;
  pontos: number | null;
  percentual: number | null;
  categoria: string | null;
  prioridades: string[] | null;
  concluido_em: string | null;
  respostas_trafego: Record<TrafegoId, Valor> | null;
  pontos_trafego: number | null;
  percentual_trafego: number | null;
  categoria_trafego: string | null;
  prioridades_trafego: string[] | null;
  interesse_trafego: Interesse | null;
  vezes_refeito: number;
  diagnostico_concluido: boolean;
  abordagem: string | null;
  qualificado: boolean;
  clicou_mentoria_em: string | null;
  faturamento: Faturamento | null;
  investimento: Investimento | null;
  preferencia: Preferencia | null;
  potencial_alto: boolean | null;
  /** E-mail de quem cadastrou à mão pelo painel (null = veio pelo diagnóstico). */
  cadastrado_por: string | null;
  recusado_em: string | null;
}

export const dataHora = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—";

export const linkWhatsapp = (numero: string) => `https://wa.me/${numero.replace(/\D/g, "")}`;
export const linkInstagram = (perfil: string) =>
  /^[a-z0-9._]{1,30}$/.test(perfil) ? `https://instagram.com/${perfil}` : undefined;

export function formatarWhatsapp(n: string): string {
  const m = n.match(/^\+55(\d{2})(\d{4,5})(\d{4})$/);
  return m ? `+55 (${m[1]}) ${m[2]}-${m[3]}` : n;
}
