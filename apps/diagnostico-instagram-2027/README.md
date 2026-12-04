# Diagnóstico Instagram 2027 — Divulgação em Mãos

Aplicativo web de diagnóstico e captação de leads da mentoria **Divulgação em Mãos**
(Patrícia Vianna e Patrícia Penha).

**Fluxo público:** página inicial → cadastro (sem senha) → sete perguntas → resultado
personalizado → conhecer a mentoria ou pedir conversa com a equipe.

**Painel restrito (`/admin`):** login e senha, indicadores, lista de leads com filtros,
status comercial, diagnóstico individual, exportação CSV, autorizações de mensagens,
configurações e controle de administradoras.

Tecnologia: React + TypeScript + Tailwind CSS (Vite), Supabase (banco, Auth e uma Edge
Function). Nenhuma inteligência artificial ou serviço pago é usado para gerar o resultado:
a pontuação e as recomendações seguem regras fixas, em `src/lib/diagnostico.ts`.

---

## 1. Rodar no computador

Requisito: Node.js 20 ou mais recente.

```bash
cd apps/diagnostico-instagram-2027
npm install
npm run dev        # abre em http://localhost:5173
```

Sem as variáveis do Supabase, o app roda em **modo demonstração**: funciona por inteiro,
mas mostra uma faixa avisando que **nenhum dado está sendo armazenado**, e o botão de
conversar com a equipe não aparece.

Testes:

```bash
npm test           # regras de pontuação, validação e CSV (todas as 2.187 combinações)
npm run test:db    # banco + permissões num PostgreSQL local (precisa de PostgreSQL 15+)
```

O `test:db` confere, entre outras coisas, que um visitante não consegue ler nenhum lead,
que um usuário logado que não é administrador também não, que o painel não consegue
"forjar" uma autorização de mensagens e que o cálculo do banco é idêntico ao do app.

---

## 2. Configurar o Supabase (uma vez)

1. Crie um projeto em <https://supabase.com> (o plano gratuito atende para começar).
   Escolha a região **South America (São Paulo)**.
2. **Banco:** em *SQL Editor*, cole e execute todo o arquivo
   `supabase/migrations/20261204000000_diagnostico_leads.sql`.
   (Ou, com a CLI: `supabase link` e `supabase db push`.)
3. **Auth → Sign In / Providers → Email:**
   - **desligue "Allow new users to sign up"** (ninguém cria conta sozinho; as contas
     são criadas por convite). Mesmo que alguém crie, não veria nada: o acesso depende da
     tabela `administradores`.
   - mantenha "Confirm email" ligado.
4. **Auth → URL Configuration:**
   - *Site URL*: o endereço publicado do app (ex.: `https://diagnostico.seudominio.com.br`).
   - *Redirect URLs*: adicione `https://SEU-ENDERECO/admin` (e `http://localhost:5173/admin`
     para testes). É para onde levam os links de convite e de recuperação de senha.
5. **Auth → SMTP Settings (recomendado):** configure um remetente próprio (Resend, Brevo,
   Amazon SES etc.). O envio padrão do Supabase tem limite baixo de e-mails por hora e
   serve só para testes.
6. **Edge Function de administradoras** (convidar, alterar e remover acessos):

   ```bash
   npm install -g supabase          # ou: npx supabase ...
   supabase login
   supabase link --project-ref SEU_PROJECT_REF
   supabase functions deploy admin-usuarios
   # opcional, restringe quem pode chamar a função pelo navegador:
   supabase secrets set ADMIN_ALLOWED_ORIGINS=https://SEU-ENDERECO
   ```

   A chave `service_role` é fornecida automaticamente à função pelo Supabase, **no
   servidor**. Ela não aparece no código nem no navegador.

7. **Primeira administradora principal.** Em *Authentication → Users → Add user →
   Send invitation*, convide o seu e-mail. Depois, no *SQL Editor*:

   ```sql
   insert into public.administradores (user_id, email, nome, papel)
   select id, email, 'Patrícia Vianna', 'owner'
   from auth.users where email = 'SEU-EMAIL-AQUI';
   ```

   Abra o link do convite, crie sua senha e entre em `/admin`. A partir daí, convide a
   Patrícia Penha pelo próprio painel (aba **Administradoras**).

8. **Retenção automática (recomendado).** Em *Database → Extensions*, ative `pg_cron` e
   execute:

   ```sql
   select cron.schedule('retencao-leads', '17 3 * * *', $$ select public.aplicar_retencao(); $$);
   ```

   Todo dia, às 3h17 (UTC), são apagados os cadastros mais antigos que o prazo definido em
   *Configurações → Retenção* (24 meses por padrão), exceto matrículas. O painel também
   tem o botão "Aplicar retenção agora".

---

## 3. Publicar (Netlify ou Vercel)

O projeto já tem `netlify.toml` e `vercel.json` (rotas da aplicação, `/admin` fora dos
buscadores e cabeçalhos de segurança).

**Netlify:** *Add new site → Import from Git*, escolha o repositório e defina:

| Campo | Valor |
|---|---|
| Base directory | `apps/diagnostico-instagram-2027` |
| Build command | `npm run build` |
| Publish directory | `apps/diagnostico-instagram-2027/dist` |

Em *Site configuration → Environment variables*, cadastre:

| Variável | Valor |
|---|---|
| `VITE_SUPABASE_URL` | *Project Settings → API → Project URL* |
| `VITE_SUPABASE_ANON_KEY` | *Project Settings → API → anon / publishable key* |
| `VITE_URL_PUBLICA` | (opcional) endereço final do app, usado no link de compartilhamento |

**Vercel:** *New Project*, *Root Directory* = `apps/diagnostico-instagram-2027`, mesmas
variáveis.

> A chave **anon/publishable** é pública por natureza e pode ir para o navegador: quem
> protege os dados são as políticas do banco. **Nunca** coloque a chave `service_role` /
> `secret` nessas variáveis.

---

## 4. Configurações externas necessárias (checklist)

| Item | Onde | Obrigatório? |
|---|---|---|
| Projeto Supabase + migração executada | Supabase | Sim, para armazenar leads |
| Cadastro público desligado, Site URL e Redirect URLs | Supabase → Auth | Sim |
| Edge Function `admin-usuarios` publicada | Supabase CLI | Sim, para gerenciar administradoras pelo painel |
| Primeira administradora principal (SQL do passo 7) | Supabase | Sim |
| `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` | Netlify/Vercel | Sim |
| SMTP próprio | Supabase → Auth | Recomendado |
| `pg_cron` com a rotina de retenção | Supabase | Recomendado |
| **Responsável pelos dados** e **e-mail de privacidade** | Painel → Configurações | Sim, antes de divulgar (aparecem no aviso de privacidade) |
| **Destino do botão "Quero conversar com a equipe"** (WhatsApp oficial `https://wa.me/55…` ou página de agendamento) | Painel → Configurações | Opcional. Sem ele, o pedido é registrado e a equipe retorna pelo WhatsApp do lead |
| Domínio próprio (ex.: `diagnostico.seudominio.com.br`) | Netlify/Vercel | Opcional |
| Revisão jurídica do aviso de privacidade | — | Recomendado |

Nada foi inventado: não há número de WhatsApp nem link de agenda no código. O link da
mentoria vem preenchido com `https://divulgacaoemmaos.netlify.app/` e pode ser trocado no
painel.

---

## 5. Integrar à página atual da mentoria

1. **Botão ou link** na página `divulgacaoemmaos.netlify.app` apontando para o app, com
   UTM para saber de onde veio cada lead:

   ```
   https://SEU-ENDERECO/?utm_source=site&utm_medium=botao&utm_campaign=diagnostico2027
   ```

2. **Nas redes sociais**, use um link por publicação/campanha, por exemplo:

   ```
   ?utm_source=instagram&utm_medium=organic&utm_campaign=diagnostico2027&utm_content=patricia_vianna
   ?utm_source=instagram&utm_medium=organic&utm_campaign=diagnostico2027&utm_content=patricia_penha
   ?utm_source=instagram&utm_medium=stories&utm_campaign=diagnostico2027&utm_content=reels_bio
   ```

   Os parâmetros são guardados desde a chegada até o cadastro (mesmo que a pessoa navegue
   pelo app) e aparecem no painel e no CSV, no filtro **Origem**.

3. **Endereço:** o ideal é um subdomínio próprio (ex.: `diagnostico.divulgacaoemmaos.com.br`)
   apontando para o Netlify/Vercel. Evite colocar o app dentro de um `iframe`: os
   cabeçalhos de segurança bloqueiam isso de propósito (proteção contra clickjacking) e,
   no celular, a experiência fica pior.

4. **Anúncios:** o app **não** tem Pixel da Meta, Google Analytics nem outro rastreador.
   Se quiserem medir conversões de anúncios, isso precisa de banner de consentimento de
   cookies e atualização do aviso de privacidade antes de ser ativado.

---

## 6. Como usar o painel

- **Indicadores:** cadastros, diagnósticos concluídos, leads qualificados, pedidos de
  conversa e matrículas. Contam cada WhatsApp uma vez e respeitam os filtros.
- **Lead qualificado:** concluiu o diagnóstico com até 75% (tem o que melhorar; o limite é
  ajustável em Configurações) **ou** pediu para conversar com a equipe.
- **Abordagem sugerida:** até 75% → *Organização do perfil (Patrícia Vianna)*; acima de
  75% → *Tráfego pago (Patrícia Penha)*. Serve de ponto de partida para a conversa.
- **Status:** novo → contatado → interessado → reunião solicitada → matriculado. Quando a
  pessoa clica em "Quero conversar com a equipe", o status muda sozinho para *reunião
  solicitada*. Cada mudança fica no histórico do lead, com data e autora.
- **Recadastros:** se o mesmo WhatsApp se cadastrar de novo, o novo registro fica ligado
  ao primeiro. "Agrupar recadastros" mostra só o mais recente. O cadastro antigo nunca é
  reaproveitado, para que ninguém consiga ver ou alterar o diagnóstico de outra pessoa
  digitando o número dela.
- **Autorização de mensagens:** só o próprio empreendedor autoriza (no cadastro). O painel
  pode apenas **registrar a retirada** ("Registrar pedido para parar mensagens"),
  com data. Mande mensagens comerciais somente para quem tem "autoriza mensagens", e pelo
  canal escolhido.
- **Exclusão (LGPD):** botão "Excluir dados deste lead" na ficha individual.

---

## 7. Segurança: como está feito

- O visitante não lê nenhuma tabela de leads. Ele só pode chamar três funções do banco:
  `registrar_lead`, `salvar_diagnostico` e `solicitar_contato`. As duas últimas exigem um
  token aleatório entregue no cadastro e guardado só na aba do navegador da pessoa (o banco
  guarda apenas o hash).
- Todos os dados são validados **no servidor** (nome, WhatsApp com DDI, Instagram, e-mail,
  respostas de 0 a 2). A **pontuação, a categoria e as prioridades são recalculadas no
  banco**: o navegador não decide o que fica gravado.
- Políticas de segurança por linha (RLS) em todas as tabelas: só quem está em
  `administradores` lê e altera leads. Ter conta no Auth não basta.
- Freio contra envio em massa (até 5 cadastros por WhatsApp por hora) e campo-isca para
  robôs.
- Links configuráveis só aceitam `https://`.
- O CSV neutraliza fórmulas (proteção contra "CSV injection") e só pode ser gerado dentro
  do painel, com login.
- O link "Compartilhar resultado" carrega apenas as 7 respostas (ex.: `/resultado?r=2101201`),
  sem nome, telefone, e-mail ou Instagram.
- O "PDF" é gerado pela impressão do navegador (*Baixar PDF → Salvar como PDF*), com um
  layout próprio que traz só a pontuação, as prioridades e o checklist, sem dados pessoais.

---

## 8. Onde mexer

| Quero mudar… | Arquivo |
|---|---|
| Perguntas, opções, recomendações, textos dos resultados | `src/lib/diagnostico.ts` (se mudar a pontuação ou os identificadores, ajuste também a tabela `perguntas` e `calcular_diagnostico` no SQL; `npm run test:db` acusa diferenças) |
| Textos da página inicial | `src/pages/Inicio.tsx` |
| Formulário e aviso do cadastro | `src/pages/Cadastro.tsx` |
| Página da mentoria / mentoras | `src/pages/Conversao.tsx` |
| Aviso de privacidade | `src/pages/Privacidade.tsx` (se mudar o texto, atualize `VERSAO_AVISO` em `src/lib/api.ts`) |
| Cores e fontes | `src/index.css` |
| Banco e permissões | `supabase/migrations/` |
