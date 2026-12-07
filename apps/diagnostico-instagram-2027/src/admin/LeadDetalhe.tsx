import { useEffect, useRef, useState } from "react";
import { Trash2, X } from "lucide-react";
import { chamarApi, mensagemDeErro } from "../lib/servidor";
import { Aviso, Botao } from "../components/ui";
import {
  PERGUNTAS,
  PERGUNTAS_TRAFEGO,
  ROTULO_FATURAMENTO,
  ROTULO_INTERESSE,
  ROTULO_INVESTIMENTO,
  ROTULO_PREFERENCIA,
  calcularResultado,
  calcularTrafego,
  perfilCompleto,
  perguntaPorId,
  trafegoCompleto,
  type Pergunta,
  type PerguntaId,
  type TrafegoId,
  type Valor,
} from "../lib/diagnostico";
import {
  ABORDAGEM_ROTULO,
  CATEGORIA_ROTULO,
  CATEGORIA_TRAFEGO_ROTULO,
  dataHora,
  formatarWhatsapp,
  linkInstagram,
  linkWhatsapp,
  rotuloStatus,
  type Lead,
  type Status,
} from "./tipos";
import { podeAdministrar, podeAtender } from "./permissoes";
import { Acompanhamento, type Pessoa } from "./Acompanhamento";
import type { Admin } from "./AdminApp";

interface Evento {
  id: number;
  evento: string;
  de: string | null;
  para: string | null;
  alterado_em: string;
  alterado_por: string | null;
}


function descreverEvento(e: Evento): string {
  if (e.evento === "status")
    return `Status: ${e.de ? rotuloStatus(e.de as Status) : "—"} → ${rotuloStatus(e.para as Status)}`;
  if (e.evento === "mensagens_revogadas") return "Autorização de mensagens retirada";
  if (e.evento === "contato_solicitado") return "Pediu para conversar com a equipe";
  return e.evento;
}

function Respostas<Id extends PerguntaId | TrafegoId>({
  perguntas,
  respostas,
}: {
  perguntas: Pergunta<Id>[];
  respostas: Record<Id, Valor>;
}) {
  return (
    <ol className="mt-2 space-y-2">
      {perguntas.map((p) => {
        const v = respostas[p.id];
        const op = p.opcoes.find((o) => o.valor === v);
        return (
          <li key={p.id} className="rounded-xl bg-cinza p-3 text-sm">
            <p className="font-semibold">{p.numero}. {p.titulo}</p>
            <p className="mt-0.5 flex items-start justify-between gap-3">
              <span>{op ? `${op.letra}. ${op.texto}` : "—"}</span>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${v === 2 ? "bg-emerald-100 text-emerald-800" : v === 1 ? "bg-amber-100 text-amber-900" : "bg-red-100 text-red-800"}`}>
                {v} pt
              </span>
            </p>
          </li>
        );
      })}
    </ol>
  );
}

function Linha({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-2 py-1.5 text-sm">
      <dt className="text-cinza-texto">{rotulo}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

export function LeadDetalhe({
  admin,
  pessoas,
  lead,
  aoFechar,
  aoAlterar,
  aoExcluir,
}: {
  admin: Admin;
  pessoas: Pessoa[];
  lead: Lead;
  aoFechar: () => void;
  aoAlterar: (l: Partial<Lead> & { id: string }) => void;
  aoExcluir: (id: string) => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const papel = admin.papel;
  const [historico, setHistorico] = useState<Evento[]>([]);
  const [obs, setObs] = useState(lead.observacoes ?? "");
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState<{ tipo: "erro" | "sucesso"; texto: string } | null>(null);

  useEffect(() => {
    dialogo.current?.showModal();
  }, []);

  useEffect(() => {
    chamarApi<Evento[]>(`/api/admin/leads/${lead.id}/historico`)
      .then(setHistorico)
      .catch(() => setHistorico([]));
  }, [lead.id, lead.status, lead.autoriza_mensagens]);

  const resultado = perfilCompleto(lead.respostas) ? calcularResultado(lead.respostas) : null;
  const trafego = trafegoCompleto(lead.respostas_trafego) ? calcularTrafego(lead.respostas_trafego) : null;

  const salvarObs = async () => {
    setSalvando(true);
    setMensagem(null);
    try {
      await chamarApi(`/api/admin/leads/${lead.id}`, { metodo: "PATCH", corpo: { observacoes: obs.trim() } });
      aoAlterar({ id: lead.id, observacoes: obs.trim() || null });
      setMensagem({ tipo: "sucesso", texto: "Observações salvas." });
    } catch (e) {
      setMensagem({ tipo: "erro", texto: mensagemDeErro(e) });
    } finally {
      setSalvando(false);
    }
  };

  const revogar = async () => {
    if (!window.confirm(`Registrar que ${lead.nome} não quer mais receber mensagens comerciais?`)) return;
    try {
      await chamarApi(`/api/admin/leads/${lead.id}`, { metodo: "PATCH", corpo: { revogarMensagens: true } });
    } catch (e) {
      return setMensagem({ tipo: "erro", texto: mensagemDeErro(e) });
    }
    aoAlterar({
      id: lead.id,
      autoriza_mensagens: false,
      canal_whatsapp: false,
      canal_email: false,
      mensagens_revogadas_em: new Date().toISOString(),
    });
    setMensagem({ tipo: "sucesso", texto: "Autorização retirada e registrada." });
  };

  const excluir = async () => {
    if (!window.confirm(`Excluir definitivamente os dados de ${lead.nome}? Esta ação não pode ser desfeita.`)) return;
    try {
      await chamarApi(`/api/admin/leads/${lead.id}`, { metodo: "DELETE" });
    } catch (e) {
      return setMensagem({ tipo: "erro", texto: mensagemDeErro(e) });
    }
    aoExcluir(lead.id);
  };

  return (
    <dialog
      ref={dialogo}
      onClose={aoFechar}
      aria-labelledby="detalhe-titulo"
      className="m-0 ml-auto h-dvh max-h-dvh w-full max-w-2xl overflow-y-auto bg-cinza p-0 backdrop:bg-black/50"
    >
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-preto px-5 py-4 text-branco">
        <div className="min-w-0">
          <h2 id="detalhe-titulo" className="truncate text-lg font-bold">{lead.nome}</h2>
          <p className="text-xs text-neutral-400">Cadastro em {dataHora(lead.criado_em)}</p>
        </div>
        <button type="button" onClick={() => dialogo.current?.close()} className="rounded-xl p-2 hover:bg-white/10" aria-label="Fechar">
          <X className="size-5" />
        </button>
      </div>

      <div className="space-y-4 p-4 sm:p-5">
        {mensagem && <Aviso tipo={mensagem.tipo}>{mensagem.texto}</Aviso>}

        <Acompanhamento key={lead.id} lead={lead} admin={admin} pessoas={pessoas} aoAlterar={aoAlterar} />

        <section className="rounded-2xl bg-branco p-4">
          <h3 className="mb-2 font-bold">Contato</h3>
          <dl>
            <Linha rotulo="WhatsApp">
              <a href={linkWhatsapp(lead.whatsapp)} target="_blank" rel="noopener noreferrer" className="font-medium underline underline-offset-2">
                {formatarWhatsapp(lead.whatsapp)}
              </a>
            </Linha>
            <Linha rotulo="Instagram">
              {lead.instagram ? (
                <a href={linkInstagram(lead.instagram)} target="_blank" rel="noopener noreferrer" className="font-medium underline underline-offset-2">
                  @{lead.instagram}
                </a>
              ) : (
                "não informado"
              )}
            </Linha>
            <Linha rotulo="E-mail">{lead.email ?? "não informado"}</Linha>
            <Linha rotulo="Negócio">{lead.negocio ?? "—"}</Linha>
            <Linha rotulo="Nicho">{lead.segmento ?? "—"}</Linha>
            <Linha rotulo="Status">{rotuloStatus(lead.status)}</Linha>
            {lead.status === "recusado" && lead.recusado_em && <Linha rotulo="Recusou em">{dataHora(lead.recusado_em)}</Linha>}
            <Linha rotulo="Pediu conversa">{lead.contato_solicitado_em ? dataHora(lead.contato_solicitado_em) : "não"}</Linha>
            <Linha rotulo="Clicou na mentoria">{lead.clicou_mentoria_em ? dataHora(lead.clicou_mentoria_em) : "não"}</Linha>
          </dl>
        </section>

        <section className="rounded-2xl bg-branco p-4">
          <h3 className="mb-2 font-bold">Diagnóstico</h3>
          {resultado && lead.percentual !== null ? (
            <>
              <div className="flex flex-wrap items-baseline gap-x-3">
                <span className="font-titulo text-3xl font-extrabold">{lead.percentual}%</span>
                <span className="text-sm text-cinza-texto">
                  {lead.pontos}/14 pontos · {CATEGORIA_ROTULO[lead.categoria ?? ""]}
                  {lead.vezes_refeito > 0 && ` · refeito ${lead.vezes_refeito}x`}
                </span>
              </div>
              <p className="mt-1 text-sm text-cinza-texto">Concluído em {dataHora(lead.concluido_em)}</p>
              {lead.abordagem && (
                <p className="mt-3 rounded-xl bg-amarelo/25 px-3 py-2 text-sm">
                  <strong>Frente prioritária:</strong> {ABORDAGEM_ROTULO[lead.abordagem]}
                </p>
              )}

              <h4 className="mt-4 text-sm font-bold">Respostas · organização do perfil</h4>
              <Respostas perguntas={PERGUNTAS} respostas={lead.respostas!} />

              <h4 className="mt-4 text-sm font-bold">Recomendações apresentadas · perfil</h4>
              <p className="mt-1 text-sm font-medium">{resultado.categoria.titulo}</p>
              <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm">
                {(lead.prioridades?.length ? lead.prioridades : []).map((id) => {
                  const pr = resultado.prioridades.find((x) => x.pergunta.id === id);
                  return (
                    <li key={id}>
                      <strong>{perguntaPorId(id)?.titulo}:</strong> {pr?.recomendacao}
                    </li>
                  );
                })}
                {resultado.todasPositivas && <li>Recomendações de otimização e revisão contínua (todas as respostas positivas).</li>}
              </ol>
              <p className="mt-3 text-xs text-cinza-texto">Checklist: {resultado.checklist.join(" · ")}</p>

              <h4 className="mt-6 border-t border-cinza-borda pt-4 font-bold">Tráfego pago</h4>
              {trafego && lead.percentual_trafego !== null ? (
                <>
                  <div className="mt-1 flex flex-wrap items-baseline gap-x-3">
                    <span className="font-titulo text-3xl font-extrabold">{lead.percentual_trafego}%</span>
                    <span className="text-sm text-cinza-texto">
                      {lead.pontos_trafego}/8 pontos · {CATEGORIA_TRAFEGO_ROTULO[lead.categoria_trafego ?? ""]}
                    </span>
                  </div>
                  <p className="mt-2 text-sm">
                    <strong>Quer aprender tráfego pago?</strong>{" "}
                    {lead.interesse_trafego ? ROTULO_INTERESSE[lead.interesse_trafego] : "—"}
                  </p>
                  <Respostas perguntas={PERGUNTAS_TRAFEGO} respostas={lead.respostas_trafego!} />
                  {(lead.prioridades_trafego?.length ?? 0) > 0 && (
                    <>
                      <h4 className="mt-4 text-sm font-bold">Recomendações apresentadas · tráfego</h4>
                      <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm">
                        {lead.prioridades_trafego!.map((id) => (
                          <li key={id}>
                            <strong>{perguntaPorId(id)?.titulo}:</strong>{" "}
                            {trafego.prioridades.find((x) => x.pergunta.id === id)?.recomendacao}
                          </li>
                        ))}
                      </ol>
                    </>
                  )}
                </>
              ) : (
                <p className="mt-1 text-sm text-cinza-texto">
                  Diagnóstico feito antes das perguntas de tráfego pago existirem.
                </p>
              )}

              <h4 className="mt-6 border-t border-cinza-borda pt-4 font-bold">
                Momento do negócio
                {lead.potencial_alto && (
                  <span className="ml-2 rounded bg-preto px-1.5 py-0.5 text-xs font-bold text-amarelo">potencial alto</span>
                )}
              </h4>
              {lead.faturamento ? (
                <dl className="mt-2 grid gap-1 text-sm sm:grid-cols-[12rem_1fr]">
                  <dt className="text-cinza-texto">Faturamento mensal</dt>
                  <dd>{ROTULO_FATURAMENTO[lead.faturamento]}</dd>
                  <dt className="text-cinza-texto">Investe em divulgação</dt>
                  <dd>{lead.investimento ? ROTULO_INVESTIMENTO[lead.investimento] : "—"}</dd>
                  <dt className="text-cinza-texto">Prefere</dt>
                  <dd>{lead.preferencia ? ROTULO_PREFERENCIA[lead.preferencia] : "—"}</dd>
                </dl>
              ) : (
                <p className="mt-1 text-sm text-cinza-texto">Diagnóstico feito antes destas perguntas existirem.</p>
              )}
            </>
          ) : (
            <p className="text-sm text-cinza-texto">Fez o cadastro, mas ainda não concluiu as perguntas.</p>
          )}
        </section>

        <section className="rounded-2xl bg-branco p-4">
          <h3 className="mb-2 font-bold">Privacidade e autorização</h3>
          <dl>
            <Linha rotulo="Ciência do aviso">
              {lead.cadastrado_por
                ? `Cadastro manual por ${lead.cadastrado_por} (a pessoa não passou pelo site)`
                : `${dataHora(lead.aviso_privacidade_em)} · versão ${lead.versao_aviso}`}
            </Linha>
            <Linha rotulo="Mensagens">
              {lead.autoriza_mensagens
                ? `Autorizou em ${dataHora(lead.autoriza_mensagens_em)} — ${[lead.canal_whatsapp && "WhatsApp", lead.canal_email && "e-mail"].filter(Boolean).join(" e ")}`
                : lead.mensagens_revogadas_em
                  ? `Retirada em ${dataHora(lead.mensagens_revogadas_em)}`
                  : "Não autorizou"}
            </Linha>
          </dl>
          {lead.autoriza_mensagens && podeAtender(papel) && (
            <Botao variante="contorno" className="mt-2" onClick={revogar}>
              Registrar pedido para parar mensagens
            </Botao>
          )}
        </section>

        <section className="rounded-2xl bg-branco p-4">
          <h3 className="mb-2 font-bold">Origem da campanha</h3>
          <dl>
            <Linha rotulo="utm_source">{lead.utm_source ?? "—"}</Linha>
            <Linha rotulo="utm_medium">{lead.utm_medium ?? "—"}</Linha>
            <Linha rotulo="utm_campaign">{lead.utm_campaign ?? "—"}</Linha>
            <Linha rotulo="utm_content">{lead.utm_content ?? "—"}</Linha>
            <Linha rotulo="utm_term">{lead.utm_term ?? "—"}</Linha>
            <Linha rotulo="Site de origem">{lead.referrer ?? "—"}</Linha>
          </dl>
        </section>

        <section className="rounded-2xl bg-branco p-4">
          <label htmlFor="obs" className="mb-2 block font-bold">Observações internas</label>
          <textarea
            id="obs"
            rows={4}
            maxLength={5000}
            value={obs}
            onChange={(e) => setObs(e.target.value)}
            readOnly={!podeAtender(papel)}
            className="w-full rounded-xl border border-cinza-borda p-3 text-sm focus:border-preto focus:outline-none focus:ring-2 focus:ring-amarelo/60"
            placeholder="Ex.: conversamos em 10/01, quer começar pela bio."
          />
          {podeAtender(papel) && (
            <Botao className="mt-2" onClick={salvarObs} carregando={salvando}>Salvar observações</Botao>
          )}
        </section>

        <section className="rounded-2xl bg-branco p-4">
          <h3 className="mb-2 font-bold">Histórico</h3>
          {historico.length ? (
            <ul className="space-y-1.5 text-sm">
              {historico.map((h) => (
                <li key={h.id} className="flex justify-between gap-3">
                  <span>
                    {descreverEvento(h)}
                    {h.alterado_por && <span className="text-cinza-texto"> · {h.alterado_por}</span>}
                  </span>
                  <span className="shrink-0 text-xs text-cinza-texto">{dataHora(h.alterado_em)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-cinza-texto">Sem alterações registradas.</p>
          )}
        </section>

        {podeAdministrar(papel) && <div className="pb-6">
          <Botao variante="perigo" onClick={excluir} icone={<Trash2 className="size-4" aria-hidden />}>
            Excluir dados deste lead
          </Botao>
          <p className="mt-1.5 text-xs text-cinza-texto">Use para atender pedidos de exclusão (LGPD).</p>
        </div>}
      </div>
    </dialog>
  );
}
