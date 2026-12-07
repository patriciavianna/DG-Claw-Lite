// Cadastro manual de lead (indicação, grupo de empresários, WhatsApp).
// Sem diagnóstico, sem ciência do aviso e sem autorização de mensagens: isso só
// o próprio empreendedor dá. Fica registrado quem da equipe cadastrou.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { UserPlus, X } from "lucide-react";
import { chamarApi, mensagemDeErro } from "../lib/servidor";
import { Aviso, Botao } from "../components/ui";
import type { Admin } from "./AdminApp";
import type { Pessoa } from "./Acompanhamento";
import { STATUS, type Lead } from "./tipos";

const campo = "min-h-11 w-full rounded-xl border border-cinza-borda bg-branco px-3 text-sm";
const rotulo = "mb-1 block text-sm font-semibold";

export function NovoLead({ admin, pessoas, aoFechar, aoCriar }: {
  admin: Admin;
  pessoas: Pessoa[];
  aoFechar: () => void;
  aoCriar: (lead: Lead) => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [d, setD] = useState({
    nome: "", whatsapp: "+55 ", instagram: "", email: "", negocio: "", segmento: "",
    origem: "", status: "contatado", responsavel: admin.email, retornoEm: "", observacoes: "",
  });
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const mudar = (k: keyof typeof d) => (e: { target: { value: string } }) => setD((v) => ({ ...v, [k]: e.target.value }));

  useEffect(() => {
    dialogo.current?.showModal();
  }, []);

  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    setErro("");
    try {
      const lead = await chamarApi<Lead>("/api/admin/leads", { metodo: "POST", corpo: d });
      aoCriar(lead);
      dialogo.current?.close();
    } catch (er) {
      setErro(mensagemDeErro(er));
    } finally {
      setSalvando(false);
    }
  };

  return (
    <dialog
      ref={dialogo}
      onClose={aoFechar}
      aria-labelledby="novo-lead-titulo"
      className="m-0 ml-auto h-dvh max-h-dvh w-full max-w-xl overflow-y-auto bg-cinza p-0 backdrop:bg-black/50"
    >
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-preto px-5 py-4 text-branco">
        <h2 id="novo-lead-titulo" className="text-lg font-bold">Adicionar lead</h2>
        <button type="button" onClick={() => dialogo.current?.close()} className="rounded-xl p-2 hover:bg-white/10" aria-label="Fechar">
          <X className="size-5" />
        </button>
      </div>

      <form onSubmit={salvar} className="space-y-4 p-4 sm:p-5">
        <p className="text-sm text-cinza-texto">
          Para contatos que chegaram por fora do diagnóstico (indicação, grupo de empresários, WhatsApp).
          O lead fica sem diagnóstico e <strong>sem autorização de mensagens</strong>, que só a própria pessoa
          pode dar. Fica registrado que foi você quem cadastrou.
        </p>

        <div className="grid gap-4 rounded-2xl bg-branco p-4 sm:grid-cols-2">
          <label className="sm:col-span-2">
            <span className={rotulo}>Nome *</span>
            <input required minLength={3} className={campo} value={d.nome} onChange={mudar("nome")} />
          </label>
          <label>
            <span className={rotulo}>WhatsApp (com DDI e DDD) *</span>
            <input required inputMode="tel" className={campo} value={d.whatsapp} onChange={mudar("whatsapp")} placeholder="+55 21 99999-9999" />
          </label>
          <label>
            <span className={rotulo}>Instagram</span>
            <input className={campo} value={d.instagram} onChange={mudar("instagram")} placeholder="@perfil (opcional)" />
          </label>
          <label>
            <span className={rotulo}>Negócio</span>
            <input className={campo} value={d.negocio} onChange={mudar("negocio")} />
          </label>
          <label>
            <span className={rotulo}>Nicho</span>
            <input className={campo} value={d.segmento} onChange={mudar("segmento")} />
          </label>
          <label>
            <span className={rotulo}>E-mail</span>
            <input type="email" className={campo} value={d.email} onChange={mudar("email")} />
          </label>
          <label>
            <span className={rotulo}>De onde veio</span>
            <input className={campo} value={d.origem} onChange={mudar("origem")} placeholder="Ex.: Empresários SA, indicação" />
          </label>
        </div>

        <div className="grid gap-4 rounded-2xl bg-branco p-4 sm:grid-cols-2">
          <label>
            <span className={rotulo}>Status</span>
            <select className={campo} value={d.status} onChange={mudar("status")}>
              {STATUS.map((s) => <option key={s.id} value={s.id}>{s.rotulo}</option>)}
            </select>
          </label>
          <label>
            <span className={rotulo}>Responsável</span>
            <select className={campo} value={d.responsavel} onChange={mudar("responsavel")}>
              <option value="">Ninguém ainda</option>
              {pessoas.map((p) => <option key={p.email} value={p.email}>{p.nome || p.email}</option>)}
              {!pessoas.some((p) => p.email === admin.email) && <option value={admin.email}>{admin.nome || admin.email}</option>}
            </select>
          </label>
          <label>
            <span className={rotulo}>Data de retorno (follow-up)</span>
            <input type="date" className={campo} value={d.retornoEm} onChange={mudar("retornoEm")} />
          </label>
          <label className="sm:col-span-2">
            <span className={rotulo}>Observações</span>
            <textarea rows={4} maxLength={5000} className={`${campo} py-2`} value={d.observacoes} onChange={mudar("observacoes")} />
          </label>
        </div>

        {erro && <Aviso tipo="erro">{erro}</Aviso>}

        <Botao type="submit" grande carregando={salvando} className="w-full" icone={<UserPlus className="size-5" aria-hidden />}>
          Salvar lead
        </Botao>
      </form>
    </dialog>
  );
}
