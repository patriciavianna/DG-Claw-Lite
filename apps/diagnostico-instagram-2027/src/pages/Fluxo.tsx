// Fluxo público: Início → Cadastro → Perguntas (perfil + tráfego) → Resultado → Mentoria / conversa.
import { useEffect, useRef, useState } from "react";
import { Layout } from "../components/Layout";
import { Inicio } from "./Inicio";
import { Cadastro } from "./Cadastro";
import { Questionario } from "./Questionario";
import { Resultado } from "./Resultado";
import { Conversao } from "./Conversao";
import { ITENS_QUESTIONARIO, respostasCompletas, separarRespostas, type Respostas, type Valor } from "../lib/diagnostico";
import { CADASTRO_VAZIO, type DadosCadastro } from "../lib/validacao";
import { registrarLead, salvarDiagnostico, type Sessao } from "../lib/api";
import { mensagemDeErro } from "../lib/servidor";

type Etapa = "inicio" | "cadastro" | "perguntas" | "resultado";

interface Estado {
  etapa: Etapa;
  indice: number;
  respostas: Respostas;
  dados: DadosCadastro;
  sessao: Sessao | null;
  contatoPedido: boolean;
  concluido: boolean;
}

const CHAVE = "dim-fluxo";
const INICIAL: Estado = {
  etapa: "inicio",
  indice: 0,
  respostas: {},
  dados: CADASTRO_VAZIO,
  sessao: null,
  contatoPedido: false,
  concluido: false,
};

function carregar(): Estado {
  try {
    const salvo = sessionStorage.getItem(CHAVE);
    if (salvo) return { ...INICIAL, ...(JSON.parse(salvo) as Estado), etapa: "inicio" };
  } catch {
    /* sem storage */
  }
  return INICIAL;
}

export function Fluxo() {
  const [estado, setEstado] = useState<Estado>(carregar);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const atual = useRef(estado);
  atual.current = estado;

  // Guarda o progresso só nesta aba (sessionStorage some ao fechar o navegador)
  useEffect(() => {
    try {
      sessionStorage.setItem(CHAVE, JSON.stringify(estado));
    } catch {
      /* sem storage */
    }
  }, [estado]);

  const atualizar = (parcial: Partial<Estado>) => {
    setErro("");
    setEstado((e) => ({ ...e, ...parcial }));
    if (parcial.etapa) window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const comecar = () => {
    if (atual.current.sessao) atualizar({ etapa: "perguntas", indice: 0, respostas: {}, concluido: false });
    else atualizar({ etapa: "cadastro" });
  };

  const continuar = () => {
    const e = atual.current;
    if (!e.sessao) atualizar({ etapa: "cadastro" });
    else if (e.concluido && respostasCompletas(e.respostas)) atualizar({ etapa: "resultado" });
    else atualizar({ etapa: "perguntas" });
  };

  const novoCadastro = () => {
    try {
      sessionStorage.removeItem(CHAVE);
    } catch {
      /* sem storage */
    }
    setEstado({ ...INICIAL, etapa: "cadastro" });
  };

  const enviarCadastro = async () => {
    setEnviando(true);
    setErro("");
    try {
      const sessao = await registrarLead(atual.current.dados);
      atualizar({ sessao, etapa: "perguntas", indice: 0, respostas: {}, contatoPedido: false, concluido: false });
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setEnviando(false);
    }
  };

  const responder = (valor: Valor) => {
    const p = ITENS_QUESTIONARIO[atual.current.indice];
    setEstado((e) => ({ ...e, respostas: { ...e.respostas, [p.id]: valor } }));
  };

  const avancar = async () => {
    const e = atual.current;
    if (e.respostas[ITENS_QUESTIONARIO[e.indice].id] === undefined) return;
    if (e.indice < ITENS_QUESTIONARIO.length - 1) {
      atualizar({ indice: e.indice + 1 });
      return;
    }
    if (!respostasCompletas(e.respostas) || !e.sessao) return;
    setEnviando(true);
    setErro("");
    try {
      await salvarDiagnostico(e.sessao, separarRespostas(e.respostas));
      atualizar({ etapa: "resultado", concluido: true });
    } catch (err) {
      setErro(mensagemDeErro(err));
    } finally {
      setEnviando(false);
    }
  };

  const voltarPergunta = () => {
    const e = atual.current;
    if (e.indice > 0) atualizar({ indice: e.indice - 1 });
    else atualizar({ etapa: "inicio" });
  };

  const refazer = () => atualizar({ etapa: "perguntas", indice: 0, respostas: {}, concluido: false });

  const { etapa } = estado;

  return (
    <Layout escuro={etapa === "inicio"}>
      {etapa === "inicio" && (
        <>
          <Inicio
            aoComecar={comecar}
            temProgresso={!!estado.sessao}
            aoContinuar={continuar}
          />
          {estado.sessao && (
            <p className="text-sm text-neutral-400">
              Não é você?{" "}
              <button type="button" onClick={novoCadastro} className="font-semibold text-branco underline underline-offset-2">
                Fazer um novo cadastro
              </button>
            </p>
          )}
        </>
      )}

      {etapa === "cadastro" && (
        <Cadastro
          dados={estado.dados}
          aoMudar={(dados) => setEstado((e) => ({ ...e, dados }))}
          aoEnviar={enviarCadastro}
          aoVoltar={() => atualizar({ etapa: "inicio" })}
          enviando={enviando}
          erroEnvio={erro}
        />
      )}

      {etapa === "perguntas" && (
        <Questionario
          indice={estado.indice}
          respostas={estado.respostas}
          aoResponder={responder}
          aoAvancar={avancar}
          aoVoltar={voltarPergunta}
          enviando={enviando}
          erroEnvio={erro}
        />
      )}

      {etapa === "resultado" && respostasCompletas(estado.respostas) && (
        <>
          <Resultado
            respostas={separarRespostas(estado.respostas).perfil}
            trafego={separarRespostas(estado.respostas).trafego}
            aoRefazer={refazer}
          />
          <Conversao
            sessao={estado.sessao}
            modo={estado.sessao?.demo ? "demo" : "sessao"}
            contatoJaPedido={estado.contatoPedido}
            aoPedirContato={() => atualizar({ contatoPedido: true })}
          />
        </>
      )}
    </Layout>
  );
}
