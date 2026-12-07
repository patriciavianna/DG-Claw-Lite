import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Pencil, UserPlus } from "lucide-react";
import { requestPasswordRecovery } from "@netlify/identity";
import { chamarApi, mensagemDeErro } from "../lib/servidor";
import { Aviso, Botao, Campo, Carregando } from "../components/ui";
import type { Admin } from "./AdminApp";
import { dataHora } from "./tipos";
import { NIVEIS, podeGerenciarEquipe, rotuloPapel, type Papel } from "./permissoes";

interface Usuaria {
  id: string;
  email: string;
  nome: string | null;
  primeiroNome: string | null;
  sobrenome: string | null;
  whatsapp: string | null;
  papel: Papel | null;
  principalFixa: boolean;
  confirmado: boolean;
  ultimoAcesso: string | null;
  criadoEm: string | null;
}

// Nome e sobrenome separados; contas antigas só têm o nome completo.
function partesDoNome(u: Usuaria) {
  if (u.primeiroNome || u.sobrenome) return { nome: u.primeiroNome ?? "", sobrenome: u.sobrenome ?? "" };
  const [primeiro = "", ...resto] = (u.nome ?? "").split(" ");
  return { nome: primeiro, sobrenome: resto.join(" ") };
}

function formatarWhatsapp(w: string | null) {
  if (!w) return "";
  const d = w.replace(/\D/g, "");
  const m = d.match(/^55(\d{2})(\d{4,5})(\d{4})$/);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : w;
}

function EditarPessoa({
  u, podeTrocarEmail, aoSalvar, aoCancelar,
}: {
  u: Usuaria;
  podeTrocarEmail: boolean;
  aoSalvar: (dados: { nome: string; sobrenome: string; whatsapp: string; email?: string }) => Promise<boolean>;
  aoCancelar: () => void;
}) {
  const inicial = partesDoNome(u);
  const [nome, setNome] = useState(inicial.nome);
  const [sobrenome, setSobrenome] = useState(inicial.sobrenome);
  const [whatsapp, setWhatsapp] = useState(formatarWhatsapp(u.whatsapp));
  const [email, setEmail] = useState(u.email);
  const [salvando, setSalvando] = useState(false);
  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    const ok = await aoSalvar({ nome, sobrenome, whatsapp, ...(podeTrocarEmail ? { email: email.trim().toLowerCase() } : {}) });
    setSalvando(false);
    if (ok) aoCancelar();
  };
  return (
    <form onSubmit={enviar} className="mt-3 w-full space-y-3 rounded-xl bg-cinza p-3" noValidate>
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo id={`ed-nome-${u.id}`} rotulo="Nome" value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="off" />
        <Campo id={`ed-sobrenome-${u.id}`} rotulo="Sobrenome" value={sobrenome} onChange={(e) => setSobrenome(e.target.value)} autoComplete="off" />
        <Campo id={`ed-whats-${u.id}`} rotulo="WhatsApp" type="tel" inputMode="tel" placeholder="(21) 99999-9999"
          value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} autoComplete="off" />
        <Campo id={`ed-email-${u.id}`} rotulo="E-mail (login)" type="email" value={email} disabled={!podeTrocarEmail}
          onChange={(e) => setEmail(e.target.value)}
          dica={podeTrocarEmail ? "Trocar o e-mail muda o login da pessoa." : "O e-mail de login desta conta não muda por aqui."} />
      </div>
      <div className="flex gap-2">
        <Botao type="submit" carregando={salvando}>Salvar</Botao>
        <Botao type="button" variante="fantasma" onClick={aoCancelar}>Cancelar</Botao>
      </div>
    </form>
  );
}

export function Administradores({ admin }: { admin: Admin }) {
  const [lista, setLista] = useState<Usuaria[] | null>(null);
  const [email, setEmail] = useState("");
  const [nome, setNome] = useState("");
  const [sobrenome, setSobrenome] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [editando, setEditando] = useState<string | null>(null);
  const [papel, setPapel] = useState<Papel>("atendimento");
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "erro" | "sucesso" | "info"; texto: string } | null>(null);
  const dona = podeGerenciarEquipe(admin.papel);

  const carregar = useCallback(async () => {
    try {
      setLista(await chamarApi<Usuaria[]>("/api/admin/usuarios"));
    } catch (e) {
      setLista([]);
      setAviso({ tipo: "erro", texto: mensagemDeErro(e) });
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const executar = async (caminho: string, metodo: string, corpo: unknown, sucesso: string) => {
    setAviso(null);
    try {
      await chamarApi(caminho, { metodo, corpo });
      setAviso({ tipo: "sucesso", texto: sucesso });
      await carregar();
      return true;
    } catch (e) {
      setAviso({ tipo: "erro", texto: mensagemDeErro(e) });
      return false;
    }
  };

  const convidar = async (e: FormEvent) => {
    e.preventDefault();
    const alvo = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(alvo)) {
      setAviso({ tipo: "erro", texto: "Informe um e-mail válido." });
      return;
    }
    setEnviando(true);
    setAviso(null);
    try {
      const r = await chamarApi<{ jaExistia: boolean }>("/api/admin/usuarios", {
        metodo: "POST",
        corpo: { email: alvo, nome: nome.trim(), sobrenome: sobrenome.trim(), whatsapp: whatsapp.trim(), papel },
      });
      if (r.jaExistia) {
        setAviso({ tipo: "sucesso", texto: "Essa pessoa já tinha conta; o acesso ao painel foi liberado." });
      } else {
        // Conta criada sem senha conhecida: o e-mail de "nova senha" serve de convite.
        await requestPasswordRecovery(alvo);
        setAviso({
          tipo: "sucesso",
          texto: `Acesso criado. ${alvo} vai receber um e-mail do Netlify para criar a própria senha.`,
        });
      }
      setEmail("");
      setNome("");
      setSobrenome("");
      setWhatsapp("");
      setPapel("atendimento");
      await carregar();
    } catch (err) {
      setAviso({ tipo: "erro", texto: mensagemDeErro(err) });
    } finally {
      setEnviando(false);
    }
  };

  if (!lista) return <Carregando />;

  const comAcesso = lista.filter((u) => u.papel);
  const semAcesso = lista.filter((u) => !u.papel);

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold">Equipe</h1>
        <ul className="mt-1 space-y-0.5 text-sm text-cinza-texto">
          {NIVEIS.map((n) => (
            <li key={n.id}>
              <strong className="text-preto">{n.rotulo}:</strong> {n.descricao}.
            </li>
          ))}
        </ul>
        <p className="mt-1 text-sm text-cinza-texto">Mudanças de nível valem a partir do próximo login da pessoa.</p>
      </div>

      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}

      <ul className="divide-y divide-cinza-borda rounded-2xl bg-branco">
        {comAcesso.map((u) => {
          const editavel = dona && !u.principalFixa && u.email !== admin.email;
          const souEu = u.email === admin.email;
          const podeEditarDados = dona || souEu;
          return (
            <li key={u.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="font-semibold">
                  {u.nome || u.email} {u.email === admin.email && <span className="text-xs text-cinza-texto">(você)</span>}
                </p>
                <p className="text-xs text-cinza-texto">
                  {u.email}
                  {u.whatsapp && <> · WhatsApp {formatarWhatsapp(u.whatsapp)}</>}
                  {" · "}{u.ultimoAcesso ? `último acesso ${dataHora(u.ultimoAcesso)}` : "ainda não entrou"}
                  {u.principalFixa && " · definida no Netlify"}
                </p>
                {podeEditarDados && editando !== u.id && (
                  <button type="button" onClick={() => setEditando(u.id)}
                    className="mt-1 inline-flex items-center gap-1 text-xs font-semibold underline underline-offset-2">
                    <Pencil className="size-3" aria-hidden /> Editar dados
                  </button>
                )}
              </div>
              {editavel ? (
                <div className="flex items-center gap-2">
                  <select
                    aria-label={`Permissão de ${u.email}`}
                    value={u.papel ?? "consulta"}
                    onChange={(e) => executar(`/api/admin/usuarios/${u.id}`, "PATCH", { papel: e.target.value }, "Permissão alterada.")}
                    className="min-h-10 rounded-xl border border-cinza-borda px-2 text-sm"
                  >
                    {NIVEIS.map((n) => (
                      <option key={n.id} value={n.id}>{n.rotulo}</option>
                    ))}
                  </select>
                  <Botao
                    variante="fantasma"
                    className="text-red-700"
                    onClick={() =>
                      window.confirm(`Remover o acesso de ${u.email}? A conta de login também será apagada.`) &&
                      executar(`/api/admin/usuarios/${u.id}`, "DELETE", undefined, "Acesso removido.")
                    }
                  >
                    Remover
                  </Botao>
                </div>
              ) : (
                <span className="rounded-full bg-cinza px-3 py-1 text-xs font-semibold">{rotuloPapel(u.papel)}</span>
              )}
              {editando === u.id && (
                <EditarPessoa
                  u={u}
                  podeTrocarEmail={dona && !souEu && !u.principalFixa}
                  aoCancelar={() => setEditando(null)}
                  aoSalvar={(dados) =>
                    souEu
                      ? executar("/api/admin/eu", "PATCH", dados, "Seus dados foram salvos.")
                      : executar(`/api/admin/usuarios/${u.id}`, "PATCH", dados, "Dados salvos.")
                  }
                />
              )}
            </li>
          );
        })}
      </ul>

      {dona && semAcesso.length > 0 && (
        <div className="rounded-2xl bg-branco p-4">
          <h2 className="font-bold">Contas sem acesso ao painel</h2>
          <p className="text-sm text-cinza-texto">Contas que existem no login do site, mas não veem leads.</p>
          <ul className="mt-2 divide-y divide-cinza-borda">
            {semAcesso.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span>{u.email}</span>
                <span className="flex gap-2">
                  <Botao variante="contorno" onClick={() => executar(`/api/admin/usuarios/${u.id}`, "PATCH", { papel: "consulta" }, "Acesso liberado como Consulta. Ajuste o nível se precisar.")}>
                    Liberar acesso
                  </Botao>
                  <Botao variante="fantasma" className="text-red-700" onClick={() =>
                    window.confirm(`Apagar a conta ${u.email}?`) && executar(`/api/admin/usuarios/${u.id}`, "DELETE", undefined, "Conta apagada.")}>
                    Apagar
                  </Botao>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {dona ? (
        <form onSubmit={convidar} className="space-y-3 rounded-2xl bg-branco p-4" noValidate>
          <h2 className="flex items-center gap-2 font-bold">
            <UserPlus className="size-5" aria-hidden /> Convidar pessoa
          </h2>
          <p className="text-sm text-cinza-texto">
            A pessoa recebe um e-mail para criar a própria senha. Nenhuma senha passa por aqui.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo id="conv-nome" rotulo="Nome" value={nome} onChange={(e) => setNome(e.target.value)} />
            <Campo id="conv-sobrenome" rotulo="Sobrenome" value={sobrenome} onChange={(e) => setSobrenome(e.target.value)} />
            <Campo id="conv-whats" rotulo="WhatsApp" type="tel" inputMode="tel" placeholder="(21) 99999-9999"
              value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} />
            <Campo id="conv-email" rotulo="E-mail" marcador="obrigatorio" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <label className="block text-sm font-semibold" htmlFor="conv-papel">Nível de acesso</label>
          <select id="conv-papel" value={papel} onChange={(e) => setPapel(e.target.value as Papel)}
            className="min-h-11 w-full rounded-xl border border-cinza-borda px-3 text-sm sm:w-auto">
            {NIVEIS.map((n) => (
              <option key={n.id} value={n.id}>{n.rotulo} ({n.descricao})</option>
            ))}
          </select>
          <div>
            <Botao type="submit" carregando={enviando}>Enviar convite</Botao>
          </div>
        </form>
      ) : (
        <Aviso tipo="info">Somente principais podem convidar, mudar o nível ou remover pessoas.</Aviso>
      )}
    </div>
  );
}
