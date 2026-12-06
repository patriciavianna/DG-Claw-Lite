// Aba Métricas: visitas e cliques do diagnóstico e da página de vendas da mentoria.
import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { chamarApi, mensagemDeErro } from "../lib/servidor";
import { Aviso, Botao, Carregando } from "../components/ui";
import {
  PERGUNTA_FATURAMENTO,
  PERGUNTA_INVESTIMENTO,
  PERGUNTA_PREFERENCIA,
  ROTULO_FATURAMENTO,
  ROTULO_INVESTIMENTO,
  ROTULO_PREFERENCIA,
} from "../lib/diagnostico";

interface Funil {
  visitas: number;
  cadastros: number;
  diagnosticos: number;
  cliques_mentoria: number;
  leads_clicaram: number;
  pedidos_conversa: number;
  matriculas: number;
  vendas_visitas: number;
  vendas_compra: number;
  vendas_whatsapp: number;
  vendas_diagnostico: number;
  por_origem: {
    origem: string;
    conteudo: string;
    visitas: number;
    cliques: number;
    vendas_visitas: number;
    vendas_compra: number;
    vendas_whatsapp: number;
  }[];
  por_dia: { dia: string; visitas: number; cliques: number; vendas_visitas: number; vendas_compra: number }[];
  momento?: {
    responderam: number;
    potencial_alto: number;
    faturamento: Record<string, number>;
    investimento: Record<string, number>;
    preferencia: Record<string, number>;
  };
}

const PERIODOS = [7, 30, 90] as const;

const taxa = (parte: number, todo: number) => (todo > 0 ? `${Math.round((parte / todo) * 100)}%` : "—");

function Etapa({ rotulo, valor, base, ajuda }: { rotulo: string; valor: number; base?: number; ajuda?: string }) {
  return (
    <div className="rounded-2xl bg-branco p-4 sm:p-5">
      <p className="text-xs font-semibold uppercase tracking-wider text-cinza-texto">{rotulo}</p>
      <p className="mt-1 font-titulo text-3xl font-extrabold">{valor}</p>
      {base !== undefined && (
        <p className="mt-1 text-xs text-cinza-texto">
          <strong className="text-preto">{taxa(valor, base)}</strong> {ajuda}
        </p>
      )}
    </div>
  );
}

function Barras({ dias }: { dias: Funil["por_dia"] }) {
  if (!dias.length) return <p className="text-sm text-cinza-texto">Nenhum evento no período.</p>;
  const max = Math.max(1, ...dias.map((d) => Math.max(d.visitas, d.vendas_visitas)));
  return (
    <ul className="space-y-2">
      {dias.map((d) => (
        <li key={d.dia} className="grid grid-cols-[4.5rem_1fr] items-center gap-3 text-xs">
          <span className="text-cinza-texto">{d.dia.slice(8, 10)}/{d.dia.slice(5, 7)}</span>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="h-2.5 rounded-full bg-preto" style={{ width: `${(d.visitas / max) * 65}%`, minWidth: d.visitas ? 4 : 0 }} />
              <span>{d.visitas} no diagnóstico · {d.cliques} clique(s) na mentoria</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 rounded-full bg-amarelo" style={{ width: `${(d.vendas_visitas / max) * 65}%`, minWidth: d.vendas_visitas ? 4 : 0 }} />
              <span>{d.vendas_visitas} na página de vendas · {d.vendas_compra} em “Reservar vaga”</span>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Distribuicao({ titulo, codigos, rotulos, contagem }: {
  titulo: string;
  codigos: readonly string[];
  rotulos: Record<string, string>;
  contagem: Record<string, number>;
}) {
  const total = codigos.reduce((t, c) => t + (contagem[c] ?? 0), 0);
  return (
    <div className="rounded-2xl bg-branco p-4 sm:p-5">
      <h3 className="text-sm font-bold">{titulo}</h3>
      <ul className="mt-3 space-y-2.5">
        {codigos.map((c) => {
          const n = contagem[c] ?? 0;
          const pct = total ? Math.round((n / total) * 100) : 0;
          return (
            <li key={c} className="text-sm">
              <div className="flex justify-between gap-2">
                <span className={c === "nao_informado" ? "text-cinza-texto" : ""}>{rotulos[c]}</span>
                <span className="font-semibold tabular-nums">{n} <span className="font-normal text-cinza-texto">· {pct}%</span></span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-cinza">
                <div className="h-2 rounded-full bg-preto" style={{ width: `${pct}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function Metricas() {
  const [dias, setDias] = useState<(typeof PERIODOS)[number]>(30);
  const [dados, setDados] = useState<Funil | null>(null);
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro("");
    try {
      setDados(await chamarApi<Funil>(`/api/admin/metricas?dias=${dias}`));
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setCarregando(false);
    }
  }, [dias]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Métricas</h1>
          <p className="text-sm text-cinza-texto">
            Visitas contam uma vez por aba do navegador. Nada aqui identifica o visitante.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="flex rounded-xl bg-branco p-1" role="group" aria-label="Período">
            {PERIODOS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setDias(p)}
                aria-pressed={dias === p}
                className={`min-h-9 rounded-lg px-3 text-sm font-semibold ${dias === p ? "bg-preto text-branco" : "text-cinza-texto hover:text-preto"}`}
              >
                {p} dias
              </button>
            ))}
          </div>
          <Botao variante="fantasma" onClick={carregar} carregando={carregando} icone={<RefreshCw className="size-4" aria-hidden />}>
            Atualizar
          </Botao>
        </div>
      </div>

      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {!dados && !erro && <Carregando />}

      {dados && (
        <>
          <section aria-labelledby="t-vendas" className="space-y-3">
            <h2 id="t-vendas" className="text-lg font-extrabold">Página de vendas da mentoria</h2>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Etapa rotulo="Visitas" valor={dados.vendas_visitas} />
              <Etapa rotulo="Cliques em “Reservar vaga”" valor={dados.vendas_compra} base={dados.vendas_visitas} ajuda="das visitas" />
              <Etapa rotulo="Cliques no WhatsApp" valor={dados.vendas_whatsapp} base={dados.vendas_visitas} ajuda="das visitas" />
              <Etapa rotulo="Foram ao diagnóstico" valor={dados.vendas_diagnostico} base={dados.vendas_visitas} ajuda="das visitas" />
            </div>
            <p className="text-xs text-cinza-texto">
              O clique em “Reservar vaga” abre a Kiwify; as compras em si aparecem no painel da Kiwify.
            </p>
          </section>

          <section aria-labelledby="t-diag" className="space-y-3">
            <h2 id="t-diag" className="text-lg font-extrabold">Diagnóstico</h2>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
              <Etapa rotulo="Visitas" valor={dados.visitas} />
              <Etapa rotulo="Cadastros" valor={dados.cadastros} base={dados.visitas} ajuda="das visitas" />
              <Etapa rotulo="Diagnósticos concluídos" valor={dados.diagnosticos} base={dados.cadastros} ajuda="dos cadastros" />
              <Etapa rotulo="Cliques em “Conhecer a mentoria”" valor={dados.cliques_mentoria} base={dados.diagnosticos} ajuda="por diagnóstico" />
              <Etapa rotulo="Pedidos de conversa" valor={dados.pedidos_conversa} base={dados.diagnosticos} ajuda="dos diagnósticos" />
              <Etapa rotulo="Matrículas" valor={dados.matriculas} base={dados.diagnosticos} ajuda="dos diagnósticos" />
            </div>
            <p className="text-xs text-cinza-texto">
              {dados.leads_clicaram} lead(s) identificados clicaram em “Conhecer a mentoria” (veja o selo na aba Leads).
            </p>
          </section>

          {dados.momento && (
            <section aria-labelledby="t-momento" className="space-y-3">
              <h2 id="t-momento" className="text-lg font-extrabold">O público pode investir?</h2>
              <p className="text-sm text-cinza-texto">
                Respostas da Parte 3 do diagnóstico ({dados.momento.responderam} pessoa(s) no período, cada WhatsApp uma vez).{" "}
                <strong className="text-preto">{dados.momento.potencial_alto} com potencial alto</strong>: faturam R$ 15 mil ou
                mais por mês e querem acompanhamento individual ou que alguém faça por elas.
              </p>
              {dados.momento.responderam > 0 ? (
                <div className="grid gap-3 lg:grid-cols-3">
                  <Distribuicao titulo="Faturamento mensal" codigos={PERGUNTA_FATURAMENTO.codigos} rotulos={ROTULO_FATURAMENTO} contagem={dados.momento.faturamento} />
                  <Distribuicao titulo="Investe hoje em divulgação, por mês" codigos={PERGUNTA_INVESTIMENTO.codigos} rotulos={ROTULO_INVESTIMENTO} contagem={dados.momento.investimento} />
                  <Distribuicao titulo="Como prefere resolver" codigos={PERGUNTA_PREFERENCIA.codigos} rotulos={ROTULO_PREFERENCIA} contagem={dados.momento.preferencia} />
                </div>
              ) : (
                <p className="text-sm text-cinza-texto">Ainda ninguém respondeu a Parte 3 neste período.</p>
              )}
            </section>
          )}

          <section aria-labelledby="t-origem" className="space-y-3">
            <h2 id="t-origem" className="text-lg font-extrabold">Por origem</h2>
            {dados.por_origem.length ? (
              <div className="overflow-x-auto rounded-2xl bg-branco">
                <table className="w-full min-w-[40rem] text-left text-sm">
                  <thead className="text-xs uppercase tracking-wider text-cinza-texto">
                    <tr>
                      <th className="p-3">Origem</th>
                      <th className="p-3">Conteúdo</th>
                      <th className="p-3 text-right">Visitas diagnóstico</th>
                      <th className="p-3 text-right">Cliques mentoria</th>
                      <th className="p-3 text-right">Visitas vendas</th>
                      <th className="p-3 text-right">Reservar vaga</th>
                      <th className="p-3 text-right">WhatsApp</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dados.por_origem.map((o) => (
                      <tr key={`${o.origem}|${o.conteudo}`} className="border-t border-neutral-100">
                        <td className="p-3 font-semibold">{o.origem}</td>
                        <td className="p-3">{o.conteudo}</td>
                        <td className="p-3 text-right">{o.visitas}</td>
                        <td className="p-3 text-right">{o.cliques}</td>
                        <td className="p-3 text-right">{o.vendas_visitas}</td>
                        <td className="p-3 text-right">{o.vendas_compra}</td>
                        <td className="p-3 text-right">{o.vendas_whatsapp}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-cinza-texto">Nenhum evento no período.</p>
            )}
            <p className="text-xs text-cinza-texto">
              “diagnostico” na origem = pessoas que chegaram à página de vendas pelo botão do resultado.
            </p>
          </section>

          <section aria-labelledby="t-dia" className="space-y-3 rounded-2xl bg-branco p-4 sm:p-5">
            <h2 id="t-dia" className="text-lg font-extrabold">Dia a dia</h2>
            <Barras dias={dados.por_dia} />
          </section>
        </>
      )}
    </div>
  );
}
