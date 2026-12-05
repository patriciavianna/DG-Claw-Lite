import {
  forwardRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
} from "react";
import { AlertTriangle, CheckCircle2, Info, Loader2 } from "lucide-react";

type Variante = "primario" | "escuro" | "contorno" | "fantasma" | "perigo";

const VARIANTES: Record<Variante, string> = {
  primario:
    "bg-amarelo text-preto hover:bg-amarelo-escuro shadow-[0_8px_24px_-10px_rgba(255,211,41,0.9)]",
  escuro: "bg-preto text-branco hover:bg-neutral-800",
  contorno: "border-2 border-preto text-preto hover:bg-preto hover:text-branco",
  fantasma: "text-preto hover:bg-black/5",
  perigo: "bg-red-700 text-white hover:bg-red-800",
};

interface BotaoProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: Variante;
  carregando?: boolean;
  grande?: boolean;
  icone?: ReactNode;
}

export function Botao({
  variante = "primario",
  carregando,
  grande,
  icone,
  className = "",
  children,
  disabled,
  ...resto
}: BotaoProps) {
  return (
    <button
      {...resto}
      disabled={disabled || carregando}
      aria-busy={carregando || undefined}
      className={`inline-flex items-center justify-center gap-2 rounded-2xl font-semibold tracking-wide transition-all duration-200 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 ${
        grande ? "min-h-14 px-7 text-base sm:text-lg" : "min-h-11 px-5 text-sm"
      } ${VARIANTES[variante]} ${className}`}
    >
      {carregando ? <Loader2 className="size-5 animate-spin" aria-hidden /> : icone}
      {children}
    </button>
  );
}

/** Link com aparência de botão (para destinos externos). */
export function BotaoLink({
  href,
  variante = "primario",
  grande,
  icone,
  children,
  className = "",
  onClick,
}: {
  href: string;
  variante?: Variante;
  grande?: boolean;
  icone?: ReactNode;
  children: ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <a
      href={href}
      onClick={onClick}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center justify-center gap-2 rounded-2xl text-center font-semibold tracking-wide transition-all duration-200 active:scale-[0.98] ${
        grande ? "min-h-14 px-7 text-base sm:text-lg" : "min-h-11 px-5 text-sm"
      } ${VARIANTES[variante]} ${className}`}
    >
      {icone}
      {children}
    </a>
  );
}

export function Cartao({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`cartao-impressao rounded-3xl bg-branco p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_12px_32px_-16px_rgba(0,0,0,0.18)] sm:p-8 ${className}`}
    >
      {children}
    </div>
  );
}

export function BarraProgresso({ atual, total }: { atual: number; total: number }) {
  const pct = Math.round((atual / total) * 100);
  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-sm font-medium text-cinza-texto">
        <span>
          Pergunta {atual} de {total}
        </span>
        <span>{pct}%</span>
      </div>
      <div
        className="h-2.5 w-full overflow-hidden rounded-full bg-cinza-borda"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={atual}
        aria-label={`Progresso: pergunta ${atual} de ${total}`}
      >
        <div
          className="h-full rounded-full bg-amarelo transition-[width] duration-500 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

interface CampoProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  rotulo: string;
  erro?: string;
  dica?: string;
  marcador?: "obrigatorio" | "recomendado" | "opcional";
}

const TEXTO_MARCADOR = {
  obrigatorio: "obrigatório",
  recomendado: "recomendado",
  opcional: "opcional",
};

export const Campo = forwardRef<HTMLInputElement, CampoProps>(function Campo(
  { id, rotulo, erro, dica, marcador, className = "", ...resto },
  ref,
) {
  const descricao = [dica && `${id}-dica`, erro && `${id}-erro`].filter(Boolean).join(" ") || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 flex items-baseline gap-2 text-sm font-semibold">
        {rotulo}
        {marcador && (
          <span
            className={`text-xs font-normal ${marcador === "obrigatorio" ? "text-cinza-texto" : "text-neutral-500"}`}
          >
            ({TEXTO_MARCADOR[marcador]})
          </span>
        )}
      </label>
      <input
        ref={ref}
        id={id}
        aria-invalid={erro ? true : undefined}
        aria-describedby={descricao}
        aria-required={marcador === "obrigatorio" || undefined}
        className={`min-h-12 w-full rounded-xl border bg-branco px-4 text-base outline-none transition-colors placeholder:text-neutral-400 focus:border-preto focus:ring-2 focus:ring-amarelo/60 ${
          erro ? "border-red-600" : "border-cinza-borda"
        }`}
        {...resto}
      />
      {dica && !erro && (
        <p id={`${id}-dica`} className="mt-1 text-xs text-cinza-texto">
          {dica}
        </p>
      )}
      {erro && (
        <p id={`${id}-erro`} className="mt-1 text-sm font-medium text-red-700" role="alert">
          {erro}
        </p>
      )}
    </div>
  );
});

export function CaixaSelecao({
  id,
  marcado,
  aoMudar,
  children,
  erro,
  desabilitado,
}: {
  id: string;
  marcado: boolean;
  aoMudar: (v: boolean) => void;
  children: ReactNode;
  erro?: string;
  desabilitado?: boolean;
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors ${
          marcado ? "border-preto bg-amarelo/10" : "border-cinza-borda bg-branco"
        } ${erro ? "border-red-600" : ""} ${desabilitado ? "opacity-60" : ""}`}
      >
        <input
          id={id}
          type="checkbox"
          checked={marcado}
          disabled={desabilitado}
          onChange={(e) => aoMudar(e.target.checked)}
          aria-invalid={erro ? true : undefined}
          aria-describedby={erro ? `${id}-erro` : undefined}
          className="mt-0.5 size-5 shrink-0 cursor-pointer accent-preto"
        />
        <span className="text-sm leading-relaxed">{children}</span>
      </label>
      {erro && (
        <p id={`${id}-erro`} className="mt-1 text-sm font-medium text-red-700" role="alert">
          {erro}
        </p>
      )}
    </div>
  );
}

const ESTILO_AVISO = {
  info: { classe: "border-sky-200 bg-sky-50 text-sky-950", Icone: Info },
  alerta: { classe: "border-amber-300 bg-amber-50 text-amber-950", Icone: AlertTriangle },
  erro: { classe: "border-red-200 bg-red-50 text-red-900", Icone: AlertTriangle },
  sucesso: { classe: "border-emerald-200 bg-emerald-50 text-emerald-950", Icone: CheckCircle2 },
};

export function Aviso({
  tipo = "info",
  titulo,
  children,
  className = "",
}: {
  tipo?: keyof typeof ESTILO_AVISO;
  titulo?: string;
  children?: ReactNode;
  className?: string;
}) {
  const { classe, Icone } = ESTILO_AVISO[tipo];
  return (
    <div
      role={tipo === "erro" ? "alert" : "status"}
      className={`flex gap-3 rounded-2xl border p-4 text-sm leading-relaxed ${classe} ${className}`}
    >
      <Icone className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div>
        {titulo && <p className="font-semibold">{titulo}</p>}
        {children}
      </div>
    </div>
  );
}

export function Carregando({ texto = "Carregando…" }: { texto?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-cinza-texto" role="status">
      <Loader2 className="size-6 animate-spin" aria-hidden />
      <span>{texto}</span>
    </div>
  );
}

export function Marca({ claro }: { claro?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span
        className="grid size-9 place-items-center rounded-xl bg-amarelo font-titulo text-sm font-extrabold text-preto"
        aria-hidden
      >
        DM
      </span>
      <span className={`font-titulo text-sm font-bold leading-tight ${claro ? "text-branco" : "text-preto"}`}>
        Divulgação
        <br />
        em Mãos
      </span>
    </div>
  );
}
