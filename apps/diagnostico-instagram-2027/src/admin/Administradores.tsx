import { useCallback, useEffect, useState, type FormEvent } from "react";
import { UserPlus } from "lucide-react";
import { requestPasswordRecovery } from "@netlify/identity";
import { chamarApi, mensagemDeErro } from "../lib/servidor";
import { Aviso, Botao, Campo, Carregando } from "../components/ui";
import type { Admin } from "./AdminApp";
import { dataHora } from "./tipos";

interface Usuaria {
  id: string;
  email: string;
  nome: string | null;
  papel: "owner" | "admin" | null;
  principalFixa: boolean;
  confirmado: boolean;
  ultimoAcesso: string | null;
  criadoEm: string | null;
}

const ROTULO_PAPEL = { owner: "Principal", admin: "Administradora" };

export function Administradores({ admin }: { admin: Admin }) {
  const [lista, setLista] = useState<Usuaria[] | null>(null);
  const [email, setEmail] = useState("");
  const [nome, setNome] = useState("");
  const [papel, setPapel] = useState<"admin" | "owner">("admin");
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "erro" | "sucesso" | "info"; texto: string } | null>(null);
  const dona = admin.papel === "owner";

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
        corpo: { email: alvo, nome: nome.trim(), papel },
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
      setPapel("admin");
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
        <h1 className="text-2xl font-extrabold">Administradoras</h1>
        <p className="text-sm text-cinza-texto">
          <strong>Principal</strong> vê e atualiza leads e gerencia acessos; <strong>Administradora</strong> vê e
          atualiza leads. Mudanças de permissão valem a partir do próximo login da pessoa.
        </p>
      </div>

      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}

      <ul className="divide-y divide-cinza-borda rounded-2xl bg-branco">
        {comAcesso.map((u) => {
          const editavel = dona && !u.principalFixa && u.email !== admin.email;
          return (
            <li key={u.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="font-semibold">
                  {u.nome || u.email} {u.email === admin.email && <span className="text-xs text-cinza-texto">(você)</span>}
                </p>
                <p className="text-xs text-cinza-texto">
                  {u.email} · {u.ultimoAcesso ? `último acesso ${dataHora(u.ultimoAcesso)}` : "ainda não entrou"}
                  {u.principalFixa && " · definida no Netlify"}
                </p>
              </div>
              {editavel ? (
                <div className="flex items-center gap-2">
                  <select
                    aria-label={`Permissão de ${u.email}`}
                    value={u.papel ?? "admin"}
                    onChange={(e) => executar(`/api/admin/usuarios/${u.id}`, "PATCH", { papel: e.target.value }, "Permissão alterada.")}
                    className="min-h-10 rounded-xl border border-cinza-borda px-2 text-sm"
                  >
                    <option value="admin">Administradora</option>
                    <option value="owner">Principal</option>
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
                <span className="rounded-full bg-cinza px-3 py-1 text-xs font-semibold">{u.papel ? ROTULO_PAPEL[u.papel] : ""}</span>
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
                  <Botao variante="contorno" onClick={() => executar(`/api/admin/usuarios/${u.id}`, "PATCH", { papel: "admin" }, "Acesso liberado.")}>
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
            <UserPlus className="size-5" aria-hidden /> Convidar administradora
          </h2>
          <p className="text-sm text-cinza-texto">
            A pessoa recebe um e-mail para criar a própria senha. Nenhuma senha passa por aqui.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo id="conv-email" rotulo="E-mail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Campo id="conv-nome" rotulo="Nome" marcador="opcional" value={nome} onChange={(e) => setNome(e.target.value)} />
          </div>
          <label className="block text-sm font-semibold" htmlFor="conv-papel">Permissão</label>
          <select id="conv-papel" value={papel} onChange={(e) => setPapel(e.target.value as "admin" | "owner")}
            className="min-h-11 w-full rounded-xl border border-cinza-borda px-3 text-sm sm:w-auto">
            <option value="admin">Administradora (vê e atualiza leads)</option>
            <option value="owner">Principal (também gerencia acessos)</option>
          </select>
          <div>
            <Botao type="submit" carregando={enviando}>Enviar convite</Botao>
          </div>
        </form>
      ) : (
        <Aviso tipo="info">Somente administradoras principais podem convidar ou remover acessos.</Aviso>
      )}
    </div>
  );
}
