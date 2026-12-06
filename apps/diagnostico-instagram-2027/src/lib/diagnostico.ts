// Regras do diagnóstico: perguntas, pontuação, categorias e recomendações.
// Tudo por regras transparentes, sem inteligência artificial.
// Duas frentes, como a mentoria: organização do perfil (7 perguntas) e
// tráfego pago (4 perguntas), cada uma com a própria nota. Uma pergunta final
// sobre interesse em aprender tráfego não vale ponto (só qualifica o lead).
// A mesma regra de pontuação existe no banco (calcular_diagnostico e
// calcular_trafego); o resultado gravado é o calculado no servidor.

export type PerguntaId =
  | "oferta"
  | "bio"
  | "destaques"
  | "conteudo"
  | "confianca"
  | "conversao"
  | "ia";

export type TrafegoId = "anuncios" | "publico" | "medicao" | "orcamento";

export type MomentoId = "faturamento" | "investimento" | "preferencia";

export type ChaveResposta = PerguntaId | TrafegoId | "interesse" | MomentoId;

export type Frente = "perfil" | "trafego" | "momento";

export type Valor = 0 | 1 | 2;

export interface Opcao {
  letra: "A" | "B" | "C" | "D" | "E";
  texto: string;
  /** 0 a 2 nas perguntas que pontuam; nas da Parte 3 é só o índice da opção. */
  valor: number;
}

export interface ItemQuestionario {
  id: ChaveResposta;
  numero: number;
  frente: Frente;
  titulo: string;
  enunciado: string;
  opcoes: Opcao[];
}

export interface Pergunta<Id extends ChaveResposta = PerguntaId> extends ItemQuestionario {
  id: Id;
  /** Item curto para o checklist de melhorias. */
  checklist: string;
  /** Frase exibida em "pontos fortes" quando a resposta vale 2. */
  pontoForte: string;
  /** Recomendação específica para resposta de 0 ponto. */
  recomendacaoZero: string;
  /** Recomendação específica para resposta de 1 ponto. */
  recomendacaoUm: string;
  /** Passo a passo prático (plano de ação no fim do resultado). */
  passos: string[];
}

export const PERGUNTAS: Pergunta[] = [
  {
    id: "oferta",
    numero: 1,
    frente: "perfil",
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
      "Revise como sua oferta aparece: confira se a bio e os primeiros posts dizem, em linguagem simples, o que você vende e qual é o seu nicho.",
    passos: ["Escreva em uma frase: “Eu ajudo [seu nicho] a [resultado] com [seu produto ou serviço]”.", "Coloque essa frase na bio e no primeiro post fixado.", "Peça para alguém que não conhece o seu negócio olhar o perfil por 10 segundos e dizer o que você vende. Se a pessoa não souber, ajuste."],
  },
  {
    id: "bio",
    numero: 2,
    frente: "perfil",
    titulo: "Bio estratégica",
    enunciado: "Sua bio deixa claro qual é o seu nicho e como entrar em contato?",
    opcoes: [
      { letra: "A", texto: "Sim, todas essas informações estão claras.", valor: 2 },
      { letra: "B", texto: "Algumas informações precisam melhorar.", valor: 1 },
      { letra: "C", texto: "Não, minha bio está incompleta.", valor: 0 },
    ],
    checklist: "Revisar a bio",
    pontoForte: "Sua bio deixa claro o seu nicho e a forma de contato.",
    recomendacaoZero:
      "Reescreva sua bio para deixar claro o seu nicho, o serviço oferecido e como solicitar mais informações.",
    recomendacaoUm:
      "Complete o que falta na bio: o seu nicho, o seu diferencial e uma chamada clara para o contato, com link funcionando.",
    passos: ["Primeira linha: o que você faz e qual é o seu nicho.", "Segunda linha: o seu diferencial ou a região onde você atende.", "Terceira linha: uma chamada para ação (ex.: “Peça seu orçamento 👇”) e o link funcionando, para o WhatsApp ou a sua página."],
  },
  {
    id: "destaques",
    numero: 3,
    frente: "perfil",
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
    passos: ["Crie de 4 a 6 destaques: Quem sou, Serviços ou Produtos, Como funciona, Depoimentos, Dúvidas e Contato.", "Use capas simples, com as cores da sua marca, e nomes curtos.", "Fixe 3 posts: um de apresentação, um do seu principal serviço e um depoimento ou resultado."],
  },
  {
    id: "conteudo",
    numero: 4,
    frente: "perfil",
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
    passos: ["Defina 3 objetivos para os posts: atrair novas pessoas, gerar confiança e convidar para o contato.", "Monte um calendário semanal simples, com pelo menos um post de cada objetivo.", "Antes de publicar, pergunte: “qual é o objetivo deste post?”. Se não souber responder, ajuste."],
  },
  {
    id: "confianca",
    numero: 5,
    frente: "perfil",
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
    passos: ["Peça autorização a 3 clientes satisfeitos e publique os depoimentos (print ou vídeo).", "Mostre os bastidores: como você faz, os materiais, a rotina e o cuidado com o cliente.", "Apareça: grave um vídeo curto se apresentando, para o cliente saber quem está por trás do negócio."],
  },
  {
    id: "conversao",
    numero: 6,
    frente: "perfil",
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
    passos: ["Escolha uma ação principal para o visitante: chamar no WhatsApp, agendar ou comprar.", "Coloque no link da bio o caminho para essa ação, com uma mensagem inicial pronta no WhatsApp.", "Teste tudo pelo celular de outra pessoa e repita o teste uma vez por mês."],
  },
  {
    id: "ia",
    numero: 7,
    frente: "perfil",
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
    passos: ["Separe 30 minutos por semana para planejar os posts da semana seguinte.", "Use a inteligência artificial para gerar ideias e rascunhos de legenda, contando qual é o seu nicho e quem é o seu cliente.", "Revise sempre: ajuste ao seu jeito de falar e confira as informações antes de publicar."],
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

// ---------------------------------------------------------------------------
// Frente 2: tráfego pago (Patrícia Penha)
// ---------------------------------------------------------------------------

export const PERGUNTAS_TRAFEGO: Pergunta<TrafegoId>[] = [
  {
    id: "anuncios",
    numero: 8,
    frente: "trafego",
    titulo: "Experiência com anúncios",
    enunciado: "Você já investiu em anúncios no Instagram?",
    opcoes: [
      { letra: "A", texto: "Invisto com planejamento e objetivo definido.", valor: 2 },
      { letra: "B", texto: "Já impulsionei pelo botão, sem estratégia.", valor: 1 },
      { letra: "C", texto: "Nunca anunciei.", valor: 0 },
    ],
    checklist: "Definir o objetivo dos anúncios",
    pontoForte: "Você já anuncia com planejamento e objetivo definido.",
    recomendacaoZero:
      "Antes do primeiro anúncio, organize o perfil e defina um objetivo simples, como receber mensagens no WhatsApp. Comece com um valor pequeno e um período de teste definido.",
    recomendacaoUm:
      "Troque o botão “Impulsionar” por campanhas com objetivo definido (mensagens, visitas ao perfil ou vendas), para que o anúncio chegue às pessoas certas.",
    passos: ["Em vez de só impulsionar, escolha um objetivo: mais mensagens ou mais visitas ao perfil.", "Anuncie um post que já foi bem sem anúncio (mais comentários, salvamentos ou mensagens).", "Faça um teste de 5 a 7 dias com um valor pequeno e anote o que aconteceu."],
  },
  {
    id: "publico",
    numero: 9,
    frente: "trafego",
    titulo: "Público dos anúncios",
    enunciado: "Você sabe escolher para quem o seu anúncio vai aparecer?",
    opcoes: [
      { letra: "A", texto: "Sei definir público, região e interesses.", valor: 2 },
      { letra: "B", texto: "Uso o público que o Instagram sugere.", valor: 1 },
      { letra: "C", texto: "Não sei como fazer.", valor: 0 },
    ],
    checklist: "Definir o público dos anúncios",
    pontoForte: "Você sabe escolher para quem o seu anúncio aparece.",
    recomendacaoZero:
      "Descreva quem é o seu cliente: região, faixa de idade, interesses e o problema que você resolve. Essa descrição é a base para configurar o público do anúncio.",
    recomendacaoUm:
      "Em vez de aceitar o público sugerido, configure região, idade e interesses de acordo com o seu cliente ideal e compare os resultados.",
    passos: ["Defina a região onde você atende ou vende.", "Escolha a faixa de idade e de 3 a 5 interesses ligados ao seu nicho.", "Teste dois públicos diferentes e mantenha o que trouxer mais conversas."],
  },
  {
    id: "medicao",
    numero: 10,
    frente: "trafego",
    titulo: "Medição de resultados",
    enunciado: "Você sabe se o dinheiro investido em anúncios trouxe clientes?",
    opcoes: [
      { letra: "A", texto: "Acompanho as mensagens e vendas geradas.", valor: 2 },
      { letra: "B", texto: "Olho só curtidas e alcance.", valor: 1 },
      { letra: "C", texto: "Não acompanho ou nunca anunciei.", valor: 0 },
    ],
    checklist: "Acompanhar mensagens e vendas geradas pelos anúncios",
    pontoForte: "Você acompanha as mensagens e vendas que os anúncios trazem.",
    recomendacaoZero:
      "Antes de investir, defina como vai medir o resultado: quantas mensagens, pedidos ou vendas vieram do anúncio. Pergunte também ao cliente como ele conheceu você.",
    recomendacaoUm:
      "Curtidas e alcance não mostram se o anúncio deu retorno. Acompanhe também as mensagens recebidas, os pedidos e as vendas, e compare com o valor investido.",
    passos: ["Antes de anunciar, anote quantas mensagens e vendas você recebe por semana.", "Durante o anúncio, conte as mensagens e pergunte a cada cliente: “como você me conheceu?”.", "Divida o valor investido pelo número de mensagens: esse é o seu custo por contato. Compare de uma campanha para outra."],
  },
  {
    id: "orcamento",
    numero: 11,
    frente: "trafego",
    titulo: "Orçamento e objetivo",
    enunciado: "Você tem um valor e um objetivo definidos para investir em anúncios?",
    opcoes: [
      { letra: "A", texto: "Sim, tenho valor mensal e objetivo claros.", valor: 2 },
      { letra: "B", texto: "Invisto quando sobra dinheiro.", valor: 1 },
      { letra: "C", texto: "Não tenho.", valor: 0 },
    ],
    checklist: "Definir valor mensal e objetivo para os anúncios",
    pontoForte: "Você tem valor e objetivo definidos para os anúncios.",
    recomendacaoZero:
      "Defina um valor mensal que caiba no seu caixa e um objetivo para ele. Investir com regularidade, mesmo pouco, ensina mais do que investir muito de vez em quando.",
    recomendacaoUm:
      "Transforme o investimento esporádico em um valor mensal fixo, com objetivo e prazo para avaliar se valeu a pena.",
    passos: ["Defina um valor mensal que não comprometa o seu caixa, mesmo que seja pequeno.", "Divida o valor em campanhas de 1 a 2 semanas, cada uma com um objetivo.", "No fim do mês, compare o investimento com as mensagens e vendas, e decida se aumenta, mantém ou ajusta."],
  },
];

/** Desempate das prioridades de tráfego: medição, público, orçamento, experiência. */
export const ORDEM_PRIORIDADE_TRAFEGO: TrafegoId[] = ["medicao", "publico", "orcamento", "anuncios"];

export const PONTUACAO_MAXIMA_TRAFEGO = PERGUNTAS_TRAFEGO.length * 2; // 8

export type Interesse = "sim" | "depois" | "nao";

/** Pergunta final, sem pontuação: serve para qualificar o lead no painel. */
export const PERGUNTA_INTERESSE: ItemQuestionario = {
  id: "interesse",
  numero: 12,
  frente: "trafego",
  titulo: "Seu interesse",
  enunciado: "Você gostaria de aprender a atrair clientes com tráfego pago?",
  opcoes: [
    { letra: "A", texto: "Sim, quero aprender.", valor: 2 },
    { letra: "B", texto: "Talvez mais para frente.", valor: 1 },
    { letra: "C", texto: "Agora não.", valor: 0 },
  ],
};

export const INTERESSE_POR_VALOR: Record<Valor, Interesse> = { 2: "sim", 1: "depois", 0: "nao" };

export const ROTULO_INTERESSE: Record<Interesse, string> = {
  sim: "Quer aprender",
  depois: "Mais para frente",
  nao: "Agora não",
};

// ---------------------------------------------------------------------------
// Parte 3 · Seu momento: não pontua. Serve para a equipe entender se o público
// pode investir e o que prefere (mentoria em grupo, individual ou agência).
// ---------------------------------------------------------------------------
export type Faturamento = "ate_5k" | "5k_15k" | "15k_50k" | "acima_50k" | "nao_informado";
export type Investimento = "nada" | "ate_300" | "300_1000" | "acima_1000" | "nao_informado";
export type Preferencia = "sozinho" | "individual" | "fazer_por_mim" | "nao_informado";

interface PerguntaMomento<C extends string> extends ItemQuestionario {
  id: MomentoId;
  /** Código guardado no banco para cada opção, na ordem das opções. */
  codigos: C[];
}

const naoDizer = (letra: Opcao["letra"], valor: number): Opcao => ({ letra, texto: "Prefiro não dizer.", valor });

export const PERGUNTA_FATURAMENTO: PerguntaMomento<Faturamento> = {
  id: "faturamento",
  numero: 13,
  frente: "momento",
  titulo: "Faturamento",
  enunciado: "Qual é o faturamento mensal médio do seu negócio?",
  opcoes: [
    { letra: "A", texto: "Até R$ 5 mil.", valor: 0 },
    { letra: "B", texto: "De R$ 5 mil a R$ 15 mil.", valor: 1 },
    { letra: "C", texto: "De R$ 15 mil a R$ 50 mil.", valor: 2 },
    { letra: "D", texto: "Acima de R$ 50 mil.", valor: 3 },
    naoDizer("E", 4),
  ],
  codigos: ["ate_5k", "5k_15k", "15k_50k", "acima_50k", "nao_informado"],
};

export const PERGUNTA_INVESTIMENTO: PerguntaMomento<Investimento> = {
  id: "investimento",
  numero: 14,
  frente: "momento",
  titulo: "Investimento em divulgação",
  enunciado: "Quanto você investe hoje, por mês, em divulgação (anúncios, designer, social media, agência)?",
  opcoes: [
    { letra: "A", texto: "Nada, por enquanto.", valor: 0 },
    { letra: "B", texto: "Até R$ 300.", valor: 1 },
    { letra: "C", texto: "De R$ 300 a R$ 1.000.", valor: 2 },
    { letra: "D", texto: "Acima de R$ 1.000.", valor: 3 },
    naoDizer("E", 4),
  ],
  codigos: ["nada", "ate_300", "300_1000", "acima_1000", "nao_informado"],
};

export const PERGUNTA_PREFERENCIA: PerguntaMomento<Preferencia> = {
  id: "preferencia",
  numero: 15,
  frente: "momento",
  titulo: "Como prefere resolver",
  enunciado: "Como você prefere resolver a divulgação do seu negócio?",
  opcoes: [
    { letra: "A", texto: "Quero aprender e fazer eu mesmo(a).", valor: 0 },
    { letra: "B", texto: "Quero aprender com acompanhamento individual.", valor: 1 },
    { letra: "C", texto: "Quero que alguém faça por mim.", valor: 2 },
    naoDizer("D", 3),
  ],
  codigos: ["sozinho", "individual", "fazer_por_mim", "nao_informado"],
};

export const PERGUNTAS_MOMENTO = [PERGUNTA_FATURAMENTO, PERGUNTA_INVESTIMENTO, PERGUNTA_PREFERENCIA] as const;

export const ROTULO_FATURAMENTO: Record<Faturamento, string> = {
  ate_5k: "Até R$ 5 mil", "5k_15k": "R$ 5 a 15 mil", "15k_50k": "R$ 15 a 50 mil",
  acima_50k: "Acima de R$ 50 mil", nao_informado: "Não informou",
};
export const ROTULO_INVESTIMENTO: Record<Investimento, string> = {
  nada: "Nada", ate_300: "Até R$ 300", "300_1000": "R$ 300 a 1.000",
  acima_1000: "Acima de R$ 1.000", nao_informado: "Não informou",
};
export const ROTULO_PREFERENCIA: Record<Preferencia, string> = {
  sozinho: "Aprender e fazer", individual: "Acompanhamento individual",
  fazer_por_mim: "Que façam por mim", nao_informado: "Não informou",
};

export interface Momento {
  faturamento: Faturamento;
  investimento: Investimento;
  preferencia: Preferencia;
}

/** Ordem em que as perguntas aparecem: 7 do perfil, 4 de tráfego, a de interesse e as 3 do momento. */
export const ITENS_QUESTIONARIO: ItemQuestionario[] = [
  ...PERGUNTAS,
  ...PERGUNTAS_TRAFEGO,
  PERGUNTA_INTERESSE,
  ...PERGUNTAS_MOMENTO,
];

export type CategoriaTrafegoId = "iniciando" | "desenvolvimento" | "estruturado";

export interface CategoriaTrafego {
  id: CategoriaTrafegoId;
  rotulo: string;
  titulo: string;
  texto: string;
}

export const CATEGORIAS_TRAFEGO: Record<CategoriaTrafegoId, CategoriaTrafego> = {
  iniciando: {
    id: "iniciando",
    rotulo: "Iniciando",
    titulo: "Tráfego pago: você está começando.",
    texto:
      "Você está dando os primeiros passos nos anúncios. Com planejamento, dá para começar com segurança e sem desperdiçar dinheiro.",
  },
  desenvolvimento: {
    id: "desenvolvimento",
    rotulo: "Em desenvolvimento",
    titulo: "Tráfego pago: em desenvolvimento.",
    texto:
      "Você já tem alguma experiência com anúncios. Agora vale organizar público, orçamento e acompanhamento para saber o que realmente traz clientes.",
  },
  estruturado: {
    id: "estruturado",
    rotulo: "Estruturado",
    titulo: "Tráfego pago: base estruturada.",
    texto:
      "Você já anuncia com planejamento. O próximo passo é acompanhar os resultados de perto e ajustar as campanhas com regularidade.",
  },
};

// ---------------------------------------------------------------------------
// Conclusão: qual frente vem primeiro (texto acolhedor para o participante;
// no painel aparece como "Prioridade: …").
// ---------------------------------------------------------------------------

export type FrentePrioritaria = "ambas" | "organizacao" | "trafego" | "otimizacao";

export const CONCLUSOES: Record<FrentePrioritaria, { titulo: string; texto: string; painel: string }> = {
  ambas: {
    titulo: "Seu próximo passo: primeiro o perfil, depois os anúncios.",
    texto:
      "Você está no momento ideal para estruturar sua divulgação do jeito certo: primeiro o perfil, depois os anúncios. A mentoria trabalha essas duas etapas.",
    painel: "Prioridade: perfil e tráfego",
  },
  organizacao: {
    titulo: "Seu próximo passo: organizar o perfil.",
    texto:
      "Antes de investir mais em anúncios, vale organizar o seu perfil. Assim, cada visitante que chegar encontra o que precisa para virar cliente.",
    painel: "Prioridade: organização do perfil",
  },
  trafego: {
    titulo: "Seu próximo passo: aprender tráfego pago.",
    texto:
      "Seu perfil já está preparado para receber visitantes. O próximo passo é aprender a atrair mais pessoas com tráfego pago, com planejamento.",
    painel: "Prioridade: tráfego pago",
  },
  otimizacao: {
    titulo: "Seu próximo passo: ajustar os detalhes.",
    texto:
      "Você já tem uma boa estrutura. Agora é hora de ajustar os detalhes e acompanhar os resultados para investir com mais segurança.",
    painel: "Prioridade: otimização",
  },
};

/** Mesma regra da função _frente_prioritaria do banco. "Precisa" = até 75%. */
export function frentePrioritaria(percentualPerfil: number, percentualTrafego: number): FrentePrioritaria {
  const perfil = percentualPerfil <= 75;
  const trafego = percentualTrafego <= 75;
  if (perfil && trafego) return "ambas";
  if (perfil) return "organizacao";
  if (trafego) return "trafego";
  return "otimizacao";
}

// ---------------------------------------------------------------------------
// Cálculo
// ---------------------------------------------------------------------------

export type Respostas = Partial<Record<ChaveResposta, number>>;
export type RespostasPerfil = Record<PerguntaId, Valor>;
export type RespostasTrafego = Record<TrafegoId, Valor>;

export interface Prioridade<Id extends ChaveResposta = PerguntaId> {
  pergunta: Pergunta<Id>;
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

export interface ResultadoTrafego {
  pontos: number;
  percentual: number;
  categoria: CategoriaTrafego;
  prioridades: Prioridade<TrafegoId>[];
  pontosFortes: Pergunta<TrafegoId>[];
  checklist: string[];
}

/** Todas as 15 respostas (perfil, tráfego, interesse e momento) estão preenchidas com opções válidas. */
export function respostasCompletas(r: Respostas): r is Record<ChaveResposta, number> {
  return ITENS_QUESTIONARIO.every((p) => p.opcoes.some((o) => o.valor === r[p.id]));
}

export function perfilCompleto(r: Partial<Record<string, unknown>> | null | undefined): r is RespostasPerfil {
  return !!r && PERGUNTAS.every((p) => r[p.id] === 0 || r[p.id] === 1 || r[p.id] === 2);
}

export function trafegoCompleto(r: Partial<Record<string, unknown>> | null | undefined): r is RespostasTrafego {
  return !!r && PERGUNTAS_TRAFEGO.every((p) => r[p.id] === 0 || r[p.id] === 1 || r[p.id] === 2);
}

export function separarRespostas(r: Record<ChaveResposta, number>) {
  const perfil = Object.fromEntries(PERGUNTAS.map((p) => [p.id, r[p.id]])) as RespostasPerfil;
  const trafego = Object.fromEntries(PERGUNTAS_TRAFEGO.map((p) => [p.id, r[p.id]])) as RespostasTrafego;
  const momento: Momento = {
    faturamento: PERGUNTA_FATURAMENTO.codigos[r.faturamento],
    investimento: PERGUNTA_INVESTIMENTO.codigos[r.investimento],
    preferencia: PERGUNTA_PREFERENCIA.codigos[r.preferencia],
  };
  return { perfil, trafego, interesse: INTERESSE_POR_VALOR[r.interesse as Valor], momento };
}

export function categoriaPorPercentual(percentual: number): Categoria {
  if (percentual <= 40) return CATEGORIAS.atencao;
  if (percentual <= 75) return CATEGORIAS.desenvolvimento;
  return CATEGORIAS.boa_base;
}

export function categoriaTrafegoPorPercentual(percentual: number): CategoriaTrafego {
  if (percentual <= 40) return CATEGORIAS_TRAFEGO.iniciando;
  if (percentual <= 75) return CATEGORIAS_TRAFEGO.desenvolvimento;
  return CATEGORIAS_TRAFEGO.estruturado;
}

/** Regra comum às duas frentes: 0 ponto antes de 1 ponto, desempate pela ordem dada, até 3. */
function calcularFrente<Id extends PerguntaId | TrafegoId>(
  perguntas: Pergunta<Id>[],
  ordem: Id[],
  r: Record<Id, Valor>,
) {
  const pontos = perguntas.reduce((soma, p) => soma + r[p.id], 0);
  const percentual = Math.round((pontos / (perguntas.length * 2)) * 100);
  const fracas = perguntas
    .filter((p) => r[p.id] < 2)
    .sort((a, b) => r[a.id] - r[b.id] || ordem.indexOf(a.id) - ordem.indexOf(b.id));
  const prioridades: Prioridade<Id>[] = fracas.slice(0, 3).map((p) => ({
    pergunta: p,
    valor: r[p.id],
    recomendacao: r[p.id] === 0 ? p.recomendacaoZero : p.recomendacaoUm,
  }));
  return { pontos, percentual, fracas, prioridades, pontosFortes: perguntas.filter((p) => r[p.id] === 2) };
}

export function calcularResultado(r: RespostasPerfil): ResultadoDiagnostico {
  const { pontos, percentual, fracas, prioridades, pontosFortes } = calcularFrente(PERGUNTAS, ORDEM_PRIORIDADE, r);
  const categoria = categoriaPorPercentual(percentual);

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

export function calcularTrafego(r: RespostasTrafego): ResultadoTrafego {
  const { pontos, percentual, fracas, prioridades, pontosFortes } = calcularFrente(
    PERGUNTAS_TRAFEGO,
    ORDEM_PRIORIDADE_TRAFEGO,
    r,
  );
  return {
    pontos,
    percentual,
    categoria: categoriaTrafegoPorPercentual(percentual),
    prioridades,
    pontosFortes,
    checklist: fracas.map((p) => p.checklist),
  };
}

// ---------------------------------------------------------------------------
// Compartilhamento: o link carrega só as respostas pontuadas (ex.: ?r=21012101021),
// nunca nome, telefone, e-mail, Instagram ou o interesse declarado.
// Links antigos, com só as 7 respostas do perfil, continuam abrindo.
// ---------------------------------------------------------------------------

export function codificarRespostas(r: RespostasPerfil, t?: RespostasTrafego | null): string {
  const perfil = PERGUNTAS.map((p) => String(r[p.id])).join("");
  return t ? perfil + PERGUNTAS_TRAFEGO.map((p) => String(t[p.id])).join("") : perfil;
}

export function decodificarRespostas(codigo: string | null): RespostasPerfil | null {
  if (!codigo || !/^[0-2]{7}$/.test(codigo)) return null;
  const r = {} as RespostasPerfil;
  PERGUNTAS.forEach((p, i) => {
    r[p.id] = Number(codigo[i]) as Valor;
  });
  return r;
}

export function decodificarCompartilhado(
  codigo: string | null,
): { perfil: RespostasPerfil; trafego: RespostasTrafego | null } | null {
  if (!codigo || !/^([0-2]{7}|[0-2]{11})$/.test(codigo)) return null;
  const perfil = decodificarRespostas(codigo.slice(0, 7))!;
  if (codigo.length === 7) return { perfil, trafego: null };
  const trafego = {} as RespostasTrafego;
  PERGUNTAS_TRAFEGO.forEach((p, i) => {
    trafego[p.id] = Number(codigo[7 + i]) as Valor;
  });
  return { perfil, trafego };
}

export function perguntaPorId(id: string): Pergunta<PerguntaId | TrafegoId> | undefined {
  return [...PERGUNTAS, ...PERGUNTAS_TRAFEGO].find((p) => p.id === id) as
    | Pergunta<PerguntaId | TrafegoId>
    | undefined;
}
