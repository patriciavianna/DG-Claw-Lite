import { describe, expect, it } from "vitest";
import {
  ITENS_QUESTIONARIO,
  PERGUNTAS,
  PERGUNTAS_TRAFEGO,
  calcularResultado,
  calcularTrafego,
  codificarRespostas,
  decodificarCompartilhado,
  decodificarRespostas,
  frentePrioritaria,
  respostasCompletas,
  separarRespostas,
  type PerguntaId,
  type Valor,
} from "./diagnostico";
import { validarCadastro, normalizarInstagram, CADASTRO_VAZIO } from "./validacao";
import { celulaCsv } from "./csv";

const r = (codigo: string) => decodificarRespostas(codigo)!;

describe("pontuação e categorias", () => {
  it("tem 7 perguntas, 3 opções cada, valores 2/1/0", () => {
    expect(PERGUNTAS).toHaveLength(7);
    for (const p of PERGUNTAS) expect(p.opcoes.map((o) => o.valor)).toEqual([2, 1, 0]);
  });

  it("faixas: 0–40% atenção, >40–75% desenvolvimento, >75% boa base", () => {
    expect(calcularResultado(r("0000000")).categoria.id).toBe("atencao");
    expect(calcularResultado(r("2210000")).percentual).toBe(36); // 5/14
    expect(calcularResultado(r("2210000")).categoria.id).toBe("atencao");
    expect(calcularResultado(r("2220000")).percentual).toBe(43); // 6/14
    expect(calcularResultado(r("2220000")).categoria.id).toBe("desenvolvimento");
    expect(calcularResultado(r("2222200")).percentual).toBe(71); // 10/14
    expect(calcularResultado(r("2222200")).categoria.id).toBe("desenvolvimento");
    expect(calcularResultado(r("2222210")).percentual).toBe(79); // 11/14
    expect(calcularResultado(r("2222210")).categoria.id).toBe("boa_base");
    expect(calcularResultado(r("2222222")).percentual).toBe(100);
  });

  it("prioridades: zeros antes de uns, desempate conversão > oferta > bio > confiança > destaques > conteúdo > IA", () => {
    // ordem do questionário: oferta, bio, destaques, conteudo, confianca, conversao, ia
    const res = calcularResultado(r("1101102"));
    expect(res.prioridades.map((p) => p.pergunta.id)).toEqual(["conversao", "destaques", "oferta"]);
    const todosZero = calcularResultado(r("0000000"));
    expect(todosZero.prioridades.map((p) => p.pergunta.id)).toEqual(["conversao", "oferta", "bio"]);
  });

  it("usa a recomendação para bio e conversão com 0 ponto", () => {
    const res = calcularResultado(r("2020200"));
    const textos = Object.fromEntries(res.prioridades.map((p) => [p.pergunta.id, p.recomendacao]));
    expect(textos.conversao).toBe(
      "Defina uma ação principal para o visitante e verifique se o link de contato, agendamento ou compra funciona corretamente.",
    );
    expect(textos.bio).toBe(
      "Reescreva sua bio para deixar claro o seu nicho, o serviço oferecido e como solicitar mais informações.",
    );
  });

  it("todas positivas: sem prioridades, marca otimização", () => {
    const res = calcularResultado(r("2222222"));
    expect(res.todasPositivas).toBe(true);
    expect(res.prioridades).toHaveLength(0);
    expect(res.pontosFortes).toHaveLength(7);
  });

  it("todas as 2.187 combinações: no máximo 3 prioridades, todas com 0/1 ponto, ordenadas", () => {
    for (let n = 0; n < 3 ** 7; n++) {
      const codigo = n.toString(3).padStart(7, "0");
      const res = calcularResultado(r(codigo));
      expect(res.prioridades.length).toBeLessThanOrEqual(3);
      const vals = res.prioridades.map((p) => p.valor);
      expect([...vals].sort()).toEqual(vals);
      expect(vals.every((v) => v < 2)).toBe(true);
      expect(new Set(res.checklist).size).toBe(res.checklist.length);
    }
  });

  it("link de compartilhamento leva só as respostas", () => {
    const resp = { oferta: 2, bio: 1, destaques: 0, conteudo: 1, confianca: 2, conversao: 0, ia: 1 } as Record<PerguntaId, Valor>;
    expect(codificarRespostas(resp)).toBe("2101201");
    expect(decodificarRespostas("2101201")).toEqual(resp);
    expect(decodificarRespostas("21012013")).toBeNull();
    expect(decodificarRespostas("<script>")).toBeNull();
  });
});

describe("frente de tráfego pago", () => {
  const t = (codigo: string) => decodificarCompartilhado("2222222" + codigo)!.trafego!;

  it("tem 4 perguntas pontuadas, 2/1/0, e 15 itens no questionário (interesse e momento sem nota)", () => {
    expect(PERGUNTAS_TRAFEGO).toHaveLength(4);
    for (const p of PERGUNTAS_TRAFEGO) expect(p.opcoes.map((o) => o.valor)).toEqual([2, 1, 0]);
    expect(ITENS_QUESTIONARIO).toHaveLength(15);
    expect(ITENS_QUESTIONARIO[11].id).toBe("interesse");
    expect(ITENS_QUESTIONARIO.slice(12).map((p) => p.id)).toEqual(["faturamento", "investimento", "preferencia"]);
    expect(ITENS_QUESTIONARIO.map((p) => p.numero)).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
  });

  it("faixas: até 40% iniciando, até 75% em desenvolvimento, acima estruturado", () => {
    expect(calcularTrafego(t("0000")).categoria.id).toBe("iniciando");
    expect(calcularTrafego(t("2100")).percentual).toBe(38); // 3/8
    expect(calcularTrafego(t("2100")).categoria.id).toBe("iniciando");
    expect(calcularTrafego(t("2200")).percentual).toBe(50);
    expect(calcularTrafego(t("2210")).percentual).toBe(63);
    expect(calcularTrafego(t("2220")).categoria.id).toBe("desenvolvimento"); // 75%
    expect(calcularTrafego(t("2221")).categoria.id).toBe("estruturado"); // 88%
  });

  it("prioridades: zeros antes de uns, desempate medição > público > orçamento > experiência", () => {
    // ordem do questionário: anuncios, publico, medicao, orcamento
    expect(calcularTrafego(t("0000")).prioridades.map((p) => p.pergunta.id)).toEqual(["medicao", "publico", "orcamento"]);
    expect(calcularTrafego(t("1102")).prioridades.map((p) => p.pergunta.id)).toEqual(["medicao", "publico", "anuncios"]);
  });

  it("frente prioritária pelas duas notas (até 75% = precisa)", () => {
    expect(frentePrioritaria(43, 50)).toBe("ambas");
    expect(frentePrioritaria(75, 88)).toBe("organizacao");
    expect(frentePrioritaria(79, 75)).toBe("trafego");
    expect(frentePrioritaria(79, 88)).toBe("otimizacao");
  });

  it("separa as respostas e exige as 15", () => {
    const todas = { ...r("2101201"), ...t("1020"), interesse: 2, faturamento: 2, investimento: 4, preferencia: 1 } as const;
    expect(respostasCompletas(todas)).toBe(true);
    expect(respostasCompletas({ ...r("2101201"), ...t("1020"), interesse: 2 })).toBe(false);
    expect(respostasCompletas({ ...todas, preferencia: 4 })).toBe(false); // só há 4 opções (0 a 3)
    const s = separarRespostas(todas);
    expect(s.interesse).toBe("sim");
    expect(s.momento).toEqual({ faturamento: "15k_50k", investimento: "nao_informado", preferencia: "individual" });
    expect(Object.keys(s.trafego)).toEqual(["anuncios", "publico", "medicao", "orcamento"]);
  });

  it("link de compartilhamento com as duas frentes; links antigos continuam valendo", () => {
    expect(codificarRespostas(r("2101201"), t("1020"))).toBe("21012011020");
    expect(decodificarCompartilhado("21012011020")!.trafego).toEqual(t("1020"));
    expect(decodificarCompartilhado("2101201")!.trafego).toBeNull();
    expect(decodificarCompartilhado("210120110")).toBeNull();
  });
});

describe("validação do cadastro", () => {
  const ok = { ...CADASTRO_VAZIO, nome: "Maria Silva", telefone: "11 98765-4321", instagram: "@maria.doces", cienciaAviso: true };

  it("aceita um cadastro válido sem e-mail", () => {
    expect(validarCadastro(ok)).toEqual({});
  });
  it("exige nome completo, WhatsApp, Instagram e ciência do aviso", () => {
    const e = validarCadastro(CADASTRO_VAZIO);
    expect(Object.keys(e).sort()).toEqual(["cienciaAviso", "instagram", "nome", "telefone"]);
  });
  it("valida DDD brasileiro e e-mail", () => {
    expect(validarCadastro({ ...ok, telefone: "98765-4321" }).telefone).toBeTruthy();
    expect(validarCadastro({ ...ok, email: "maria@" }).email).toBeTruthy();
  });
  it("exige canal quando autoriza mensagens, e e-mail para canal e-mail", () => {
    expect(validarCadastro({ ...ok, autorizaMensagens: true }).autorizaMensagens).toBeTruthy();
    expect(validarCadastro({ ...ok, autorizaMensagens: true, canalEmail: true }).email).toBeTruthy();
  });
  it("normaliza o Instagram", () => {
    expect(normalizarInstagram(" @Maria.Doces ")).toBe("maria.doces");
    expect(normalizarInstagram("https://www.instagram.com/maria.doces/?hl=pt")).toBe("maria.doces");
  });
});

describe("CSV", () => {
  it("neutraliza fórmulas, mantém telefones", () => {
    expect(celulaCsv("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(celulaCsv("+5511987654321")).toBe("+5511987654321");
    expect(celulaCsv("-cmd")).toBe("'-cmd");
    expect(celulaCsv('a;"b"')).toBe('"a;""b"""');
  });
});

describe("plano de ação", () => {
  it("toda pergunta pontuada tem 3 passos práticos", () => {
    for (const p of [...PERGUNTAS, ...PERGUNTAS_TRAFEGO]) {
      expect(p.passos).toHaveLength(3);
      for (const passo of p.passos) expect(passo.length).toBeGreaterThan(20);
    }
  });
});
