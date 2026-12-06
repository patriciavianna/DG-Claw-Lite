import { Layout } from "../components/Layout";
import { Cartao, Carregando } from "../components/ui";
import { useConfig } from "../lib/config";
import { VERSAO_AVISO } from "../lib/api";

const A_DEFINIR = "[a definir pelo responsável — configure no painel]";

export function Privacidade() {
  const cfg = useConfig();
  if (!cfg) return <Layout><Carregando /></Layout>;
  const controlador = cfg.controlador_nome || A_DEFINIR;
  const contato = cfg.contato_privacidade || A_DEFINIR;

  return (
    <Layout>
      <Cartao className="prose-sm max-w-none animate-surgir leading-relaxed [&_h2]:mt-7 [&_h2]:text-lg [&_h2]:font-bold [&_li]:mt-1 [&_p]:mt-3 [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5">
        <h1 className="text-2xl font-extrabold">Aviso de privacidade</h1>
        <p className="text-sm text-cinza-texto">Diagnóstico Instagram 2027 · versão {VERSAO_AVISO}</p>

        <h2>Quem é responsável pelos dados</h2>
        <p>
          {controlador}, responsável pela mentoria Divulgação em Mãos (Patrícia Vianna e Patrícia
          Penha). Contato para assuntos de privacidade: {contato}.
        </p>

        <h2>Quais dados coletamos</h2>
        <ul>
          <li>Nome completo, telefone com WhatsApp e @ do Instagram profissional.</li>
          <li>E-mail, nome do negócio e nicho, se você informar.</li>
          <li>Suas respostas sobre o perfil e sobre tráfego pago, as pontuações e as recomendações geradas.</li>
          <li>
            Se você responder, a faixa de faturamento mensal do negócio, a faixa de investimento em
            divulgação e como prefere resolver a divulgação. Pedimos só faixas, nunca valores exatos, e
            você pode escolher “Prefiro não dizer”. Usamos essas respostas para entender o momento do seu
            negócio e indicar o formato de ajuda mais adequado (mentoria em grupo, acompanhamento
            individual ou agência).
          </li>
          <li>Origem da visita (parâmetros de campanha como utm_source) e data e hora do cadastro.</li>
          <li>
            Contagem de visitas e de cliques no botão da mentoria, com a origem da campanha. Essa
            contagem não guarda IP nem cookie; o clique só fica ligado ao seu cadastro se você o fizer
            na página do seu próprio resultado.
          </li>
          <li>Seu registro de ciência deste aviso e, se você der, a autorização para mensagens.</li>
        </ul>
        <p>Não pedimos CPF, endereço, documentos nem dados bancários.</p>

        <h2>Para que usamos</h2>
        <ul>
          <li>Realizar o diagnóstico e apresentar o resultado a você.</li>
          <li>
            Se você pedir uma conversa com a equipe, entrar em contato pelo WhatsApp informado para
            responder ao seu pedido.
          </li>
          <li>
            Somente se você autorizar: enviar novidades e ofertas da mentoria pelos canais que
            escolheu (WhatsApp e/ou e-mail).
          </li>
        </ul>

        <h2>Com quem compartilhamos</h2>
        <p>
          Os dados ficam armazenados no Supabase (provedor de banco de dados) e são acessados apenas
          pelas administradoras da mentoria, com login e senha. Não vendemos seus dados e não usamos
          rastreadores de publicidade nesta página.
        </p>

        <h2>Por quanto tempo guardamos</h2>
        <p>
          Os cadastros são mantidos por até {cfg.retencao_meses || "24"} meses e depois excluídos automaticamente, exceto
          quando você se torna aluna ou aluno da mentoria, caso em que os dados passam a fazer parte
          dessa relação.
        </p>

        <h2>Como parar de receber mensagens</h2>
        <p>
          A autorização é opcional e pode ser retirada a qualquer momento: responda{" "}
          <strong>SAIR</strong> à mensagem recebida ou escreva para {contato}. O diagnóstico não
          depende dessa autorização.
        </p>

        <h2>Seus direitos</h2>
        <p>
          Conforme a Lei Geral de Proteção de Dados (Lei 13.709/2018), você pode pedir confirmação,
          acesso, correção, exclusão dos seus dados e informações sobre o uso deles, pelo contato
          acima.
        </p>

        <h2>Sobre o diagnóstico</h2>
        <p>
          O resultado é baseado apenas nas respostas declaradas por você. Não acessamos sua conta do
          Instagram e não fazemos auditoria técnica do perfil.
        </p>
      </Cartao>
    </Layout>
  );
}
