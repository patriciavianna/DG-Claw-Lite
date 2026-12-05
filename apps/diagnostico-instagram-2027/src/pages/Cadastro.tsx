import { useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Lock } from "lucide-react";
import { Aviso, Botao, CaixaSelecao, Campo, Cartao } from "../components/ui";
import { validarCadastro, type DadosCadastro, type ErrosCadastro } from "../lib/validacao";

const ORDEM_CAMPOS: (keyof DadosCadastro)[] = [
  "nome", "ddi", "telefone", "instagram", "email", "negocio", "segmento", "cienciaAviso", "autorizaMensagens",
];

export function Cadastro({
  dados,
  aoMudar,
  aoEnviar,
  aoVoltar,
  enviando,
  erroEnvio,
}: {
  dados: DadosCadastro;
  aoMudar: (d: DadosCadastro) => void;
  aoEnviar: () => void;
  aoVoltar: () => void;
  enviando: boolean;
  erroEnvio: string;
}) {
  const [erros, setErros] = useState<ErrosCadastro>({});
  const [tentou, setTentou] = useState(false);
  const iscaRef = useRef<HTMLInputElement>(null);

  const mudar = <K extends keyof DadosCadastro>(campo: K, valor: DadosCadastro[K]) => {
    const novo = { ...dados, [campo]: valor };
    if (campo === "autorizaMensagens" && !valor) {
      novo.canalWhatsapp = false;
      novo.canalEmail = false;
    }
    aoMudar(novo);
    if (tentou) setErros(validarCadastro(novo));
  };

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (iscaRef.current?.value) return; // robô preencheu o campo invisível
    setTentou(true);
    const encontrados = validarCadastro(dados);
    setErros(encontrados);
    const primeiro = ORDEM_CAMPOS.find((c) => encontrados[c]);
    if (primeiro) {
      const alvo = primeiro === "ddi" ? "ddi" : primeiro;
      document.getElementById(`cad-${alvo}`)?.focus();
      return;
    }
    aoEnviar();
  };

  return (
    <section className="animate-surgir" aria-labelledby="titulo-cadastro">
      <button
        type="button"
        onClick={aoVoltar}
        className="mb-4 inline-flex items-center gap-1.5 rounded-lg px-1 text-sm font-medium text-cinza-texto hover:text-preto"
      >
        <ArrowLeft className="size-4" aria-hidden /> Voltar
      </button>

      <Cartao>
        <p className="text-xs font-bold uppercase tracking-wider text-cinza-texto">Antes de começar</p>
        <h1 id="titulo-cadastro" className="mt-1 text-2xl font-extrabold sm:text-3xl">
          Seus dados para receber o diagnóstico
        </h1>
        <p className="mt-2 text-cinza-texto">
          Leva menos de um minuto. Você não precisa criar senha.
        </p>

        <form className="mt-6 space-y-5" onSubmit={enviar} noValidate>
          <Campo
            id="cad-nome"
            rotulo="Nome completo"
            marcador="obrigatorio"
            autoComplete="name"
            value={dados.nome}
            onChange={(e) => mudar("nome", e.target.value)}
            erro={erros.nome}
            maxLength={120}
          />

          <div>
            <p className="mb-1.5 flex items-baseline gap-2 text-sm font-semibold" id="rotulo-whatsapp">
              Telefone com WhatsApp <span className="text-xs font-normal text-cinza-texto">(obrigatório)</span>
            </p>
            <div className="flex gap-2" role="group" aria-labelledby="rotulo-whatsapp">
              <div className="w-24 shrink-0">
                <label htmlFor="cad-ddi" className="sr-only">DDI (código do país)</label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-base text-cinza-texto">+</span>
                  <input
                    id="cad-ddi"
                    inputMode="numeric"
                    autoComplete="tel-country-code"
                    value={dados.ddi}
                    onChange={(e) => mudar("ddi", e.target.value.replace(/\D/g, "").slice(0, 3))}
                    aria-invalid={erros.ddi ? true : undefined}
                    className={`min-h-12 w-full rounded-xl border bg-branco pl-7 pr-2 text-base outline-none focus:border-preto focus:ring-2 focus:ring-amarelo/60 ${erros.ddi ? "border-red-600" : "border-cinza-borda"}`}
                  />
                </div>
              </div>
              <Campo
                id="cad-telefone"
                rotulo="DDD e número"
                className="flex-1 [&>label]:sr-only"
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                placeholder="11 98765-4321"
                value={dados.telefone}
                onChange={(e) => mudar("telefone", e.target.value.slice(0, 20))}
                erro={erros.telefone ?? erros.ddi}
              />
            </div>
            {!erros.telefone && !erros.ddi && (
              <p className="mt-1 text-xs text-cinza-texto">DDI do Brasil: 55. Informe DDD + número.</p>
            )}
          </div>

          <Campo
            id="cad-instagram"
            rotulo="@ do Instagram profissional"
            marcador="obrigatorio"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="@seunegocio"
            value={dados.instagram}
            onChange={(e) => mudar("instagram", e.target.value.slice(0, 80))}
            erro={erros.instagram}
          />

          <Campo
            id="cad-email"
            rotulo="E-mail"
            marcador="recomendado"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            value={dados.email}
            onChange={(e) => mudar("email", e.target.value.slice(0, 254))}
            erro={erros.email}
          />

          <div className="grid gap-5 sm:grid-cols-2">
            <Campo
              id="cad-negocio"
              rotulo="Nome do negócio"
              marcador="opcional"
              autoComplete="organization"
              value={dados.negocio}
              onChange={(e) => mudar("negocio", e.target.value.slice(0, 120))}
              erro={erros.negocio}
            />
            <Campo
              id="cad-segmento"
              rotulo="Seu nicho"
              marcador="opcional"
              placeholder="Ex.: estética, confeitaria"
              value={dados.segmento}
              onChange={(e) => mudar("segmento", e.target.value.slice(0, 120))}
              erro={erros.segmento}
            />
          </div>

          {/* Campo-isca invisível para robôs */}
          <div aria-hidden className="absolute -left-[9999px] h-0 overflow-hidden">
            <label htmlFor="cad-site">Site</label>
            <input id="cad-site" ref={iscaRef} tabIndex={-1} autoComplete="off" />
          </div>

          <div className="rounded-2xl bg-cinza p-4 text-sm leading-relaxed">
            <p className="flex items-center gap-2 font-semibold">
              <Lock className="size-4" aria-hidden /> Privacidade
            </p>
            <p className="mt-1.5 text-cinza-texto">
              Utilizaremos seus dados para disponibilizar o resultado do diagnóstico. Você também
              poderá escolher se deseja receber novidades sobre a mentoria Divulgação em Mãos.
            </p>
            <p className="mt-1.5 text-cinza-texto">
              Não pedimos CPF, endereço, documentos nem dados bancários. Leia o{" "}
              <a href="/privacidade" target="_blank" rel="noopener" className="font-semibold text-preto underline underline-offset-2">
                aviso de privacidade
              </a>
              .
            </p>
          </div>

          <CaixaSelecao
            id="cad-cienciaAviso"
            marcado={dados.cienciaAviso}
            aoMudar={(v) => mudar("cienciaAviso", v)}
            erro={erros.cienciaAviso}
          >
            <strong>Obrigatório:</strong> li o{" "}
            <a href="/privacidade" target="_blank" rel="noopener" className="font-semibold underline underline-offset-2">
              aviso de privacidade
            </a>{" "}
            e estou ciente de que meus dados serão tratados para realizar e me apresentar o diagnóstico.
          </CaixaSelecao>

          <div>
            <CaixaSelecao
              id="cad-autorizaMensagens"
              marcado={dados.autorizaMensagens}
              aoMudar={(v) => mudar("autorizaMensagens", v)}
              erro={erros.autorizaMensagens}
            >
              <strong>Opcional:</strong> quero receber novidades e ofertas da mentoria Divulgação em
              Mãos.
            </CaixaSelecao>
            {dados.autorizaMensagens && (
              <fieldset className="animate-surgir ml-4 mt-2 space-y-2 border-l-2 border-amarelo pl-4">
                <legend className="mb-1 text-sm font-semibold">Por quais canais?</legend>
                <CaixaSelecao id="cad-canalWhatsapp" marcado={dados.canalWhatsapp} aoMudar={(v) => mudar("canalWhatsapp", v)}>
                  WhatsApp
                </CaixaSelecao>
                <CaixaSelecao id="cad-canalEmail" marcado={dados.canalEmail} aoMudar={(v) => mudar("canalEmail", v)}>
                  E-mail
                </CaixaSelecao>
              </fieldset>
            )}
            <p className="mt-2 text-xs leading-relaxed text-cinza-texto">
              Sem essa autorização você recebe o diagnóstico normalmente. Se autorizar, pode parar de
              receber a qualquer momento: responda <strong>SAIR</strong> à mensagem recebida ou peça
              pelo contato indicado no aviso de privacidade.
            </p>
          </div>

          {erroEnvio && <Aviso tipo="erro" titulo="Não foi possível salvar seu cadastro">{erroEnvio}</Aviso>}

          <Botao
            type="submit"
            grande
            carregando={enviando}
            className="w-full"
            icone={!enviando && <ArrowRight className="order-last size-5" aria-hidden />}
          >
            {enviando ? "Salvando…" : "IR PARA AS PERGUNTAS"}
          </Botao>
        </form>
      </Cartao>
    </section>
  );
}
