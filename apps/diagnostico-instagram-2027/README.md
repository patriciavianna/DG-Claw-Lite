# Diagnóstico Instagram 2027 — Divulgação em Mãos

Aplicativo web de diagnóstico e captação de leads da mentoria **Divulgação em Mãos**
(Patrícia Vianna e Patrícia Penha). Tudo roda no **Netlify**: site, banco de dados,
funções de servidor e login das administradoras.

- **Site:** https://diagnostico2027-divulgacaoemmaos.netlify.app
- **Painel:** https://diagnostico2027-divulgacaoemmaos.netlify.app/admin
- **Projeto no Netlify:** https://app.netlify.com/projects/diagnostico2027-divulgacaoemmaos

**Fluxo público:** página inicial → cadastro (sem senha) → perguntas → resultado
personalizado → conhecer a mentoria ou pedir conversa com a equipe.

**O diagnóstico mede as duas frentes da mentoria, cada uma com a própria nota:**

| Frente | Perguntas | Nota | Faixas que o participante vê |
|---|---|---|---|
| Organização do perfil (Patrícia Vianna) | 1 a 7 | 0–14 pontos → % | precisa de atenção (até 40%) · em desenvolvimento (até 75%) · boa base |
| Tráfego pago (Patrícia Penha) | 8 a 11 | 0–8 pontos → % | iniciando (até 40%) · em desenvolvimento (até 75%) · estruturado |
| Interesse em aprender tráfego | 12 | sem nota | só aparece no painel |

O resultado termina com **“Seu próximo passo”**, calculado pelas duas notas (até 75% = precisa):
perfil e tráfego → “primeiro o perfil, depois os anúncios”; só perfil → “organizar o perfil”;
só tráfego → “aprender tráfego pago”; nenhum → “ajustar os detalhes”. Os textos são
acolhedores (sem “fraco”, “ruim” ou “errado”).

**Painel restrito (`/admin`):** login e senha, indicadores, lista de leads com filtros,
status comercial, diagnóstico individual, exportação CSV, autorizações de mensagens,
configurações e controle de administradoras.

## Como está montado

| Parte | Onde | O que faz |
|---|---|---|
| Telas (React + TypeScript + Tailwind) | `src/` | Diagnóstico, resultado, aviso de privacidade e painel |
| Banco de dados (**Netlify Database**, PostgreSQL) | `netlify/database/migrations/` | Tabelas, validação e cálculo da pontuação. Aplicado automaticamente a cada deploy |
| Funções de servidor (**Netlify Functions**) | `netlify/functions/` | `publico` (cadastro, diagnóstico, contato, configurações públicas), `admin` (tudo do painel, exige login) e `retencao` (limpeza diária) |
| Login das administradoras (**Netlify Identity**) | painel do Netlify | Contas, senhas, convites e recuperação de senha |

A pontuação e as recomendações seguem regras fixas (`src/lib/diagnostico.ts`); nenhuma
inteligência artificial ou serviço pago é usado para gerar o resultado.

---

## 1. O que falta ativar no painel do Netlify (uma vez)

O Netlify só permite ligar o login pelo painel, então estes passos são seus:

1. Abra https://app.netlify.com/projects/diagnostico2027-divulgacaoemmaos/identity e
   clique em **Enable Identity**.
2. Em **Registration preferences**, escolha **Invite only** (ninguém cria conta sozinho).
3. Na mesma página do Identity, clique em **Invite users** e coloque o e-mail definido como
   principal. O link do e-mail de convite abre o painel (`/admin`) para você criar a senha.
   Depois disso, entre sempre por `/admin`; se esquecer a senha, use **Esqueci minha senha**.
4. Dentro do painel, aba **Administradoras → Convidar administradora**, convide a Patrícia
   Penha. Ela recebe um e-mail para criar a própria senha.

**Entrar com Google (opcional, recomendado):** na mesma página do Identity, em
**Registration → External providers → Add provider → Google**, deixe as configurações
padrão e salve. O botão “Entrar com Google” aparece sozinho na tela de login do painel.
Só entra quem já foi convidada: a pessoa usa a conta do Google **com o mesmo e-mail do
convite**, e quem não tem convite recebe a mensagem de acesso não liberado. O login com
e-mail e senha continua funcionando.

Quem é administradora principal é definido pela variável **`ADMIN_PRINCIPAIS`**
(*Project configuration → Environment variables*), com um ou mais e-mails separados por
vírgula. Mudou a variável? Faça um novo deploy para valer.

Os e-mails de convite e de senha saem de `no-reply@netlify.com`. Remetente e modelos
próprios exigem plano Pro do Netlify.

---

## 2. Configurações dentro do painel (`/admin` → Configurações)

| Item | Para quê | Obrigatório? |
|---|---|---|
| **Responsável pelos dados** e **e-mail de privacidade** | Aparecem no aviso de privacidade (hoje mostram “a definir”) | Sim, antes de divulgar |
| **Destino do botão “Quero conversar com a equipe”** | WhatsApp oficial (`https://wa.me/55…`) ou página de agendamento | Opcional. Sem ele, o pedido é registrado e a equipe retorna pelo WhatsApp do lead |
| Link da mentoria | Já vem `https://divulgacaoemmaos.netlify.app/` | — |
| Limite de lead qualificado | Padrão 75% | — |
| Retenção | Padrão 24 meses; a limpeza roda sozinha todo dia | — |

Nada foi inventado: não há número de WhatsApp nem link de agenda no código.

---

## 3. Publicar alterações

O projeto foi publicado direto deste repositório (pasta `apps/diagnostico-instagram-2027`).
Para publicações automáticas a cada alteração, conecte o repositório no Netlify:
*Project configuration → Build & deploy → Link repository*, com:

| Campo | Valor |
|---|---|
| Base directory | `apps/diagnostico-instagram-2027` |
| Build command | `npm run build` |
| Publish directory | `apps/diagnostico-instagram-2027/dist` |
| Branch | a branch onde o código estiver |

Ou, com a ferramenta do Netlify no computador: `npx netlify deploy --prod` dentro da pasta.

O banco **Netlify Database** consome créditos do plano do Netlify enquanto está ativo
(o armazenamento é gratuito). Acompanhe em *Team → Usage*.

---

## 4. Rodar e testar no computador

```bash
cd apps/diagnostico-instagram-2027
npm install
npm run dev            # só as telas; sem servidor o app entra em modo demonstração
npx netlify dev        # telas + funções + banco local (o login Identity só funciona no site publicado)

npm test               # regras de pontuação das duas frentes, validação e CSV
npm run test:db        # banco num PostgreSQL local + paridade banco x app (todas as combinações)
npm run test:funcoes   # as funções reais contra um PostgreSQL local (precisa de PostgreSQL 15+)
```

**Modo demonstração:** quando as funções/banco não respondem, o app mostra uma faixa
avisando que **nenhum dado está sendo armazenado**, e o botão de conversar com a equipe
não aparece. No site publicado esse aviso não aparece.

---

## 5. Integrar à página atual da mentoria

1. **Botão ou link** em `divulgacaoemmaos.netlify.app` apontando para o diagnóstico, com
   UTM para saber de onde veio cada lead:

   ```
   https://diagnostico2027-divulgacaoemmaos.netlify.app/?utm_source=site&utm_medium=botao&utm_campaign=diagnostico2027
   ```

2. **Nas redes sociais**, um link por publicação/campanha:

   ```
   ?utm_source=instagram&utm_medium=organic&utm_campaign=diagnostico2027&utm_content=patricia_vianna
   ?utm_source=instagram&utm_medium=organic&utm_campaign=diagnostico2027&utm_content=patricia_penha
   ?utm_source=instagram&utm_medium=stories&utm_campaign=diagnostico2027&utm_content=reels_bio
   ```

   Os parâmetros são guardados desde a chegada até o cadastro e aparecem no painel e no
   CSV (filtro **Origem**).

3. **Endereço próprio (opcional):** em *Domain management*, adicione algo como
   `diagnostico.seudominio.com.br`. Evite colocar o app dentro de um `iframe`: os
   cabeçalhos de segurança bloqueiam isso de propósito.

4. **Contador da página de vendas:** o código da página de vendas fica em
   `apps/pagina-vendas-mentoria/publico/` (o site é publicado arrastando essa pasta, ou pelo deploy
   do Netlify no projeto `divulgacaoemmaos`). No fim do `index.html` há um script pequeno que
   envia para `/api/evento` deste app: visita (1 por aba), clique em “Reservar vaga”
   (Kiwify), clique no WhatsApp e clique no link do diagnóstico. O botão da agência não é
   contado. O servidor só aceita esse domínio exato (`SITE_VENDAS` em
   `netlify/functions/publico.mts`) e só eventos da página “vendas”. Se trocar o domínio da
   página de vendas, atualize `SITE_VENDAS` e publique de novo.

5. **Anúncios:** o app **não** tem Pixel da Meta, Google Analytics nem outro rastreador.
   Ativar algum exige banner de consentimento de cookies e atualização do aviso de
   privacidade.

---

## 6. Como usar o painel

- **Indicadores:** cadastros, diagnósticos concluídos, leads qualificados, pedidos de
  conversa e matrículas, contando cada WhatsApp uma vez e respeitando os filtros.
- **Lead qualificado:** pediu para conversar com a equipe, **ou** ficou com até 75%
  (ajustável) em alguma das frentes, **ou** respondeu que quer aprender tráfego pago.
- **Frente prioritária:** *Perfil + tráfego* (as duas até 75%), *Perfil* (Patrícia Vianna),
  *Tráfego* (Patrícia Penha) ou *Otimização*. Diagnósticos feitos antes das perguntas de
  tráfego seguem a regra antiga (até 75% perfil, acima tráfego).
- **Interesse em tráfego:** filtro e indicador “Querem aprender tráfego”.
- **Acompanhamento** (na ficha do lead): mensagem pronta para o WhatsApp conforme a frente
  prioritária (editável; abrir a conversa muda “Novo” para “Contatado”), **data de retorno**
  e **responsável**. Na lista: filtros “Retornos de hoje e atrasados” e “Meus leads”, e o
  indicador “Retornos para hoje”.
- **Resultados por origem:** quadro com cadastros, diagnósticos, qualificados e matrículas
  por origem e utm_content (ex.: qual Reels trouxe mais).
- **Métricas** (aba visível para todos os níveis), em 7, 30 ou 90 dias:
  - *Página de vendas:* visitas, cliques em “Reservar vaga”, no WhatsApp e no diagnóstico,
    com a taxa sobre as visitas. As compras em si ficam no painel da Kiwify.
  - *Diagnóstico:* visitas → cadastros → diagnósticos → cliques em “Conhecer a mentoria” →
    pedidos de conversa → matrículas.
  - Tabela por origem (utm_source/utm_content) e gráfico dia a dia. Quem chega à página de
    vendas pelo botão do resultado aparece com origem `diagnostico`.
  - Os eventos são anônimos (sem IP nem cookie). O clique só aparece na ficha do lead
    (“Clicou na mentoria”) quando é feito na página do próprio resultado.
- **Parte 3 · Seu momento** (perguntas 13 a 15, opcionais, sem nota): faixa de faturamento
  mensal, quanto investe por mês em divulgação e como prefere resolver (aprender e fazer,
  acompanhamento individual ou que façam por ele). Selo **potencial alto** = fatura R$ 15 mil
  ou mais **e** quer acompanhamento individual ou que façam por ele. Aparece no indicador,
  no filtro “Momento”, na ficha, no CSV e na aba Métricas (“O público pode investir?”).
- **Adicionar lead** (botão na aba Leads; níveis Principal, Administradora e Atendimento): para
  contatos que chegaram por fora do diagnóstico. O lead fica marcado como “cadastro manual”,
  sem diagnóstico, sem ciência do aviso e sem autorização de mensagens (só a própria pessoa
  autoriza). Fica registrado quem cadastrou (`cadastrado_por`, também no histórico e no CSV).
- **Status:** novo → contatado → interessado → reunião solicitada → matriculado. O pedido
  de conversa muda o status sozinho. Cada mudança fica no histórico, com data e autora.
  O status **recusado** marca quem disse não: o banco grava sozinho a data da recusa
  (coluna `recusado_em`, aparece como “recusou em” na lista, no detalhe e no CSV) e a
  apaga se o lead mudar de status depois. Recusados não entram na contagem de retornos.
- **Recadastros:** o mesmo WhatsApp cadastrado de novo fica ligado ao primeiro;
  “Agrupar recadastros” mostra só o mais recente.
- **Autorização de mensagens:** só o próprio empreendedor autoriza (no cadastro). O painel
  apenas **registra a retirada**. Mande mensagens comerciais só para quem autorizou, pelo
  canal escolhido.
- **Exclusão (LGPD):** botão “Excluir dados deste lead” na ficha.
- **Níveis de acesso** (aba **Equipe**; mudanças valem a partir do próximo login da pessoa):

  | Nível | Ver leads e baixar CSV | Status, observações, parar mensagens | Excluir lead, Configurações | Convidar/remover pessoas |
  |---|---|---|---|---|
  | Principal | ✅ | ✅ | ✅ | ✅ |
  | Administradora | ✅ | ✅ | ✅ | ❌ |
  | Atendimento | ✅ | ✅ | ❌ | ❌ |
  | Consulta | ✅ | ❌ | ❌ | ❌ |

  As regras valem no servidor (`netlify/lib/auth.ts`), não só na tela.
- **Dados da equipe:** nome, sobrenome, WhatsApp e e-mail de cada pessoa (no convite e em
  “Editar dados”). Ficam no perfil do login (Netlify Identity), não na base de leads. A
  principal edita os dados de todas; as demais só os próprios. Trocar o e-mail muda o login da
  pessoa e leva junto os leads em que ela é responsável; o e-mail das principais definidas em
  `ADMIN_PRINCIPAIS` e o próprio não mudam por ali.

---

## 7. Segurança

- O navegador nunca fala direto com o banco: tudo passa pelas funções do Netlify, que
  validam os dados. O visitante só consegue cadastrar-se, salvar o **próprio** diagnóstico
  (com um token aleatório recebido no cadastro; o banco guarda só o hash) e pedir contato.
- A **pontuação, a categoria e as prioridades são recalculadas no banco**.
- Todas as rotas do painel exigem login do Netlify Identity com papel de administradora;
  escritas vindas de outros sites são recusadas.
- As credenciais do banco e do Identity ficam só no servidor do Netlify; não há chave
  nenhuma no código nem no navegador.
- Versões de teste (deploy previews) exigem login da equipe Netlify, porque o banco delas é
  uma cópia do de produção.
- Freio contra envio em massa (5 cadastros por WhatsApp por hora) e campo-isca para robôs.
- Os registros das funções não gravam dados pessoais.
- O CSV neutraliza fórmulas e só sai do painel com login.
- O link “Compartilhar resultado” leva só as 11 respostas com nota (sem o interesse e sem
  dados pessoais). Links antigos, com 7 respostas, continuam abrindo.
- O “PDF” sai pela impressão do navegador, com layout próprio sem dados pessoais.

---

## 8. Divulgação

Roteiros de Reels com a chamada para o diagnóstico (um para cada mentora) estão em
[`roteiros-reels.md`](roteiros-reels.md).

---

## 9. Onde mexer

| Quero mudar… | Arquivo |
|---|---|
| Perguntas, recomendações, textos dos resultados e do “próximo passo” | `src/lib/diagnostico.ts` (se mudar pontuação ou identificadores, crie uma **nova** migração ajustando `perguntas`/`_calcular_frente`/`_frente_prioritaria`; `npm run test:db` acusa diferenças) |
| Textos da página inicial | `src/pages/Inicio.tsx` |
| Cadastro e aviso | `src/pages/Cadastro.tsx` |
| Página da mentoria / mentoras | `src/pages/Conversao.tsx` |
| Aviso de privacidade | `src/pages/Privacidade.tsx` (mudou o texto? atualize `VERSAO_AVISO` em `src/lib/api.ts`) |
| Cores e fontes | `src/index.css` |
| Banco | **nunca** edite uma migração já aplicada; crie outra pasta em `netlify/database/migrations/` com prefixo de data maior |
