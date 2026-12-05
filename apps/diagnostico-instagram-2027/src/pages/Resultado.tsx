import { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ListChecks,
  Megaphone,
  Rocket,
  RotateCcw,
  Share2,
  Star,
  Target,
} from "lucide-react";
import { Botao, Cartao } from "../components/ui";
import {
  AVISO_DIAGNOSTICO,
  CONCLUSOES,
  RECOMENDACOES_OTIMIZACAO,
  calcularResultado,
  calcularTrafego,
  codificarRespostas,
  frentePrioritaria,
  type RespostasPerfil,
  type RespostasTrafego,
  type Valor,
} from "../lib/diagnostico";

function AnelPontuacao({ percentual, rotulo, pequeno }: { percentual: number; rotulo: string; pequeno?: boolean }) {
  const raio = 52;
  const circ = 2 * Math.PI * raio;
  return (
    <div
      className={`relative shrink-0 ${pequeno ? "size-28" : "size-36 sm:size-40"}`}
      role="img"
      aria-label={`${rotulo}: ${percentual}%`}
    >
      <svg viewBox="0 0 120 120" className="size-full -rotate-90">
        <circle cx="60" cy="60" r={raio} fill="none" stroke="currentColor" strokeWidth="10" className="text-white/15" />
        <circle
          cx="60"
          cy="60"
          r={raio}
          fill="none"
          stroke="#FFD329"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - percentual / 100)}
          className="transition-[stroke-dashoffset] duration-1000 ease-out"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <span className={`font-titulo font-extrabold ${pequeno ? "text-3xl" : "text-4xl"}`}>{percentual}%</span>
        </div>
      </div>
    </div>
  );
}

function Checklist({ itens }: { itens: string[] }) {
  const [feitos, setFeitos] = useState<Set<number>>(new Set());
  return (
    <ul className="space-y-2">
      {itens.map((item, i) => {
        const id = `check-${i}`;
        const feito = feitos.has(i);
        return (
          <li key={item}>
            <label htmlFor={id} className="flex cursor-pointer items-start gap-3 rounded-xl p-2 hover:bg-cinza">
              <input
                id={id}
                type="checkbox"
                checked={feito}
                onChange={() =>
                  setFeitos((f) => {
                    const n = new Set(f);
                    if (n.has(i)) n.delete(i);
                    else n.add(i);
                    return n;
                  })
                }
                className="mt-0.5 size-5 shrink-0 accent-preto"
              />
              <span className={feito ? "text-cinza-texto line-through" : ""}>{item}</span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}

function PlanoDeAcao({ grupos }: { grupos: { frente: string; itens: { id: string; titulo: string; passos: string[] }[] }[] }) {
  const comItens = grupos.filter((g) => g.itens.length);
  if (!comItens.length) return null;
  let n = 0;
  return (
    <Cartao className="animate-surgir">
      <h2 className="flex items-center gap-2 text-xl font-bold">
        <Rocket className="size-5" aria-hidden /> Seu plano de ação: passo a passo
      </h2>
      <p className="mt-1 text-sm text-cinza-texto">
        O que fazer, na prática, para melhorar cada prioridade. Comece pelo primeiro item e faça um
        de cada vez.
      </p>
      {comItens.map((g) => (
        <div key={g.frente} className="mt-5">
          <p className="text-xs font-bold uppercase tracking-wider text-cinza-texto">{g.frente}</p>
          <div className="mt-2 space-y-3">
            {g.itens.map((item) => {
              n++;
              return (
                <div key={item.id} className="rounded-2xl border border-cinza-borda p-4">
                  <h3 className="font-bold">
                    {n}. {item.titulo}
                  </h3>
                  <ol className="mt-2 space-y-1.5">
                    {item.passos.map((passo, i) => (
                      <li key={i} className="flex gap-2.5 text-[0.95rem] leading-relaxed">
                        <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-amarelo text-xs font-bold" aria-hidden>
                          {i + 1}
                        </span>
                        <span>{passo}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </Cartao>
  );
}

function ListaPrioridades({ itens }: { itens: { chave: string; titulo: string; texto: string; nota: Valor | null }[] }) {
  return (
    <ol className="mt-5 space-y-4">
      {itens.map((item, i) => (
        <li key={item.chave} className="flex gap-4 rounded-2xl bg-cinza p-4">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-amarelo font-titulo font-extrabold" aria-hidden>
            {i + 1}
          </span>
          <div>
            <h3 className="flex flex-wrap items-center gap-2 font-bold">
              {item.titulo}
              {item.nota !== null && (
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    item.nota === 0 ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-900"
                  }`}
                >
                  {item.nota === 0 ? "comece por aqui" : "pode melhorar"}
                </span>
              )}
            </h3>
            <p className="mt-1 leading-relaxed text-neutral-700">{item.texto}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function Resultado({
  respostas,
  trafego,
  compartilhado,
  aoRefazer,
}: {
  respostas: RespostasPerfil;
  /** Ausente em links antigos, que só tinham as 7 respostas do perfil. */
  trafego?: RespostasTrafego | null;
  compartilhado?: boolean;
  aoRefazer: () => void;
}) {
  const r = useMemo(() => calcularResultado(respostas), [respostas]);
  const t = useMemo(() => (trafego ? calcularTrafego(trafego) : null), [trafego]);
  const conclusao = t ? CONCLUSOES[frentePrioritaria(r.percentual, t.percentual)] : null;
  const checklist = t ? [...r.checklist, ...t.checklist.filter((c) => !r.checklist.includes(c))] : r.checklist;
  const [avisoCompartilhar, setAvisoCompartilhar] = useState("");

  const compartilhar = async () => {
    const base = (import.meta.env.VITE_URL_PUBLICA || window.location.origin).replace(/\/$/, "");
    const url = `${base}/resultado?r=${codificarRespostas(respostas, trafego)}`;
    const texto = t
      ? `Fiz o Diagnóstico Instagram 2027: perfil ${r.percentual}% e tráfego pago ${t.percentual}%. Faça o seu também:`
      : `Fiz o Diagnóstico Instagram 2027 e meu perfil ficou com ${r.percentual}%. Faça o seu também:`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Diagnóstico Instagram 2027", text: texto, url });
        return;
      }
      await navigator.clipboard.writeText(`${texto} ${url}`);
      setAvisoCompartilhar("Link copiado! Ele mostra só a pontuação e as recomendações, sem seus dados pessoais.");
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      setAvisoCompartilhar(`Copie este link: ${url}`);
    }
  };

  const dataHoje = new Date().toLocaleDateString("pt-BR");

  return (
    <section className="space-y-5" aria-labelledby="titulo-resultado">
      <div className="so-impressao mb-2">
        <p className="font-titulo text-lg font-extrabold">Diagnóstico Instagram 2027 — Divulgação em Mãos</p>
        <p className="text-sm text-neutral-600">Resultado gerado em {dataHoje}</p>
      </div>

      {compartilhado && (
        <p className="nao-imprimir rounded-2xl bg-amarelo/20 px-4 py-3 text-sm">
          Este é um diagnóstico compartilhado. Ele não mostra dados pessoais de quem respondeu.
        </p>
      )}

      <div className="cartao-impressao animate-surgir rounded-3xl bg-preto p-6 text-branco sm:p-8 print:bg-white print:text-black">
        <div className={t ? "grid gap-8 md:grid-cols-2" : ""}>
          <div className={`flex flex-col items-center gap-5 ${t ? "" : "sm:flex-row"} sm:items-center`}>
            <AnelPontuacao percentual={r.percentual} rotulo="Organização do perfil" pequeno={!!t} />
            <div className={`text-center ${t ? "" : "sm:text-left"}`}>
              <p className="text-xs font-bold uppercase tracking-wider text-amarelo print:text-black">
                {t ? "Organização do perfil · " : ""}
                {r.pontos} de 14 pontos
              </p>
              <h1 id="titulo-resultado" className="mt-1.5 text-2xl font-extrabold leading-tight sm:text-[1.7rem]">
                {r.categoria.titulo}
              </h1>
              <p className="mt-3 leading-relaxed text-neutral-300 print:text-neutral-700">{r.categoria.texto}</p>
            </div>
          </div>
          {t && (
            <div className="flex flex-col items-center gap-5 border-t border-white/15 pt-8 md:border-t-0 md:border-l md:pt-0 md:pl-8 print:border-neutral-300">
              <AnelPontuacao percentual={t.percentual} rotulo="Tráfego pago" pequeno />
              <div className="text-center">
                <p className="text-xs font-bold uppercase tracking-wider text-amarelo print:text-black">
                  Tráfego pago · {t.pontos} de 8 pontos
                </p>
                <h2 className="mt-1.5 text-2xl font-extrabold leading-tight sm:text-[1.7rem]">{t.categoria.titulo}</h2>
                <p className="mt-3 leading-relaxed text-neutral-300 print:text-neutral-700">{t.categoria.texto}</p>
              </div>
            </div>
          )}
        </div>
        {conclusao && (
          <div className="mt-8 rounded-2xl bg-amarelo p-5 text-preto print:border print:border-neutral-400 print:bg-white">
            <p className="font-titulo text-lg font-extrabold leading-snug">{conclusao.titulo}</p>
            <p className="mt-1.5 leading-relaxed">{conclusao.texto}</p>
          </div>
        )}
      </div>

      <Cartao className="animate-surgir">
        <h2 className="flex items-center gap-2 text-xl font-bold">
          <Target className="size-5 text-preto" aria-hidden />
          {r.todasPositivas
            ? `Recomendações para otimizar${t ? " o perfil" : ""}`
            : `Suas prioridades${t ? " no perfil" : ""}`}
        </h2>
        {!r.todasPositivas && (
          <p className="mt-1 text-sm text-cinza-texto">
            Comece por estes pontos, em ordem. Eles vieram das respostas com menor pontuação.
          </p>
        )}
        <ListaPrioridades
          itens={
            r.todasPositivas
              ? RECOMENDACOES_OTIMIZACAO.map((o) => ({ chave: o.titulo, titulo: o.titulo, texto: o.texto, nota: null }))
              : r.prioridades.map((p) => ({ chave: p.pergunta.id, titulo: p.pergunta.titulo, texto: p.recomendacao, nota: p.valor }))
          }
        />
      </Cartao>

      {t && t.prioridades.length > 0 && (
        <Cartao className="animate-surgir">
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <Megaphone className="size-5 text-preto" aria-hidden />
            Suas prioridades no tráfego pago
          </h2>
          <p className="mt-1 text-sm text-cinza-texto">
            Para investir em anúncios com mais segurança, comece por estes pontos.
          </p>
          <ListaPrioridades
            itens={t.prioridades.map((p) => ({ chave: p.pergunta.id, titulo: p.pergunta.titulo, texto: p.recomendacao, nota: p.valor }))}
          />
        </Cartao>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        <Cartao className="animate-surgir">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Star className="size-5" aria-hidden /> Pontos fortes
          </h2>
          {r.pontosFortes.length + (t?.pontosFortes.length ?? 0) ? (
            <ul className="mt-4 space-y-2.5">
              {[...r.pontosFortes, ...(t?.pontosFortes ?? [])].map((p) => (
                <li key={p.id} className="flex gap-2.5">
                  <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" aria-hidden />
                  <span>{p.pontoForte}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 flex gap-2.5 text-cinza-texto">
              <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden />
              Ainda não há pontos fortes declarados. Tudo bem: o checklist ao lado mostra por onde começar.
            </p>
          )}
        </Cartao>

        <Cartao className="animate-surgir">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <ListChecks className="size-5" aria-hidden /> Checklist de melhorias
          </h2>
          <p className="mt-1 text-xs text-cinza-texto nao-imprimir">Marque o que você já fez. Fica só no seu aparelho.</p>
          <div className="mt-3">
            <Checklist itens={checklist} />
          </div>
        </Cartao>
      </div>

      <PlanoDeAcao
        grupos={[
          {
            frente: "Organização do perfil",
            itens: r.prioridades.map((p) => ({ id: p.pergunta.id, titulo: p.pergunta.titulo, passos: p.pergunta.passos })),
          },
          {
            frente: "Tráfego pago",
            itens: (t?.prioridades ?? []).map((p) => ({ id: p.pergunta.id, titulo: p.pergunta.titulo, passos: p.pergunta.passos })),
          },
        ]}
      />

      <p className="rounded-2xl border border-cinza-borda bg-branco px-4 py-3 text-xs leading-relaxed text-cinza-texto">
        {AVISO_DIAGNOSTICO}
      </p>

      <div className="nao-imprimir flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <Botao variante="escuro" onClick={() => window.print()} icone={<Download className="size-4" aria-hidden />}>
          Baixar PDF
        </Botao>
        <Botao variante="contorno" onClick={compartilhar} icone={<Share2 className="size-4" aria-hidden />}>
          Compartilhar resultado
        </Botao>
        <Botao variante="fantasma" onClick={aoRefazer} icone={<RotateCcw className="size-4" aria-hidden />}>
          {compartilhado ? "Fazer o meu diagnóstico" : "Refazer o diagnóstico"}
        </Botao>
      </div>
      {avisoCompartilhar && (
        <p className="nao-imprimir break-all text-sm text-cinza-texto" role="status">
          {avisoCompartilhar}
        </p>
      )}
    </section>
  );
}
