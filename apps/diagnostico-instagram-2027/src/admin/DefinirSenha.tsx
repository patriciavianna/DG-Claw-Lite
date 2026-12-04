import { useState, type FormEvent } from "react";
import { acceptInvite, updateUser } from "@netlify/identity";
import { Aviso, Botao, Campo } from "../components/ui";

export function DefinirSenha({ convite, token, aoConcluir }: { convite: boolean; token?: string; aoConcluir: () => void }) {
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);

  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    setErro("");
    if (senha.length < 10) return setErro("Use pelo menos 10 caracteres.");
    if (!/[a-zA-Z]/.test(senha) || !/[0-9]/.test(senha)) return setErro("Misture letras e números.");
    if (senha !== confirmacao) return setErro("As senhas não conferem.");
    setCarregando(true);
    try {
      if (convite && token) await acceptInvite(token, senha);
      else await updateUser({ password: senha });
      aoConcluir();
    } catch {
      setErro("Não foi possível salvar a senha. O link pode ter expirado; peça um novo.");
    } finally {
      setCarregando(false);
    }
  };

  return (
    <form onSubmit={salvar} noValidate className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold">{convite ? "Bem-vinda ao painel" : "Nova senha"}</h1>
        <p className="mt-1 text-sm text-cinza-texto">
          {convite ? "Crie a sua senha de acesso." : "Defina uma nova senha para entrar no painel."}
        </p>
      </div>
      <Campo id="nova-senha" rotulo="Nova senha" type="password" autoComplete="new-password" value={senha}
        onChange={(e) => setSenha(e.target.value)} dica="Mínimo de 10 caracteres, com letras e números." />
      <Campo id="confirma-senha" rotulo="Repita a senha" type="password" autoComplete="new-password" value={confirmacao}
        onChange={(e) => setConfirmacao(e.target.value)} />
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <Botao type="submit" grande className="w-full" carregando={carregando}>Salvar senha</Botao>
    </form>
  );
}
