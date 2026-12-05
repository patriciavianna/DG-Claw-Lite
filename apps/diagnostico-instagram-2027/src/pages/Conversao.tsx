import { useState } from "react";
import { ArrowUpRight, CheckCircle2, Info, MessageCircle } from "lucide-react";
import { Aviso, Botao, BotaoLink } from "../components/ui";
import { useConfig } from "../lib/config";
import { registrarEvento, solicitarContato, type Sessao } from "../lib/api";
import { mensagemDeErro } from "../lib/servidor";

const MENTORAS = [
  {
    nome: "Patrícia Vianna",
    iniciais: "PV",
    area: "Estratégia digital, posicionamento, estruturação do Instagram e IA.",
  },
  {
    nome: "Patrícia Penha",
    iniciais: "PP",
    area: "Tráfego pago, campanhas e análise de anúncios.",
  },
];

/** Marca o link para a página de vendas contar quem veio do diagnóstico (se o link ainda não tiver origem). */
function comOrigemDiagnostico(link: string): string {
  try {
    const u = new URL(link);
    if (!u.searchParams.has("utm_source")) {
      u.searchParams.set("utm_source", "diagnostico");
      u.searchParams.set("utm_medium", "resultado");
    }
    return u.toString();
  } catch {
    return link;
  }
}

type Modo = "sessao" | "demo" | "compartilhado";

export function Conversao({
  sessao,
  modo,
  contatoJaPedido,
  aoPedirContato,
}: {
  sessao: Sessao | null;
  modo: Modo;
  contatoJaPedido: boolean;
  aoPedirContato: () => void;
}) {
  const config = useConfig();
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  const pedirContato = async () => {
    if (!sessao) return;
    setEnviando(true);
    setErro("");
    try {
      await solicitarContato(sessao);
      aoPedirContato();
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setEnviando(false);
    }
  };

  const linkMentoria = comOrigemDiagnostico(config?.link_mentoria ?? "https://divulgacaoemmaos.netlify.app/");
  const linkContato = config?.link_contato ?? "";

  return (
    <section
      className="nao-imprimir fundo-escuro mt-8 animate-surgir rounded-3xl bg-preto p-6 text-branco sm:p-10"
      aria-labelledby="titulo-conversao"
    >
      <h2 id="titulo-conversao" className="text-2xl font-extrabold leading-tight sm:text-3xl">
        Agora você já sabe por onde começar. Quer aprender a colocar isso em prática?
      </h2>
      <p className="mt-4 leading-relaxed text-neutral-300">
        Na mentoria <strong className="text-branco">Divulgação em Mãos</strong>, Patrícia Vianna e
        Patrícia Penha vão ensinar você a preparar seu Instagram, utilizar inteligência artificial e
        compreender como estruturar sua divulgação com tráfego pago.
      </p>

      <div className="mt-7 grid gap-3 sm:grid-cols-2">
        {MENTORAS.map((m) => (
          <div key={m.nome} className="flex gap-4 rounded-2xl border border-white/10 bg-white/5 p-4">
            <span
              className="grid size-12 shrink-0 place-items-center rounded-2xl bg-amarelo font-titulo font-extrabold text-preto"
              aria-hidden
            >
              {m.iniciais}
            </span>
            <div>
              <p className="font-titulo font-bold">{m.nome}</p>
              <p className="text-sm leading-relaxed text-neutral-300">{m.area}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-8 flex flex-col gap-3">
        <BotaoLink
          href={linkMentoria}
          onClick={() => registrarEvento("clique_mentoria", modo === "compartilhado" ? "compartilhado" : "resultado", sessao)}
          grande
          icone={<ArrowUpRight className="order-last size-5" aria-hidden />}>
          QUERO CONHECER A MENTORIA
        </BotaoLink>

        {modo === "sessao" && !contatoJaPedido && (
          <Botao
            grande
            variante="contorno"
            className="border-branco text-branco hover:bg-branco hover:text-preto"
            carregando={enviando}
            onClick={pedirContato}
            icone={<MessageCircle className="size-5" aria-hidden />}
          >
            QUERO CONVERSAR COM A EQUIPE
          </Botao>
        )}

        {modo === "sessao" && contatoJaPedido && (
          <div className="rounded-2xl bg-white/10 p-4" role="status">
            <p className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="size-5 text-amarelo" aria-hidden /> Pedido de conversa registrado.
            </p>
            {linkContato ? (
              <>
                <p className="mt-1 text-sm text-neutral-300">
                  Se preferir, já pode falar com a equipe agora pelo canal oficial:
                </p>
                <BotaoLink href={linkContato} variante="primario" className="mt-3 w-full sm:w-auto">
                  Abrir canal da equipe
                </BotaoLink>
              </>
            ) : (
              <p className="mt-1 text-sm text-neutral-300">
                A equipe da mentoria vai entrar em contato pelo WhatsApp que você informou.
              </p>
            )}
          </div>
        )}

        {modo === "compartilhado" &&
          (linkContato ? (
            <BotaoLink
              href={linkContato}
              grande
              variante="contorno"
              className="border-branco text-branco hover:bg-branco hover:text-preto"
              icone={<MessageCircle className="size-5" aria-hidden />}
            >
              QUERO CONVERSAR COM A EQUIPE
            </BotaoLink>
          ) : (
            <p className="flex gap-2 rounded-2xl bg-white/10 p-4 text-sm text-neutral-300">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
              Para pedir uma conversa com a equipe, faça o seu próprio diagnóstico.
            </p>
          ))}

        {modo === "demo" && (
          <p className="flex gap-2 rounded-2xl bg-white/10 p-4 text-sm text-neutral-300">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            Conversa com a equipe: disponível quando o aplicativo estiver conectado ao banco de
            dados. Neste modo demonstração nenhum pedido é registrado.
          </p>
        )}

        {erro && <Aviso tipo="erro">{erro}</Aviso>}
      </div>
    </section>
  );
}
