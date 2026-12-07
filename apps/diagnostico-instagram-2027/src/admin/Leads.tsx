import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, Eye, MessageSquare, RefreshCw, Search, UserPlus } from "lucide-react";
import { chamarApi, mensagemDeErro } from "../lib/servidor";
import { Aviso, Botao, Carregando } from "../components/ui";
import { baixarArquivo, gerarCsv } from "../lib/csv";
import {
  PERGUNTAS, PERGUNTAS_TRAFEGO, ROTULO_FATURAMENTO, ROTULO_INTERESSE, ROTULO_INVESTIMENTO, ROTULO_PREFERENCIA, perguntaPorId,
} from "../lib/diagnostico";
import {
  ABORDAGEM_CURTA,
  ABORDAGEM_ROTULO,
  CATEGORIA_ROTULO,
  CATEGORIA_TRAFEGO_ROTULO,
  STATUS,
  dataHora,
  formatarWhatsapp,
  linkInstagram,
  linkWhatsapp,
  rotuloStatus,
  type Lead,
  type Status,
} from "./tipos";
import { LeadDetalhe } from "./LeadDetalhe";
import { NovoLead } from "./NovoLead";
import { podeAtender } from "./permissoes";
import type { Admin } from "./AdminApp";
import type { Pessoa } from "./Acompanhamento";
import { dataCurta, hojeISO, linkWhatsappComTexto, mensagemPronta } from "./whatsapp";

interface Filtros {
  busca: string;
  status: "" | Status;
  origem: string;
  pontuacaoMin: string;
  pontuacaoMax: string;
  de: string;
  ate: string;
  diagnostico: "" | "concluido" | "pendente";
  frente: string;
  interesse: "" | "sim" | "depois" | "nao";
  momento: "" | "alto" | "individual" | "fazer_por_mim" | "sozinho";
  soQualificados: boolean;
  soAutorizados: boolean;
  agruparRecadastros: boolean;
  retorno: "" | "hoje" | "sem";
  responsavel: string; // "", "eu", "ninguem" ou e-mail
}

const FILTROS_INICIAIS: Filtros = {
  busca: "",
  status: "",
  origem: "",
  pontuacaoMin: "",
  pontuacaoMax: "",
  de: "",
  ate: "",
  diagnostico: "",
  frente: "",
  interesse: "",
  momento: "",
  soQualificados: false,
  soAutorizados: false,
  agruparRecadastros: true,
  retorno: "",
  responsavel: "",
};

const normalizar = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const carregarTodos = () => chamarApi<Lead[]>("/api/admin/leads");

function Indicador({ rotulo, valor, destaque }: { rotulo: string; valor: number | string; destaque?: boolean }) {
  return (
    <div className={`rounded-2xl p-4 sm:p-5 ${destaque ? "bg-preto text-branco" : "bg-branco"}`}>
      <p className={`text-xs font-semibold uppercase tracking-wider ${destaque ? "text-amarelo" : "text-cinza-texto"}`}>
        {rotulo}
      </p>
      <p className="mt-1 font-titulo text-3xl font-extrabold">{valor}</p>
    </div>
  );
}

function SeletorStatus({ lead, aoMudar, somenteLeitura }: { lead: Lead; aoMudar: (s: Status) => void; somenteLeitura?: boolean }) {
  const cor = STATUS.find((s) => s.id === lead.status)?.cor ?? "";
  if (somenteLeitura)
    return <span className={`inline-block rounded-lg px-2 py-1.5 text-xs font-semibold ${cor}`}>{rotuloStatus(lead.status)}</span>;
  return (
    <select
      value={lead.status}
      onChange={(e) => aoMudar(e.target.value as Status)}
      aria-label={`Status de ${lead.nome}`}
      className={`min-h-9 rounded-lg border-0 px-2 text-xs font-semibold ${cor}`}
    >
      {STATUS.map((s) => (
        <option key={s.id} value={s.id}>
          {s.rotulo}
        </option>
      ))}
    </select>
  );
}

/** Quadro de origem: de onde vieram cadastros, diagnósticos, qualificados e matrículas. */
function QuadroOrigem({ leads }: { leads: Lead[] }) {
  const linhas = useMemo(() => {
    const mapa = new Map<string, { origem: string; detalhe: string; cad: number; diag: number; qual: number; mat: number }>();
    for (const l of leads) {
      const detalhe = l.utm_content || l.utm_campaign || "—";
      const chave = `${l.origem}|${detalhe}`;
      const g = mapa.get(chave) ?? { origem: l.origem, detalhe, cad: 0, diag: 0, qual: 0, mat: 0 };
      g.cad++;
      if (l.diagnostico_concluido) g.diag++;
      if (l.qualificado) g.qual++;
      if (l.status === "matriculado") g.mat++;
      mapa.set(chave, g);
    }
    return [...mapa.values()].sort((a, b) => b.cad - a.cad);
  }, [leads]);

  return (
    <details className="rounded-2xl bg-branco p-4">
      <summary className="cursor-pointer font-bold">Resultados por origem (Reels, campanhas, site)</summary>
      <p className="mt-1 text-xs text-cinza-texto">
        Conta os registros dos filtros atuais. “Conteúdo” vem do utm_content do link (ex.: patricia_vianna).
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[32rem] text-left text-sm">
          <thead className="text-xs uppercase tracking-wider text-cinza-texto">
            <tr>
              <th className="py-2 pr-3">Origem</th>
              <th className="py-2 pr-3">Conteúdo / campanha</th>
              <th className="py-2 pr-3 text-right">Cadastros</th>
              <th className="py-2 pr-3 text-right">Diagnósticos</th>
              <th className="py-2 pr-3 text-right">Qualificados</th>
              <th className="py-2 text-right">Matrículas</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-cinza-borda">
            {linhas.map((g) => (
              <tr key={`${g.origem}|${g.detalhe}`}>
                <td className="py-2 pr-3 font-medium">{g.origem}</td>
                <td className="py-2 pr-3">{g.detalhe}</td>
                <td className="py-2 pr-3 text-right">{g.cad}</td>
                <td className="py-2 pr-3 text-right">{g.diag}</td>
                <td className="py-2 pr-3 text-right">{g.qual}</td>
                <td className="py-2 text-right">{g.mat}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export function Leads({ admin }: { admin: Admin }) {
  const papel = admin.papel;
  const [pessoas, setPessoas] = useState<Pessoa[]>([]);
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [erro, setErro] = useState("");
  const [filtros, setFiltros] = useState<Filtros>(FILTROS_INICIAIS);
  const [aberto, setAberto] = useState<Lead | null>(null);
  const [novo, setNovo] = useState(false);
  const [atualizando, setAtualizando] = useState(false);

  const recarregar = useCallback(async () => {
    setAtualizando(true);
    setErro("");
    try {
      setLeads(await carregarTodos());
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setAtualizando(false);
    }
  }, []);

  useEffect(() => {
    recarregar();
    chamarApi<Pessoa[]>("/api/admin/pessoas").then(setPessoas).catch(() => setPessoas([]));
  }, [recarregar]);

  const nomeDe = (email: string | null) =>
    email ? (pessoas.find((p) => p.email === email)?.nome || email.split("@")[0]) : "";

  const f = <K extends keyof Filtros>(k: K, v: Filtros[K]) => setFiltros((x) => ({ ...x, [k]: v }));

  const origens = useMemo(
    () => [...new Set((leads ?? []).map((l) => l.origem))].sort(),
    [leads],
  );

  const filtrados = useMemo(() => {
    if (!leads) return [];
    let lista = leads;

    // Recadastros com o mesmo WhatsApp: mostra só o mais recente
    const recadastros = new Map<string, number>();
    for (const l of lista) recadastros.set(l.whatsapp, (recadastros.get(l.whatsapp) ?? 0) + 1);
    if (filtros.agruparRecadastros) {
      const vistos = new Set<string>();
      lista = lista.filter((l) => (vistos.has(l.whatsapp) ? false : (vistos.add(l.whatsapp), true)));
    }

    const busca = normalizar(filtros.busca.trim().replace(/^@/, ""));
    const buscaDigitos = filtros.busca.replace(/\D/g, "");
    const min = filtros.pontuacaoMin === "" ? null : Number(filtros.pontuacaoMin);
    const max = filtros.pontuacaoMax === "" ? null : Number(filtros.pontuacaoMax);
    const hoje = hojeISO();
    const de = filtros.de ? new Date(`${filtros.de}T00:00:00`) : null;
    const ate = filtros.ate ? new Date(`${filtros.ate}T23:59:59.999`) : null;

    return lista
      .filter((l) => {
        if (busca) {
          const alvo = normalizar(`${l.nome} ${l.instagram ?? ""} ${l.negocio ?? ""} ${l.email ?? ""}`);
          const porTelefone = buscaDigitos.length >= 4 && l.whatsapp.includes(buscaDigitos);
          if (!alvo.includes(busca) && !porTelefone) return false;
        }
        if (filtros.status && l.status !== filtros.status) return false;
        if (filtros.origem && l.origem !== filtros.origem) return false;
        if (filtros.diagnostico === "concluido" && !l.diagnostico_concluido) return false;
        if (filtros.diagnostico === "pendente" && l.diagnostico_concluido) return false;
        if ((min !== null || max !== null) && l.percentual === null) return false;
        if (min !== null && (l.percentual ?? 0) < min) return false;
        if (max !== null && (l.percentual ?? 0) > max) return false;
        const criado = new Date(l.criado_em);
        if (de && criado < de) return false;
        if (ate && criado > ate) return false;
        if (filtros.frente && l.abordagem !== filtros.frente) return false;
        if (filtros.interesse && l.interesse_trafego !== filtros.interesse) return false;
        if (filtros.momento === "alto" && !l.potencial_alto) return false;
        if (filtros.momento && filtros.momento !== "alto" && l.preferencia !== filtros.momento) return false;
        if (filtros.retorno === "hoje" && !(l.retorno_em && l.retorno_em.slice(0, 10) <= hoje)) return false;
        if (filtros.retorno === "sem" && l.retorno_em) return false;
        if (filtros.responsavel === "eu" && l.responsavel !== admin.email) return false;
        if (filtros.responsavel === "ninguem" && l.responsavel) return false;
        if (filtros.responsavel.includes("@") && l.responsavel !== filtros.responsavel) return false;
        if (filtros.soQualificados && !l.qualificado) return false;
        if (filtros.soAutorizados && !l.autoriza_mensagens) return false;
        return true;
      })
      .map((l) => ({ ...l, recadastros: recadastros.get(l.whatsapp) ?? 1 }));
  }, [leads, filtros, admin.email]);

  const indicadores = useMemo(() => {
    const unicos = (pred: (l: Lead) => boolean) => new Set(filtrados.filter(pred).map((l) => l.whatsapp)).size;
    return {
      cadastros: unicos(() => true),
      concluidos: unicos((l) => l.diagnostico_concluido),
      qualificados: unicos((l) => l.qualificado),
      matriculas: unicos((l) => l.status === "matriculado"),
      pedidos: unicos((l) => !!l.contato_solicitado_em),
      queremTrafego: unicos((l) => l.interesse_trafego === "sim"),
      potencialAlto: unicos((l) => !!l.potencial_alto),
      retornos: filtrados.filter((l) => l.retorno_em && l.retorno_em.slice(0, 10) <= hojeISO() && l.status !== "matriculado" && l.status !== "recusado").length,
    };
  }, [filtrados]);

  const mudarStatus = async (lead: Lead, status: Status) => {
    const anterior = lead.status;
    const recusadoAntes = lead.recusado_em;
    const recusadoEm = status === "recusado" ? (anterior === "recusado" ? recusadoAntes : new Date().toISOString()) : null;
    setLeads((ls) => ls?.map((l) => (l.id === lead.id ? { ...l, status, recusado_em: recusadoEm } : l)) ?? null);
    try {
      await chamarApi(`/api/admin/leads/${lead.id}`, { metodo: "PATCH", corpo: { status } });
    } catch (e) {
      setLeads((ls) => ls?.map((l) => (l.id === lead.id ? { ...l, status: anterior, recusado_em: recusadoAntes } : l)) ?? null);
      setErro(`Não foi possível alterar o status de ${lead.nome}. ${mensagemDeErro(e)}`);
    }
  };

  const exportar = () => {
    const cab = [
      "id", "cadastro", "nome", "whatsapp", "email", "instagram", "negocio", "nicho",
      "status", "diagnostico_concluido_em", "pontos", "percentual", "categoria", "prioridades",
      "pontos_trafego", "percentual_trafego", "categoria_trafego", "prioridades_trafego", "quer_aprender_trafego",
      "frente_prioritaria", "faturamento", "investimento_divulgacao", "preferencia", "potencial_alto",
      ...PERGUNTAS.map((p) => `p${p.numero}_${p.id}`),
      ...PERGUNTAS_TRAFEGO.map((p) => `p${p.numero}_${p.id}`),
      "recusado_em", "cadastrado_por", "qualificado", "pediu_conversa_em", "clicou_mentoria_em", "retorno_em", "responsavel", "autoriza_mensagens", "canal_whatsapp", "canal_email",
      "autorizacao_em", "autorizacao_revogada_em", "versao_aviso", "ciencia_aviso_em",
      "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "referrer", "observacoes",
    ];
    const linhas = filtrados.map((l) => [
      l.id, l.criado_em, l.nome, l.whatsapp, l.email, l.instagram, l.negocio, l.segmento,
      rotuloStatus(l.status), l.concluido_em, l.pontos, l.percentual,
      l.categoria ? CATEGORIA_ROTULO[l.categoria] : "",
      (l.prioridades ?? []).map((id) => perguntaPorId(id)?.titulo ?? id).join(" | "),
      l.pontos_trafego, l.percentual_trafego,
      l.categoria_trafego ? CATEGORIA_TRAFEGO_ROTULO[l.categoria_trafego] : "",
      (l.prioridades_trafego ?? []).map((id) => perguntaPorId(id)?.titulo ?? id).join(" | "),
      l.interesse_trafego ? ROTULO_INTERESSE[l.interesse_trafego] : "",
      l.abordagem ? ABORDAGEM_ROTULO[l.abordagem] : "",
      l.faturamento ? ROTULO_FATURAMENTO[l.faturamento] : "", l.investimento ? ROTULO_INVESTIMENTO[l.investimento] : "",
      l.preferencia ? ROTULO_PREFERENCIA[l.preferencia] : "", l.potencial_alto ? "sim" : "",
      ...PERGUNTAS.map((p) => l.respostas?.[p.id] ?? ""),
      ...PERGUNTAS_TRAFEGO.map((p) => l.respostas_trafego?.[p.id] ?? ""),
      l.recusado_em ?? "", l.cadastrado_por ?? "", l.qualificado ? "sim" : "não", l.contato_solicitado_em, l.clicou_mentoria_em ?? "", l.retorno_em?.slice(0, 10) ?? "", l.responsavel,
      l.autoriza_mensagens ? "sim" : "não", l.canal_whatsapp ? "sim" : "não", l.canal_email ? "sim" : "não",
      l.autoriza_mensagens_em, l.mensagens_revogadas_em, l.versao_aviso, l.aviso_privacidade_em,
      l.utm_source, l.utm_medium, l.utm_campaign, l.utm_content, l.utm_term, l.referrer, l.observacoes,
    ]);
    const data = new Date().toISOString().slice(0, 10);
    baixarArquivo(`leads-diagnostico-instagram-${data}.csv`, gerarCsv(cab, linhas));
  };

  if (!leads && !erro) return <Carregando texto="Carregando leads…" />;

  const campo = "min-h-10 rounded-xl border border-cinza-borda bg-branco px-3 text-sm";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Painel de Leads — Divulgação em Mãos</h1>
          <p className="text-sm text-cinza-texto">
            Indicadores calculados sobre os filtros atuais, contando cada WhatsApp uma vez.
          </p>
        </div>
        <div className="flex gap-2">
          <Botao variante="fantasma" onClick={recarregar} carregando={atualizando} icone={<RefreshCw className="size-4" aria-hidden />}>
            Atualizar
          </Botao>
          {podeAtender(papel) && (
            <Botao onClick={() => setNovo(true)} icone={<UserPlus className="size-4" aria-hidden />}>
              Adicionar lead
            </Botao>
          )}
          <Botao variante="escuro" onClick={exportar} disabled={!filtrados.length} icone={<Download className="size-4" aria-hidden />}>
            Exportar CSV
          </Botao>
        </div>
      </div>

      {erro && <Aviso tipo="erro">{erro}</Aviso>}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Indicador rotulo="Cadastros" valor={indicadores.cadastros} />
        <Indicador rotulo="Diagnósticos concluídos" valor={indicadores.concluidos} />
        <Indicador rotulo="Leads qualificados" valor={indicadores.qualificados} destaque />
        <Indicador rotulo="Pedidos de conversa" valor={indicadores.pedidos} />
        <Indicador rotulo="Querem aprender tráfego" valor={indicadores.queremTrafego} />
        <Indicador rotulo="Potencial alto" valor={indicadores.potencialAlto} />
        <Indicador rotulo="Retornos para hoje" valor={indicadores.retornos} />
        <Indicador rotulo="Matrículas" valor={indicadores.matriculas} />
      </div>

      <section className="rounded-2xl bg-branco p-4" aria-label="Filtros">
        <div className="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="relative sm:col-span-2">
            <span className="sr-only">Pesquisar por nome, Instagram, e-mail ou telefone</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-cinza-texto" aria-hidden />
            <input
              type="search"
              placeholder="Pesquisar nome, @instagram, e-mail ou telefone"
              value={filtros.busca}
              onChange={(e) => f("busca", e.target.value)}
              className={`${campo} w-full pl-9`}
            />
          </label>
          <select aria-label="Status" value={filtros.status} onChange={(e) => f("status", e.target.value as Filtros["status"])} className={campo}>
            <option value="">Todos os status</option>
            {STATUS.map((s) => <option key={s.id} value={s.id}>{s.rotulo}</option>)}
          </select>
          <select aria-label="Origem" value={filtros.origem} onChange={(e) => f("origem", e.target.value)} className={campo}>
            <option value="">Todas as origens</option>
            {origens.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-cinza-texto" htmlFor="f-min">Pontuação</label>
            <input id="f-min" type="number" min={0} max={100} placeholder="mín %" value={filtros.pontuacaoMin}
              onChange={(e) => f("pontuacaoMin", e.target.value)} className={`${campo} w-20`} />
            <span aria-hidden>–</span>
            <input aria-label="Pontuação máxima" type="number" min={0} max={100} placeholder="máx %" value={filtros.pontuacaoMax}
              onChange={(e) => f("pontuacaoMax", e.target.value)} className={`${campo} w-20`} />
          </div>
          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-cinza-texto" htmlFor="f-de">Data</label>
            <input id="f-de" type="date" value={filtros.de} onChange={(e) => f("de", e.target.value)} className={`${campo} min-w-0 flex-1`} />
            <input aria-label="Até a data" type="date" value={filtros.ate} onChange={(e) => f("ate", e.target.value)} className={`${campo} min-w-0 flex-1`} />
          </div>
          <select aria-label="Diagnóstico" value={filtros.diagnostico} onChange={(e) => f("diagnostico", e.target.value as Filtros["diagnostico"])} className={campo}>
            <option value="">Com e sem diagnóstico</option>
            <option value="concluido">Diagnóstico concluído</option>
            <option value="pendente">Só cadastro (não concluiu)</option>
          </select>
          <select aria-label="Frente prioritária" value={filtros.frente} onChange={(e) => f("frente", e.target.value)} className={campo}>
            <option value="">Todas as frentes</option>
            {Object.entries(ABORDAGEM_ROTULO).map(([id, rotulo]) => (
              <option key={id} value={id}>{rotulo}</option>
            ))}
          </select>
          <select aria-label="Interesse em tráfego pago" value={filtros.interesse} onChange={(e) => f("interesse", e.target.value as Filtros["interesse"])} className={campo}>
            <option value="">Interesse em tráfego: todos</option>
            <option value="sim">Quer aprender tráfego</option>
            <option value="depois">Mais para frente</option>
            <option value="nao">Agora não</option>
          </select>
          <select aria-label="Momento do negócio" value={filtros.momento} onChange={(e) => f("momento", e.target.value as Filtros["momento"])} className={campo}>
            <option value="">Momento: todos</option>
            <option value="alto">Potencial alto</option>
            <option value="individual">Quer acompanhamento individual</option>
            <option value="fazer_por_mim">Quer que façam por ele(a)</option>
            <option value="sozinho">Quer aprender e fazer</option>
          </select>
          <select aria-label="Data de retorno" value={filtros.retorno} onChange={(e) => f("retorno", e.target.value as Filtros["retorno"])} className={campo}>
            <option value="">Retorno: todos</option>
            <option value="hoje">Retornos de hoje e atrasados</option>
            <option value="sem">Sem data de retorno</option>
          </select>
          <select aria-label="Responsável" value={filtros.responsavel} onChange={(e) => f("responsavel", e.target.value)} className={campo}>
            <option value="">Responsável: todos</option>
            <option value="eu">Meus leads</option>
            <option value="ninguem">Sem responsável</option>
            {pessoas.filter((p) => p.email !== admin.email).map((p) => (
              <option key={p.email} value={p.email}>{p.nome || p.email}</option>
            ))}
          </select>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" className="size-4 accent-preto" checked={filtros.soQualificados} onChange={(e) => f("soQualificados", e.target.checked)} />
              Só qualificados
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" className="size-4 accent-preto" checked={filtros.soAutorizados} onChange={(e) => f("soAutorizados", e.target.checked)} />
              Autorizam mensagens
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" className="size-4 accent-preto" checked={filtros.agruparRecadastros} onChange={(e) => f("agruparRecadastros", e.target.checked)} />
              Agrupar recadastros
            </label>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between text-sm text-cinza-texto">
          <span>{filtrados.length} de {leads?.length ?? 0} registros</span>
          <button type="button" className="font-medium underline underline-offset-2" onClick={() => setFiltros(FILTROS_INICIAIS)}>
            Limpar filtros
          </button>
        </div>
      </section>

      {filtrados.length > 0 && <QuadroOrigem leads={filtrados} />}

      {filtrados.length === 0 ? (
        <div className="rounded-2xl bg-branco p-10 text-center text-cinza-texto">
          {leads?.length ? "Nenhum lead com esses filtros." : "Ainda não há cadastros. Eles aparecerão aqui assim que o diagnóstico for respondido."}
        </div>
      ) : (
        <>
          {/* Tabela (telas médias e grandes) */}
          <div className="hidden overflow-x-auto rounded-2xl bg-branco md:block">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead className="border-b border-cinza-borda text-xs uppercase tracking-wider text-cinza-texto">
                <tr>
                  <th className="px-4 py-3 font-semibold">Cadastro</th>
                  <th className="px-4 py-3 font-semibold">Empreendedor</th>
                  <th className="px-4 py-3 font-semibold">Contato</th>
                  <th className="px-4 py-3 font-semibold">Diagnóstico</th>
                  <th className="px-4 py-3 font-semibold">Origem</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold"><span className="sr-only">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                {filtrados.map((l) => (
                  <tr key={l.id} className="border-b border-cinza-borda/70 last:border-0 hover:bg-cinza/60">
                    <td className="whitespace-nowrap px-4 py-3 text-cinza-texto">{dataHora(l.criado_em)}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold">{l.nome}</p>
                      <p className="text-xs text-cinza-texto">
                        {[l.negocio, l.segmento].filter(Boolean).join(" · ") || "—"}
                        {l.recadastros > 1 && filtros.agruparRecadastros && (
                          <span className="ml-1 rounded bg-cinza px-1.5 py-0.5 font-semibold">{l.recadastros} cadastros</span>
                        )}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <a href={podeAtender(papel) ? linkWhatsappComTexto(l.whatsapp, mensagemPronta(l, admin.nome)) : linkWhatsapp(l.whatsapp)} target="_blank" rel="noopener noreferrer" className="block font-medium hover:underline">
                        {formatarWhatsapp(l.whatsapp)}
                      </a>
                      {l.instagram && (
                        <a href={linkInstagram(l.instagram)} target="_blank" rel="noopener noreferrer" className="block text-xs text-cinza-texto hover:underline">
                          @{l.instagram}
                        </a>
                      )}
                      {l.cadastrado_por && <span className="block text-xs text-cinza-texto">cadastro manual</span>}
                      {l.autoriza_mensagens && (
                        <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-emerald-700">
                          <MessageSquare className="size-3" aria-hidden /> autoriza mensagens
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {l.diagnostico_concluido ? (
                        <>
                          <p className="font-titulo text-lg font-extrabold">
                            {l.percentual}%
                            {l.percentual_trafego !== null && (
                              <span className="ml-1.5 text-sm font-bold text-cinza-texto" title="Tráfego pago">· tráfego {l.percentual_trafego}%</span>
                            )}
                          </p>
                          <p className="text-xs text-cinza-texto">{CATEGORIA_ROTULO[l.categoria ?? ""]}</p>
                          {l.abordagem && <p className="text-xs font-semibold">Prioridade: {ABORDAGEM_CURTA[l.abordagem]}</p>}
                          {l.interesse_trafego === "sim" && <p className="text-xs text-emerald-700">quer aprender tráfego</p>}
                          {l.potencial_alto && <span className="mr-1 mt-0.5 inline-block rounded bg-preto px-1.5 py-0.5 text-xs font-bold text-amarelo">potencial alto</span>}
                          {l.qualificado && <span className="mt-0.5 inline-block rounded bg-amarelo px-1.5 py-0.5 text-xs font-bold">qualificado</span>}
                        </>
                      ) : (
                        <span className="text-xs text-cinza-texto">Não concluído</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-medium">{l.origem}</p>
                      <p className="text-cinza-texto">{l.utm_campaign ?? ""}</p>
                    </td>
                    <td className="px-4 py-3">
                      <SeletorStatus lead={l} aoMudar={(s) => mudarStatus(l, s)} somenteLeitura={!podeAtender(papel)} />
                      {l.status === "recusado" && l.recusado_em && <p className="mt-1 text-xs font-semibold text-rose-700">recusou em {dataCurta(l.recusado_em)}</p>}
                      {l.contato_solicitado_em && <p className="mt-1 text-xs text-orange-700">pediu conversa</p>}
                      {l.clicou_mentoria_em && <p className="mt-1 text-xs text-sky-700">clicou na mentoria</p>}
                      {l.retorno_em && (
                        <p className={`mt-1 text-xs ${l.retorno_em.slice(0, 10) <= hojeISO() ? "font-bold text-red-700" : "text-cinza-texto"}`}>
                          retorno {dataCurta(l.retorno_em)}
                        </p>
                      )}
                      {l.responsavel && <p className="text-xs text-cinza-texto">com {nomeDe(l.responsavel)}</p>}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Botao variante="fantasma" onClick={() => setAberto(l)} icone={<Eye className="size-4" aria-hidden />}>
                        Ver
                      </Botao>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Cartões (celular) */}
          <ul className="space-y-3 md:hidden">
            {filtrados.map((l) => (
              <li key={l.id} className="rounded-2xl bg-branco p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">{l.nome}</p>
                    <p className="text-xs text-cinza-texto">{l.instagram ? `@${l.instagram}` : "cadastro manual"} · {dataHora(l.criado_em)}</p>
                  </div>
                  <span className="font-titulo text-xl font-extrabold">
                    {l.diagnostico_concluido ? `${l.percentual}%` : "—"}
                    {l.percentual_trafego !== null && (
                      <span className="block text-right text-xs font-bold text-cinza-texto">tráfego {l.percentual_trafego}%</span>
                    )}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <SeletorStatus lead={l} aoMudar={(s) => mudarStatus(l, s)} somenteLeitura={!podeAtender(papel)} />
                  {l.status === "recusado" && l.recusado_em && <span className="text-xs font-semibold text-rose-700">recusou em {dataCurta(l.recusado_em)}</span>}
                  {l.qualificado && <span className="rounded bg-amarelo px-1.5 py-0.5 text-xs font-bold">qualificado</span>}
                  {l.abordagem && <span className="text-xs font-semibold">{ABORDAGEM_CURTA[l.abordagem]}</span>}
                  {l.interesse_trafego === "sim" && <span className="text-xs text-emerald-700">quer aprender tráfego</span>}
                  {l.potencial_alto && <span className="rounded bg-preto px-1.5 py-0.5 text-xs font-bold text-amarelo">potencial alto</span>}
                  <span className="text-xs text-cinza-texto">{l.origem}</span>
                </div>
                <div className="mt-3 flex gap-2">
                  <a href={podeAtender(papel) ? linkWhatsappComTexto(l.whatsapp, mensagemPronta(l, admin.nome)) : linkWhatsapp(l.whatsapp)} target="_blank" rel="noopener noreferrer"
                    className="inline-flex min-h-10 flex-1 items-center justify-center rounded-xl bg-cinza text-sm font-semibold">
                    WhatsApp
                  </a>
                  <Botao variante="escuro" className="flex-1" onClick={() => setAberto(l)}>Ver diagnóstico</Botao>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {novo && (
        <NovoLead
          admin={admin}
          pessoas={pessoas}
          aoFechar={() => setNovo(false)}
          aoCriar={(lead) => setLeads((ls) => [lead, ...(ls ?? [])])}
        />
      )}

      {aberto && (
        <LeadDetalhe
          admin={admin}
          pessoas={pessoas}
          lead={aberto}
          aoFechar={() => setAberto(null)}
          aoAlterar={(novo) => {
            setLeads((ls) => ls?.map((l) => (l.id === novo.id ? { ...l, ...novo } : l)) ?? null);
            setAberto((a) => (a ? { ...a, ...novo } : a));
          }}
          aoExcluir={(id) => {
            setLeads((ls) => ls?.filter((l) => l.id !== id) ?? null);
            setAberto(null);
          }}
        />
      )}
    </div>
  );
}
