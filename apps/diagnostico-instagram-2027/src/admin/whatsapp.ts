// Mensagem pronta para o primeiro contato pelo WhatsApp, conforme a frente
// prioritária do diagnóstico. A atendente pode editar antes de enviar.
import type { Lead } from "./tipos";

const PROXIMO_PASSO: Record<string, string> = {
  ambas:
    "Pelo seu resultado, vale organizar o perfil e depois estruturar os anúncios. Posso te explicar como a mentoria trabalha essas duas etapas?",
  organizacao:
    "Pelo seu resultado, o próximo passo é organizar o perfil para ele receber melhor quem chega até você. Posso te mostrar por onde começar?",
  trafego:
    "Pelo seu resultado, seu perfil já tem uma boa base, e o próximo passo é aprender tráfego pago com planejamento. Posso te contar como a mentoria ajuda nisso?",
  otimizacao:
    "Pelo seu resultado, você já tem uma boa estrutura no perfil e nos anúncios. Posso te mostrar como ajustar os detalhes e acompanhar os resultados?",
};

export function mensagemPronta(lead: Lead, remetente: string | null): string {
  const primeiro = lead.nome.trim().split(/\s+/)[0];
  const quem = remetente ? `Aqui é ${remetente.trim().split(/\s+/)[0]}, da` : "Aqui é a equipe da";
  const abertura = `Oi, ${primeiro}! ${quem} mentoria Divulgação em Mãos.`;
  if (lead.cadastrado_por)
    return `${abertura} Fizemos um diagnóstico gratuito que mostra o que ajustar no Instagram e nos anúncios do seu negócio, leva poucos minutos: https://diagnostico2027-divulgacaoemmaos.netlify.app/?utm_source=whatsapp&utm_medium=cadastro_manual. Quer fazer?`;
  if (!lead.diagnostico_concluido)
    return `${abertura} Vi que você começou o Diagnóstico Instagram 2027, mas não chegou ao resultado. Quer ajuda para concluir?`;
  const pediu = lead.contato_solicitado_em ? " e pediu para conversar com a equipe" : "";
  return `${abertura} Vi que você fez o Diagnóstico Instagram 2027${pediu}. ${PROXIMO_PASSO[lead.abordagem ?? ""] ?? "Posso te ajudar com os próximos passos?"}`;
}

export const linkWhatsappComTexto = (numero: string, texto: string) =>
  `https://wa.me/${numero.replace(/\D/g, "")}?text=${encodeURIComponent(texto)}`;

/** Hoje no fuso do navegador, em AAAA-MM-DD (mesmo formato do campo de data). */
export function hojeISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export const dataCurta = (iso: string | null) => (iso ? iso.slice(0, 10).split("-").reverse().slice(0, 2).join("/") : "");
