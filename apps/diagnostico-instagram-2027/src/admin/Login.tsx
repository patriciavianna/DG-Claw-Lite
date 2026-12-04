import { useState, type FormEvent } from "react";
import { LogIn } from "lucide-react";
import { login, oauthLogin, requestPasswordRecovery } from "@netlify/identity";
import { Aviso, Botao, Campo } from "../components/ui";

function traduzir(e: unknown): string {
  const msg = (e as Error)?.message ?? "";
  if (/invalid|password|credentials|grant/i.test(msg)) return "E-mail ou senha incorretos.";
  if (/confirm/i.test(msg)) return "Confirme seu e-mail pelo link recebido antes de entrar.";
  if (/rate|too many/i.test(msg)) return "Muitas tentativas seguidas. Aguarde alguns minutos.";
  return "Não foi possível entrar agora. Tente novamente.";
}

function LogoGoogle() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

export function Login({ aoEntrar, google }: { aoEntrar: () => void; google?: boolean }) {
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
      {google && modo === "entrar" && (
        <>
          <button
            type="button"
            onClick={() => {
              setErro("");
              try {
                oauthLogin("google"); // redireciona para o Google e volta para /admin
              } catch (e) {
                // A biblioteca sempre lança "Redirecting…" depois de iniciar o redirecionamento.
                if (!/redirect/i.test((e as Error)?.message ?? ""))
                  setErro("Não foi possível abrir o login do Google. Tente novamente.");
              }
            }}
            className="flex min-h-12 w-full items-center justify-center gap-3 rounded-2xl border-2 border-cinza-borda bg-branco font-semibold transition-colors hover:border-preto focus:outline-none focus-visible:ring-4 focus-visible:ring-amarelo/60"
          >
            <LogoGoogle /> Entrar com Google
          </button>
          <p className="flex items-center gap-3 text-xs text-cinza-texto before:h-px before:flex-1 before:bg-cinza-borda after:h-px after:flex-1 after:bg-cinza-borda">
            ou com e-mail e senha
          </p>
        </>
      )}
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
