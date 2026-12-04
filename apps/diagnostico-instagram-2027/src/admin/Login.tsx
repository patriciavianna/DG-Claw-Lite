import { useState, type FormEvent } from "react";
import { LogIn } from "lucide-react";
import { login, requestPasswordRecovery } from "@netlify/identity";
import { Aviso, Botao, Campo } from "../components/ui";

function traduzir(e: unknown): string {
  const msg = (e as Error)?.message ?? "";
  if (/invalid|password|credentials|grant/i.test(msg)) return "E-mail ou senha incorretos.";
  if (/confirm/i.test(msg)) return "Confirme seu e-mail pelo link recebido antes de entrar.";
  if (/rate|too many/i.test(msg)) return "Muitas tentativas seguidas. Aguarde alguns minutos.";
  return "Não foi possível entrar agora. Tente novamente.";
}

export function Login({ aoEntrar }: { aoEntrar: () => void }) {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [modo, setModo] = useState<"entrar" | "recuperar">("entrar");
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState("");

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setErro("");
    setOk("");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return setErro("Informe um e-mail válido.");
    if (modo === "entrar" && !senha) return setErro("Informe a senha.");
    setCarregando(true);
    try {
      if (modo === "entrar") {
        await login(email.trim(), senha);
        aoEntrar();
      } else {
        await requestPasswordRecovery(email.trim()).catch(() => undefined);
        // Mesma mensagem exista ou não a conta (não revela quem é administradora)
        setOk("Se este e-mail tiver acesso ao painel, você receberá um link para criar uma nova senha.");
      }
    } catch (err) {
      setErro(traduzir(err));
    } finally {
      setCarregando(false);
    }
  };

  return (
    <form onSubmit={enviar} noValidate className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold">{modo === "entrar" ? "Entrar no painel" : "Recuperar senha"}</h1>
        <p className="mt-1 text-sm text-cinza-texto">
          {modo === "entrar"
            ? "Acesso exclusivo das administradoras."
            : "Enviaremos um link para você definir uma nova senha."}
        </p>
      </div>
      <Campo id="login-email" rotulo="E-mail" type="email" autoComplete="username" value={email}
        onChange={(e) => setEmail(e.target.value)} />
      {modo === "entrar" && (
        <Campo id="login-senha" rotulo="Senha" type="password" autoComplete="current-password" value={senha}
          onChange={(e) => setSenha(e.target.value)} />
      )}
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {ok && <Aviso tipo="sucesso">{ok}</Aviso>}
      <Botao type="submit" className="w-full" grande carregando={carregando} icone={<LogIn className="size-5" aria-hidden />}>
        {modo === "entrar" ? "Entrar" : "Enviar link"}
      </Botao>
      <button
        type="button"
        className="w-full rounded-lg py-2 text-sm font-medium text-cinza-texto underline underline-offset-2 hover:text-preto"
        onClick={() => {
          setModo(modo === "entrar" ? "recuperar" : "entrar");
          setErro("");
          setOk("");
        }}
      >
        {modo === "entrar" ? "Esqueci minha senha" : "Voltar para o login"}
      </button>
    </form>
  );
}
