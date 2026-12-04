// Regras do diagnóstico: perguntas, pontuação, categorias e recomendações.
// Tudo por regras transparentes, sem inteligência artificial.
// A mesma regra de pontuação existe no banco (função calcular_diagnostico);
// o resultado gravado é o calculado no servidor.

export type PerguntaId =
  | "oferta"
  | "bio"
  | "destaques"
  | "conteudo"
  | "confianca"
  | "conversao"
  | "ia";

export type Valor = 0 | 1 | 2;

export interface Opcao {
  letra: "A" | "B" | "C";
  texto: string;
  valor: Valor;
}

export interface Pergunta {
  id: PerguntaId;
  numero: number;
  titulo: string;
  enunciado: string;
  opcoes: Opcao[];
  /** Item curto para o checklist de melhorias. */
  checklist: string;
  /** Frase exibida em "pontos fortes" quando a resposta vale 2. */
  pontoForte: string;
  /** Recomendação específica para resposta de 0 ponto. */
  recomendacaoZero: string;
  /** Recomendação específica para resposta de 1 ponto. */
  recomendacaoUm: string;
}

export const PERGUNTAS: Pergunta[] = [
  {
    id: "oferta",
    numero: 1,
    titulo: "Clareza da oferta",
    enunciado: "Quando alguém entra no Instagram da sua empresa, consegue entender o que você vende?",
    opcoes: [
      { letra: "A", texto: "Sim, minha oferta é muito clara.", valor: 2 },
      { letra: "B", texto: "Entende parcialmente.", valor: 1 },
      { letra: "C", texto: "Não, meu perfil não explica bem.", valor: 0 },
    ],
    checklist: "Esclarecer a oferta",
    pontoForte: "Sua oferta é apresentada com clareza.",
    recomendacaoZero:
      "Deixe claro, logo no início do perfil, o que você vende e qual problema resolve. Use a bio, um post fixado e os destaques para apresentar sua oferta principal.",
    recomendacaoUm:
      "Revise como sua oferta aparece: confira se a bio e os primeiros posts dizem, em linguagem simples, o que você vende e para quem.",
  },
  {
    id: "bio",
    numero: 2,
    titulo: "Bio estratégica",
    enunciado: "Sua bio explica para quem você trabalha e como entrar em contato?",
    opcoes: [
      { letra: "A", texto: "Sim, todas essas informações estão claras.", valor: 2 },
      { letra: "B", texto: "Algumas informações precisam melhorar.", valor: 1 },
      { letra: "C", texto: "Não, minha bio está incompleta.", valor: 0 },
    ],
    checklist: "Revisar a bio",
    pontoForte: "Sua bio informa o público atendido e a forma de contato.",
    recomendacaoZero:
      "Reescreva sua bio para explicar o serviço oferecido, o público atendido e como solicitar mais informações.",
    recomendacaoUm:
      "Complete o que falta na bio: público atendido, diferencial e uma chamada clara para o contato, com link funcionando.",
  },
  {
    id: "destaques",
    numero: 3,
    titulo: "Destaques e posts fixados",
    enunciado: "Seus destaques e posts fixados ajudam a responder às dúvidas dos possíveis clientes?",
    opcoes: [
      { letra: "A", texto: "Sim, estão organizados e atualizados.", valor: 2 },
      { letra: "B", texto: "Tenho alguns, mas faltam informações.", valor: 1 },
      { letra: "C", texto: "Não tenho ou estão desatualizados.", valor: 0 },
    ],
    checklist: "Organizar os destaques e posts fixados",
    pontoForte: "Seus destaques e posts fixados respondem às dúvidas dos clientes.",
    recomendacaoZero:
      "Crie destaques que respondam às dúvidas mais comuns (serviços, como funciona, depoimentos, como comprar) e fixe posts que apresentem o seu negócio.",
    recomendacaoUm:
      "Atualize os destaques que já existem, complete as informações que faltam e fixe os posts que melhor apresentam a sua oferta.",
  },
  {
    id: "conteudo",
    numero: 4,
    titulo: "Conteúdo estratégico",
    enunciado: "Suas postagens têm objetivos definidos dentro da estratégia comercial?",
    opcoes: [
      { letra: "A", texto: "Sim, planejo os conteúdos por objetivo.", valor: 2 },
      { letra: "B", texto: "Às vezes, mas ainda improviso.", valor: 1 },
      { letra: "C", texto: "Não, publico sem planejamento.", valor: 0 },
    ],
    checklist: "Planejar conteúdos estratégicos",
    pontoForte: "Seus conteúdos são planejados por objetivo.",
    recomendacaoZero:
      "Comece a planejar as postagens com objetivos definidos, como atrair novas pessoas, gerar confiança e convidar para o contato. Um calendário simples já ajuda.",
    recomendacaoUm:
      "Reduza o improviso: defina o objetivo de cada postagem antes de criá-la e organize um calendário semanal.",
  },
  {
    id: "confianca",
    numero: 5,
    titulo: "Confiança",
    enunciado: "Seu perfil apresenta informações que ajudam o cliente a confiar no seu negócio?",
    opcoes: [
      { letra: "A", texto: "Sim, mostro meu trabalho e informações relevantes.", valor: 2 },
      { letra: "B", texto: "Tenho algumas, mas posso melhorar.", valor: 1 },
      { letra: "C", texto: "Praticamente não mostro essas informações.", valor: 0 },
    ],
    checklist: "Mostrar sinais de confiança",
    pontoForte: "Seu perfil mostra o seu trabalho e transmite confiança.",
    recomendacaoZero:
      "Mostre o seu trabalho: bastidores, processos, depoimentos autorizados de clientes e quem está por trás do negócio.",
    recomendacaoUm:
      "Reforce os sinais de confiança que você já tem: organize depoimentos, mostre como trabalha e deixe visíveis informações como região de atendimento e formas de contato.",
  },
  {
    id: "conversao",
    numero: 6,
    titulo: "Caminho de conversão",
    enunciado: "Quem chega pelo Instagram encontra um caminho simples para pedir informações ou comprar?",
    opcoes: [
      { letra: "A", texto: "Sim, o próximo passo é claro e funciona.", valor: 2 },
      { letra: "B", texto: "Existe um contato, mas pode melhorar.", valor: 1 },
      { letra: "C", texto: "Não há um caminho claro.", valor: 0 },
    ],
    checklist: "Definir a jornada do visitante e testar o contato",
    pontoForte: "O visitante encontra um próximo passo claro para falar com você.",
    recomendacaoZero:
      "Defina uma ação principal para o visitante e verifique se o link de contato, agendamento ou compra funciona corretamente.",
    recomendacaoUm:
      "Simplifique o caminho de contato: teste o link da bio, deixe uma mensagem inicial pronta no WhatsApp e indique o próximo passo nas legendas.",
  },
  {
    id: "ia",
    numero: 7,
    titulo: "Planejamento e IA",
    enunciado: "Você utiliza inteligência artificial e um planejamento para facilitar sua divulgação?",
    opcoes: [
      { letra: "A", texto: "Sim, com objetivos e revisão humana.", valor: 2 },
      { letra: "B", texto: "Uso algumas ferramentas, mas sem método.", valor: 1 },
      { letra: "C", texto: "Ainda não utilizo ou não sei como começar.", valor: 0 },
    ],
    checklist: "Criar um planejamento com apoio de IA e revisão humana",
    pontoForte: "Você usa planejamento e inteligência artificial com revisão humana.",
    recomendacaoZero:
      "Comece com um planejamento simples e use a inteligência artificial como apoio para ideias e rascunhos, sempre com revisão humana antes de publicar.",
    recomendacaoUm:
      "Transforme o uso das ferramentas em método: defina objetivos, crie modelos de pedido para a IA e revise cada conteúdo antes de publicar.",
  },
];

/** Ordem de desempate das prioridades (do prompt): conversão, oferta, bio, confiança, destaques, conteúdo, IA. */
export const ORDEM_PRIORIDADE: PerguntaId[] = [
  "conversao",
  "oferta",
  "bio",
  "confianca",
  "destaques",
  "conteudo",
  "ia",
];

export const PONTUACAO_MAXIMA = PERGUNTAS.length * 2; // 14

export type CategoriaId = "atencao" | "desenvolvimento" | "boa_base";

export interface Categoria {
  id: CategoriaId;
  faixa: string;
  titulo: string;
  texto: string;
  /** Itens gerais do checklist para a categoria (vazio = só os itens das respostas). */
  checklistGeral: string[];
}

export const CATEGORIAS: Record<CategoriaId, Categoria> = {
  atencao: {
    id: "atencao",
    faixa: "0% a 40%",
    titulo: "Seu Instagram precisa de atenção antes de receber mais visitantes.",
    texto:
      "Pelas suas respostas, existem pontos importantes que precisam ser organizados para que seu Instagram apresente seu negócio com mais clareza.",
    checklistGeral: [
      "Revisar a bio",
      "Organizar os destaques",
      "Esclarecer a oferta",
      "Definir a jornada do visitante",
      "Planejar conteúdos estratégicos",
    ],
  },
  desenvolvimento: {
    id: "desenvolvimento",
    faixa: "acima de 40% até 75%",
    titulo: "Seu Instagram está em desenvolvimento, mas ainda pode melhorar.",
    texto:
      "Você já construiu algumas bases importantes. Agora, vale corrigir os pontos que podem dificultar a compreensão da sua oferta e o contato com possíveis clientes.",
    checklistGeral: [],
  },
  boa_base: {
    id: "boa_base",
    faixa: "acima de 75% até 100%",
    titulo: "Seu Instagram apresenta uma boa base inicial.",
    texto:
      "Pelas suas respostas, seu perfil possui elementos importantes de comunicação e organização. O próximo passo é verificar como eles funcionam na prática e preparar a integração com sua estratégia de divulgação.",
    checklistGeral: [
      "Revisar a jornada do consumidor",
      "Verificar se os contatos funcionam",
      "Avaliar o desempenho dos conteúdos",
      "Organizar as ofertas",
      "Planejar o tráfego pago de forma consciente",
    ],
  },
};

/** Quando todas as respostas valem 2: três recomendações de otimização e revisão contínua. */
export const RECOMENDACOES_OTIMIZACAO: { titulo: string; texto: string }[] = [
  {
    titulo: "Revise a jornada do consumidor",
    texto:
      "Percorra o caminho de quem ainda não conhece o seu negócio: do primeiro contato com o perfil até o pedido de informações ou a compra. Confira se cada etapa continua clara.",
  },
  {
    titulo: "Teste os contatos regularmente",
    texto:
      "Verifique periodicamente, pelo celular, se o link da bio, o WhatsApp e as páginas de agendamento ou compra funcionam e respondem rápido.",
  },
  {
    titulo: "Avalie o desempenho dos conteúdos",
    texto:
      "Acompanhe quais publicações geram conversas e pedidos, não só curtidas, e use essas informações para planejar os próximos conteúdos e, com consciência, o tráfego pago.",
  },
];

export const AVISO_DIAGNOSTICO =
  "Este é um diagnóstico inicial, baseado nas respostas declaradas por você. Não é uma auditoria técnica da conta e não substitui uma análise complementar antes de investir em anúncios. Não há promessa de vendas, faturamento ou retorno sobre investimento.";

export type Respostas = Partial<Record<PerguntaId, Valor>>;

export interface Prioridade {
  pergunta: Pergunta;
  valor: Valor;
  recomendacao: string;
}

export interface ResultadoDiagnostico {
  pontos: number;
  percentual: number;
  categoria: Categoria;
  prioridades: Prioridade[];
  pontosFortes: Pergunta[];
  checklist: string[];
  todasPositivas: boolean;
}

export function respostasCompletas(r: Respostas): r is Record<PerguntaId, Valor> {
  return PERGUNTAS.every((p) => r[p.id] === 0 || r[p.id] === 1 || r[p.id] === 2);
}

export function categoriaPorPercentual(percentual: number): Categoria {
  if (percentual <= 40) return CATEGORIAS.atencao;
  if (percentual <= 75) return CATEGORIAS.desenvolvimento;
  return CATEGORIAS.boa_base;
}

export function calcularResultado(r: Record<PerguntaId, Valor>): ResultadoDiagnostico {
  const pontos = PERGUNTAS.reduce((soma, p) => soma + r[p.id], 0);
  const percentual = Math.round((pontos / PONTUACAO_MAXIMA) * 100);
  const categoria = categoriaPorPercentual(percentual);

  const fracas = PERGUNTAS.filter((p) => r[p.id] < 2).sort(
    (a, b) =>
      r[a.id] - r[b.id] || ORDEM_PRIORIDADE.indexOf(a.id) - ORDEM_PRIORIDADE.indexOf(b.id),
  );

  const prioridades: Prioridade[] = fracas.slice(0, 3).map((p) => ({
    pergunta: p,
    valor: r[p.id],
    recomendacao: r[p.id] === 0 ? p.recomendacaoZero : p.recomendacaoUm,
  }));

  const pontosFortes = PERGUNTAS.filter((p) => r[p.id] === 2);

  // Checklist: itens gerais da categoria + um item por resposta com 0 ou 1 ponto, sem repetição.
  const checklist: string[] = [...categoria.checklistGeral];
  const jaCobertos: Partial<Record<PerguntaId, string>> = {
    oferta: "Esclarecer a oferta",
    bio: "Revisar a bio",
    destaques: "Organizar os destaques",
    conteudo: "Planejar conteúdos estratégicos",
    conversao: "Definir a jornada do visitante",
  };
  for (const p of fracas) {
    const equivalente = jaCobertos[p.id];
    if (equivalente && checklist.includes(equivalente)) continue;
    if (!checklist.includes(p.checklist)) checklist.push(p.checklist);
  }

  return {
    pontos,
    percentual,
    categoria,
    prioridades,
    pontosFortes,
    checklist,
    todasPositivas: fracas.length === 0,
  };
}

// ---------------------------------------------------------------------------
// Compartilhamento: o link carrega só as 7 respostas (ex.: ?r=2101210),
// nunca nome, telefone, e-mail ou Instagram.
// ---------------------------------------------------------------------------

export function codificarRespostas(r: Record<PerguntaId, Valor>): string {
  return PERGUNTAS.map((p) => String(r[p.id])).join("");
}

export function decodificarRespostas(codigo: string | null): Record<PerguntaId, Valor> | null {
  if (!codigo || !/^[0-2]{7}$/.test(codigo)) return null;
  const r = {} as Record<PerguntaId, Valor>;
  PERGUNTAS.forEach((p, i) => {
    r[p.id] = Number(codigo[i]) as Valor;
  });
  return r;
}

export function perguntaPorId(id: string): Pergunta | undefined {
  return PERGUNTAS.find((p) => p.id === id);
}
