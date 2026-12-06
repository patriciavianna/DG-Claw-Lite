import { useEffect, useRef } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { Aviso, BarraProgresso, Botao, Cartao } from "../components/ui";
import { ITENS_QUESTIONARIO, type Respostas } from "../lib/diagnostico";

export function Questionario({
  indice,
  respostas,
  aoResponder,
  aoAvancar,
  aoVoltar,
  enviando,
  erroEnvio,
}: {
  indice: number;
  respostas: Respostas;
  aoResponder: (valor: number) => void;
  aoAvancar: () => void;
  aoVoltar: () => void;
  enviando: boolean;
  erroEnvio: string;
}) {
  const pergunta = ITENS_QUESTIONARIO[indice];
  const escolhida = respostas[pergunta.id];
  const ultima = indice === ITENS_QUESTIONARIO.length - 1;
  const anterior = indice > 0 ? ITENS_QUESTIONARIO[indice - 1].frente : null;
  const inicioTrafego = pergunta.frente === "trafego" && anterior === "perfil";
  const inicioMomento = pergunta.frente === "momento" && anterior !== "momento";
  const tituloRef = useRef<HTMLHeadingElement>(null);
  const avancoAgendado = useRef<number | undefined>(undefined);

  // Ao trocar de pergunta, leva o foco ao enunciado (leitores de tela e teclado)
  useEffect(() => {
    tituloRef.current?.focus();
    return () => window.clearTimeout(avancoAgendado.current);
  }, [indice]);

  return (
    <section aria-labelledby="enunciado">
      <BarraProgresso atual={indice + 1} total={ITENS_QUESTIONARIO.length} />

      {inicioTrafego && (
        <p className="mt-5 animate-surgir rounded-2xl bg-amarelo/20 px-4 py-3 text-sm leading-relaxed">
          <strong>Parte 2 · Tráfego pago.</strong> Agora, algumas perguntas rápidas sobre anúncios. Não existe
          resposta certa: se você nunca anunciou, tudo bem.
        </p>
      )}

      {inicioMomento && (
        <p className="mt-5 animate-surgir rounded-2xl bg-amarelo/20 px-4 py-3 text-sm leading-relaxed">
          <strong>Parte 3 · Seu momento.</strong> Três perguntas rápidas para a equipe entender o momento do
          seu negócio. Elas não mudam a sua nota, e você pode escolher “Prefiro não dizer”.
        </p>
      )}

      <Cartao className="mt-5 animate-surgir" key={pergunta.id}>
        <p className="text-xs font-bold uppercase tracking-wider text-cinza-texto">
          {pergunta.frente === "perfil" ? "Perfil" : pergunta.frente === "trafego" ? "Tráfego pago" : "Seu momento"} · Pergunta {pergunta.numero} ·{" "}
          {pergunta.titulo}
        </p>
        <h1
          id="enunciado"
          ref={tituloRef}
          tabIndex={-1}
          className="mt-2 text-xl font-bold leading-snug outline-none sm:text-2xl"
        >
          {pergunta.enunciado}
        </h1>

        <fieldset className="mt-6">
          <legend className="sr-only">{pergunta.enunciado}</legend>
          <div className="space-y-3">
            {pergunta.opcoes.map((op) => {
              const marcada = escolhida === op.valor;
              const id = `op-${pergunta.id}-${op.letra}`;
              return (
                <label
                  key={op.letra}
                  htmlFor={id}
                  className={`group flex min-h-16 cursor-pointer items-center gap-4 rounded-2xl border-2 p-4 transition-all duration-200 has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-amarelo/60 ${
                    marcada
                      ? "border-preto bg-amarelo/15 shadow-sm"
                      : "border-cinza-borda bg-branco hover:border-neutral-400"
                  }`}
                >
                  <input
                    id={id}
                    type="radio"
                    name={pergunta.id}
                    className="sr-only"
                    checked={marcada}
                    onChange={() => aoResponder(op.valor)}
                    onClick={(e) => {
                      // Clique/toque avança sozinho; teclado (detail = 0) não, para não pular perguntas.
                      if (e.detail > 0 && !ultima) {
                        window.clearTimeout(avancoAgendado.current);
                        avancoAgendado.current = window.setTimeout(aoAvancar, 280);
                      }
                    }}
                  />
                  <span
                    className={`grid size-9 shrink-0 place-items-center rounded-xl font-titulo text-sm font-bold transition-colors ${
                      marcada ? "bg-preto text-amarelo" : "bg-cinza text-preto group-hover:bg-cinza-borda"
                    }`}
                    aria-hidden
                  >
                    {marcada ? <Check className="size-4" /> : op.letra}
                  </span>
                  <span className="text-base font-medium leading-snug">{op.texto}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {erroEnvio && (
          <Aviso tipo="erro" titulo="Não foi possível salvar o diagnóstico" className="mt-5">
            {erroEnvio}
          </Aviso>
        )}

        <div className="mt-7 flex items-center justify-between gap-3">
          <Botao variante="fantasma" onClick={aoVoltar} icone={<ArrowLeft className="size-4" aria-hidden />}>
            {indice === 0 ? "Meus dados" : "Anterior"}
          </Botao>
          <Botao
            onClick={aoAvancar}
            disabled={escolhida === undefined}
            carregando={enviando}
            grande={ultima}
            icone={!enviando && <ArrowRight className="order-last size-4" aria-hidden />}
          >
            {ultima ? (enviando ? "Calculando…" : "VER MEU RESULTADO") : "Próxima"}
          </Botao>
        </div>
      </Cartao>
    </section>
  );
}
