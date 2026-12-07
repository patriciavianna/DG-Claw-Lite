import { useState } from "react";
import { CalendarClock, MessageCircle, UserCheck } from "lucide-react";
import { chamarApi, mensagemDeErro } from "../lib/servidor";
import { Aviso, Botao } from "../components/ui";
import type { Admin } from "./AdminApp";
import type { Lead } from "./tipos";
import { podeAtender } from "./permissoes";
import { hojeISO, linkWhatsappComTexto, mensagemPronta } from "./whatsapp";

export interface Pessoa {
  email: string;
  nome: string | null;
}

export function Acompanhamento({
  lead,
  admin,
  pessoas,
  aoAlterar,
}: {
  lead: Lead;
  admin: Admin;
  pessoas: Pessoa[];
  aoAlterar: (l: Partial<Lead> & { id: string }) => void;
}) {
  const [texto, setTexto] = useState(() => mensagemPronta(lead, admin.nome));
  const [aviso, setAviso] = useState<{ tipo: "erro" | "sucesso"; texto: string } | null>(null);
  const pode = podeAtender(admin.papel);
  const semAutorizacao = !lead.autoriza_mensagens && !lead.contato_solicitado_em;

  const salvar = async (corpo: Record<string, unknown>, novo: Partial<Lead>, ok: string) => {
    setAviso(null);
    try {
      await chamarApi(`/api/admin/leads/${lead.id}`, { metodo: "PATCH", corpo });
      aoAlterar({ id: lead.id, ...novo });
      setAviso({ tipo: "sucesso", texto: ok });
    } catch (e) {
      setAviso({ tipo: "erro", texto: mensagemDeErro(e) });
    }
  };

  // Abrir a conversa marca "contatado" quando o lead ainda está como "novo"
  const abrirWhatsapp = () => {
    window.open(linkWhatsappComTexto(lead.whatsapp, texto), "_blank", "noopener,noreferrer");
    if (lead.status === "novo") salvar({ status: "contatado" }, { status: "contatado" }, "Status atualizado para Contatado.");
  };

  // Lista de responsáveis: equipe + quem já está no lead (mesmo que tenha saído da equipe)
  const opcoes = [...pessoas];
  if (lead.responsavel && !opcoes.some((p) => p.email === lead.responsavel)) opcoes.push({ email: lead.responsavel, nome: null });
  const atrasado = !!lead.retorno_em && lead.retorno_em.slice(0, 10) <= hojeISO();

  if (!pode) {
    return (
      <section className="rounded-2xl bg-branco p-4 text-sm">
        <h3 className="mb-2 font-bold">Acompanhamento</h3>
        <p>Retorno: {lead.retorno_em ? lead.retorno_em.slice(0, 10).split("-").reverse().join("/") : "sem data"}</p>
        <p>Responsável: {lead.responsavel ?? "ninguém"}</p>
      </section>
    );
  }

  return (
    <section className="space-y-4 rounded-2xl bg-branco p-4">
      <h3 className="font-bold">Acompanhamento</h3>
      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}

      <div>
        <label htmlFor="msg-whats" className="flex items-center gap-2 text-sm font-semibold">
          <MessageCircle className="size-4" aria-hidden /> Mensagem para o WhatsApp
        </label>
        <textarea
          id="msg-whats"
          rows={4}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          className="mt-1.5 w-full rounded-xl border border-cinza-borda p-3 text-sm focus:border-preto focus:outline-none focus:ring-2 focus:ring-amarelo/60"
        />
        {semAutorizacao && (
          <Aviso tipo="alerta" className="mt-2">
            {lead.cadastrado_por
              ? "Cadastro manual: a pessoa não autorizou mensagens pelo site. Continue a conversa que já existe e respeite se ela pedir para parar."
              : "Este lead não autorizou mensagens comerciais nem pediu contato. Use só para assuntos do próprio diagnóstico."}
          </Aviso>
        )}
        <Botao className="mt-2" onClick={abrirWhatsapp} icone={<MessageCircle className="size-4" aria-hidden />}>
          Abrir conversa no WhatsApp
        </Botao>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="retorno" className="flex items-center gap-2 text-sm font-semibold">
            <CalendarClock className="size-4" aria-hidden /> Data de retorno
            {atrasado && <span className="rounded bg-red-100 px-1.5 text-xs text-red-800">para hoje ou atrasado</span>}
          </label>
          <div className="mt-1.5 flex gap-2">
            <input
              id="retorno"
              type="date"
              value={lead.retorno_em?.slice(0, 10) ?? ""}
              onChange={(e) =>
                salvar({ retornoEm: e.target.value || null }, { retorno_em: e.target.value || null },
                  e.target.value ? "Data de retorno salva." : "Data de retorno removida.")
              }
              className="min-h-10 min-w-0 flex-1 rounded-xl border border-cinza-borda px-3 text-sm"
            />
          </div>
        </div>
        <div>
          <label htmlFor="responsavel" className="flex items-center gap-2 text-sm font-semibold">
            <UserCheck className="size-4" aria-hidden /> Responsável
          </label>
          <select
            id="responsavel"
            value={lead.responsavel ?? ""}
            onChange={(e) =>
              salvar({ responsavel: e.target.value || null }, { responsavel: e.target.value || null }, "Responsável atualizado.")
            }
            className="mt-1.5 min-h-10 w-full rounded-xl border border-cinza-borda px-3 text-sm"
          >
            <option value="">Ninguém</option>
            {opcoes.map((p) => (
              <option key={p.email} value={p.email}>
                {p.nome || p.email}{p.email === admin.email ? " (você)" : ""}
              </option>
            ))}
          </select>
        </div>
      </div>
    </section>
  );
}
