import { ArrowRight, Clock, Gift, Sparkles } from "lucide-react";
import { useEffect } from "react";
import { Botao } from "../components/ui";
import { registrarEvento } from "../lib/api";

export function Inicio({ aoComecar, temProgresso, aoContinuar }: {
  aoComecar: () => void;
  temProgresso: boolean;
  aoContinuar: () => void;
}) {
  useEffect(() => registrarEvento("visita", "inicio"), []);
  return (
    <section className="animate-surgir py-6 sm:py-12" aria-labelledby="titulo-inicio">
      <p className="mb-5 inline-flex items-center gap-2 rounded-full bg-amarelo px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-preto">
        <Sparkles className="size-3.5" aria-hidden /> Diagnóstico Instagram 2027
      </p>
      <h1
        id="titulo-inicio"
        className="text-[1.9rem] font-extrabold uppercase leading-[1.1] tracking-tight sm:text-5xl"
      >
        Empreendedor, seu Instagram está preparado para <span className="text-amarelo">2027</span>?
      </h1>
      <p className="mt-6 text-lg leading-relaxed text-neutral-200 sm:text-xl">
        Antes de investir em anúncios, descubra o que precisa melhorar na estrutura, no conteúdo e
        na comunicação do seu perfil.
      </p>
      <p className="mt-4 text-base leading-relaxed text-neutral-400">
        Responda a perguntas rápidas sobre o seu perfil e sobre anúncios e receba um diagnóstico inicial gratuito com recomendações
        práticas para o seu negócio.
      </p>

      <div className="mt-9 flex flex-col gap-3 sm:flex-row">
        <Botao grande onClick={aoComecar} icone={<ArrowRight className="size-5 order-last" aria-hidden />}>
          COMEÇAR MEU DIAGNÓSTICO
        </Botao>
        {temProgresso && (
          <Botao grande variante="fantasma" className="text-branco hover:bg-white/10" onClick={aoContinuar}>
            Continuar de onde parei
          </Botao>
        )}
      </div>

      <ul className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-neutral-300" aria-label="Sobre o diagnóstico">
        <li className="flex items-center gap-1.5"><Gift className="size-4 text-amarelo" aria-hidden /> Gratuito</li>
        <li className="flex items-center gap-1.5"><Clock className="size-4 text-amarelo" aria-hidden /> Aproximadamente 3 minutos</li>
        <li className="flex items-center gap-1.5"><Sparkles className="size-4 text-amarelo" aria-hidden /> Resultado personalizado</li>
      </ul>

      <div className="mt-12 grid gap-3 sm:grid-cols-3">
        {[
          ["1", "Cadastro rápido", "Sem senha e sem criar conta."],
          ["2", "Sete perguntas", "Sobre oferta, bio, conteúdo e contato."],
          ["3", "Seu diagnóstico", "Pontuação, prioridades e checklist."],
        ].map(([n, t, d]) => (
          <div key={n} className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <span className="font-titulo text-sm font-bold text-amarelo">{n}</span>
            <p className="mt-1 font-semibold">{t}</p>
            <p className="text-sm text-neutral-400">{d}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
