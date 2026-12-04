// Validação dos dados do cadastro no navegador (o servidor valida de novo).

export interface DadosCadastro {
  nome: string;
  ddi: string;
  telefone: string;
  instagram: string;
  email: string;
  negocio: string;
  segmento: string;
  cienciaAviso: boolean;
  autorizaMensagens: boolean;
  canalWhatsapp: boolean;
  canalEmail: boolean;
}

export type ErrosCadastro = Partial<Record<keyof DadosCadastro, string>>;

export const CADASTRO_VAZIO: DadosCadastro = {
  nome: "",
  ddi: "55",
  telefone: "",
  instagram: "",
  email: "",
  negocio: "",
  segmento: "",
  cienciaAviso: false,
  autorizaMensagens: false,
  canalWhatsapp: false,
  canalEmail: false,
};

export const somenteDigitos = (s: string) => s.replace(/\D/g, "");

/** Aceita "@perfil", "perfil" ou "instagram.com/perfil". */
export function normalizarInstagram(entrada: string): string {
  let s = entrada.trim();
  const url = s.match(/instagram\.com\/([^/?#\s]+)/i);
  if (url) s = url[1];
  return s.replace(/^@+/, "").trim().toLowerCase();
}

export function montarWhatsapp(ddi: string, telefone: string): string {
  return `+${somenteDigitos(ddi)}${somenteDigitos(telefone)}`;
}

export function validarCadastro(d: DadosCadastro): ErrosCadastro {
  const erros: ErrosCadastro = {};

  const nome = d.nome.trim().replace(/\s+/g, " ");
  if (!nome) erros.nome = "Informe seu nome completo.";
  else if (!/\S+\s+\S+/.test(nome)) erros.nome = "Informe nome e sobrenome.";
  else if (nome.length > 120) erros.nome = "Nome muito longo.";

  const ddi = somenteDigitos(d.ddi);
  const tel = somenteDigitos(d.telefone);
  if (!/^[1-9][0-9]{0,2}$/.test(ddi)) erros.ddi = "DDI inválido.";
  if (!tel) erros.telefone = "Informe seu WhatsApp com DDD.";
  else if (ddi === "55" && (tel.length < 10 || tel.length > 11))
    erros.telefone = "Use DDD + número, por exemplo: 11 98765-4321.";
  else if ((ddi + tel).length < 10 || (ddi + tel).length > 15)
    erros.telefone = "Número de WhatsApp inválido.";

  const insta = normalizarInstagram(d.instagram);
  if (!insta) erros.instagram = "Informe o @ do Instagram profissional.";
  else if (!/^[a-z0-9._]{1,30}$/.test(insta))
    erros.instagram = "Use apenas letras, números, ponto e sublinhado (até 30 caracteres).";

  const email = d.email.trim();
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) erros.email = "E-mail inválido.";
  if (d.canalEmail && !email) erros.email = "Para receber novidades por e-mail, informe o e-mail.";

  if (d.negocio.length > 120) erros.negocio = "Máximo de 120 caracteres.";
  if (d.segmento.length > 120) erros.segmento = "Máximo de 120 caracteres.";

  if (!d.cienciaAviso) erros.cienciaAviso = "Para fazer o diagnóstico, confirme a ciência do aviso de privacidade.";
  if (d.autorizaMensagens && !d.canalWhatsapp && !d.canalEmail)
    erros.autorizaMensagens = "Escolha pelo menos um canal ou desmarque a autorização.";

  return erros;
}
