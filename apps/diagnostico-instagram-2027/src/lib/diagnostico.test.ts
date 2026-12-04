import { describe, expect, it } from "vitest";
import {
  PERGUNTAS,
  calcularResultado,
  codificarRespostas,
  decodificarRespostas,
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

  it("usa a recomendação do prompt para bio e conversão com 0 ponto", () => {
    const res = calcularResultado(r("2020200"));
    const textos = Object.fromEntries(res.prioridades.map((p) => [p.pergunta.id, p.recomendacao]));
    expect(textos.conversao).toBe(
      "Defina uma ação principal para o visitante e verifique se o link de contato, agendamento ou compra funciona corretamente.",
    );
    expect(textos.bio).toBe(
      "Reescreva sua bio para explicar o serviço oferecido, o público atendido e como solicitar mais informações.",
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
