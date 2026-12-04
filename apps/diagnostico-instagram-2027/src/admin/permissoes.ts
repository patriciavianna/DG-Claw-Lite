// Níveis de acesso do painel. A regra que vale é a do servidor
// (netlify/lib/auth.ts); aqui só escondemos o que o nível não pode usar.
export type Papel = "owner" | "admin" | "atendimento" | "consulta";

export const NIVEIS: { id: Papel; rotulo: string; descricao: string }[] = [
  { id: "owner", rotulo: "Principal", descricao: "faz tudo, inclusive convidar e remover pessoas" },
  { id: "admin", rotulo: "Administradora", descricao: "faz tudo, menos gerenciar a equipe" },
  { id: "atendimento", rotulo: "Atendimento", descricao: "vê os leads, baixa a planilha e atualiza status e observações" },
  { id: "consulta", rotulo: "Consulta", descricao: "só visualiza e baixa a planilha" },
];

export const rotuloPapel = (p: Papel | null) => NIVEIS.find((n) => n.id === p)?.rotulo ?? "";

export const podeAtender = (p: Papel) => p === "owner" || p === "admin" || p === "atendimento";
export const podeAdministrar = (p: Papel) => p === "owner" || p === "admin";
export const podeGerenciarEquipe = (p: Papel) => p === "owner";
