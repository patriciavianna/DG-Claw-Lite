-- =====================================================================
-- Diagnóstico Instagram 2027 — cadastro de empreendedores e painel de leads
-- Mentoria Divulgação em Mãos
--
-- Modelo de segurança
--   * Visitantes (papel "anon") NÃO leem nenhuma tabela de leads.
--     Eles só podem chamar três funções: registrar_lead, salvar_diagnostico
--     e solicitar_reuniao. As duas últimas exigem o token secreto devolvido
--     no cadastro, guardado apenas no navegador de quem se cadastrou.
--   * Só quem está na tabela "administradores" (usuário do Supabase Auth)
--     lê e altera leads. Criar conta no Auth sozinho não dá acesso a nada.
--   * O cadastro de administradores é feito pela Edge Function
--     "admin-usuarios" (chave service_role fica só no servidor).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------
create type public.status_comercial as enum (
  'novo', 'contatado', 'interessado', 'reuniao_solicitada', 'matriculado'
);

create type public.papel_admin as enum ('owner', 'admin');

-- ---------------------------------------------------------------------
-- Administradores
-- ---------------------------------------------------------------------
create table public.administradores (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  email       text not null,
  nome        text,
  papel       public.papel_admin not null default 'admin',
  criado_em   timestamptz not null default now(),
  criado_por  uuid references auth.users (id) on delete set null
);

comment on table public.administradores is
  'Quem pode acessar o painel /admin. owner também gerencia outros administradores.';

create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (select 1 from public.administradores where user_id = auth.uid());
$$;

create or replace function public.is_owner()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.administradores
    where user_id = auth.uid() and papel = 'owner'
  );
$$;

-- ---------------------------------------------------------------------
-- Configurações editáveis pelo painel (links, limites, dados do aviso)
-- ---------------------------------------------------------------------
create table public.configuracoes (
  chave          text primary key,
  valor          text not null default '',
  descricao      text,
  publica        boolean not null default true,
  atualizado_em  timestamptz not null default now(),
  atualizado_por uuid references auth.users (id) on delete set null,
  constraint configuracoes_link_https check (
    chave not like 'link\_%' or valor = '' or valor ~ '^https://[^\s<>"]+$'
  ),
  constraint configuracoes_tamanho check (char_length(valor) <= 2000)
);

insert into public.configuracoes (chave, valor, descricao, publica) values
  ('link_agendamento', '', 'Destino do botão "Escolher horário" após pedir reunião (Calendly, Google Agenda etc.). Vazio = só registra o pedido.', true),
  ('link_mentoria', '', 'Página de apresentação da mentoria Divulgação em Mãos. Vazio = botão oculto.', true),
  ('limite_qualificado', '70', 'Pontuação (0–100) abaixo da qual um diagnóstico concluído conta como lead qualificado.', true),
  ('controlador_nome', '', 'Nome (pessoa ou empresa) responsável pelos dados, exibido na política de privacidade.', true),
  ('contato_privacidade', '', 'E-mail para pedidos sobre dados pessoais (acesso, correção, exclusão).', true);

-- ---------------------------------------------------------------------
-- Leads (cadastro do empreendedor)
-- ---------------------------------------------------------------------
create table public.leads (
  id                       uuid primary key default gen_random_uuid(),
  nome                     text not null check (char_length(nome) between 3 and 120),
  whatsapp                 text not null check (whatsapp ~ '^\+[1-9][0-9]{9,14}$'),
  instagram                text not null check (instagram ~ '^[a-z0-9._]{1,30}$'),
  email                    text check (
                             email is null or (
                               char_length(email) <= 254
                               and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
                             )
                           ),
  negocio                  text check (negocio is null or char_length(negocio) <= 120),

  -- Ciência do aviso de privacidade (obrigatória) e autorização comercial (opcional)
  aviso_privacidade_em     timestamptz not null,
  versao_aviso             text not null check (char_length(versao_aviso) <= 40),
  autoriza_mensagens       boolean not null default false,
  autoriza_mensagens_em    timestamptz,

  -- Origem da campanha
  utm_source               text check (char_length(utm_source)   <= 100),
  utm_medium               text check (char_length(utm_medium)   <= 100),
  utm_campaign             text check (char_length(utm_campaign) <= 150),
  utm_content              text check (char_length(utm_content)  <= 150),
  referrer                 text check (char_length(referrer)     <= 300),

  -- Gestão comercial
  status                   public.status_comercial not null default 'novo',
  observacoes              text check (char_length(observacoes) <= 5000),
  reuniao_solicitada_em    timestamptz,

  -- Hash do token entregue ao navegador do empreendedor (o token em si não é guardado)
  token_hash               text not null,

  criado_em                timestamptz not null default now(),
  atualizado_em            timestamptz not null default now()
);

create index leads_criado_em_idx on public.leads (criado_em desc);
create index leads_whatsapp_idx  on public.leads (whatsapp);
create index leads_instagram_idx on public.leads (instagram);

-- ---------------------------------------------------------------------
-- Diagnósticos (um por lead; refazer substitui)
-- ---------------------------------------------------------------------
create table public.diagnosticos (
  id             uuid primary key default gen_random_uuid(),
  lead_id        uuid not null unique references public.leads (id) on delete cascade,
  respostas      jsonb not null,           -- [{"pergunta": "bio", "valor": 0..3}, ...]
  pontos         int  not null check (pontos >= 0),
  pontuacao      int  not null check (pontuacao between 0 and 100),
  nivel          text not null check (char_length(nivel) <= 80),
  frente         text not null check (frente in ('organizacao', 'anuncios', 'ambas', 'manutencao')),
  recomendacoes  jsonb not null default '[]'::jsonb,
  concluido_em   timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Histórico de mudanças de status
-- ---------------------------------------------------------------------
create table public.historico_status (
  id           bigint generated always as identity primary key,
  lead_id      uuid not null references public.leads (id) on delete cascade,
  de           public.status_comercial,
  para         public.status_comercial not null,
  alterado_por uuid references auth.users (id) on delete set null,
  alterado_em  timestamptz not null default now()
);

create index historico_status_lead_idx on public.historico_status (lead_id, alterado_em desc);

create or replace function public.tg_leads_atualizacao()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  new.atualizado_em := now();
  if new.status is distinct from old.status then
    insert into public.historico_status (lead_id, de, para, alterado_por)
    values (new.id, old.status, new.status, auth.uid());
  end if;
  return new;
end;
$$;

create trigger leads_atualizacao
  before update on public.leads
  for each row execute function public.tg_leads_atualizacao();

create or replace function public.tg_config_atualizacao()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.atualizado_em := now();
  new.atualizado_por := auth.uid();
  return new;
end;
$$;

create trigger configuracoes_atualizacao
  before update on public.configuracoes
  for each row execute function public.tg_config_atualizacao();

-- ---------------------------------------------------------------------
-- Visão consolidada para o painel (respeita as permissões de quem consulta)
-- ---------------------------------------------------------------------
create or replace view public.vw_leads
with (security_invoker = true)
as
select
  l.id, l.nome, l.whatsapp, l.instagram, l.email, l.negocio,
  l.aviso_privacidade_em, l.versao_aviso,
  l.autoriza_mensagens, l.autoriza_mensagens_em,
  l.utm_source, l.utm_medium, l.utm_campaign, l.utm_content, l.referrer,
  coalesce(nullif(l.utm_source, ''), 'direto') as origem,
  l.status, l.observacoes, l.reuniao_solicitada_em,
  l.criado_em, l.atualizado_em,
  d.respostas, d.pontos, d.pontuacao, d.nivel, d.frente, d.recomendacoes, d.concluido_em,
  (d.id is not null) as diagnostico_concluido,
  (
    l.reuniao_solicitada_em is not null
    or (
      d.id is not null
      and d.pontuacao < coalesce(
        (select nullif(c.valor, '')::int from public.configuracoes c
          where c.chave = 'limite_qualificado' and c.valor ~ '^[0-9]{1,3}$'),
        70)
    )
  ) as qualificado,
  (select count(*) from public.leads l2 where l2.whatsapp = l.whatsapp) as cadastros_mesmo_whatsapp
from public.leads l
left join public.diagnosticos d on d.lead_id = l.id;

-- ---------------------------------------------------------------------
-- Funções públicas (as únicas portas de entrada do visitante)
-- ---------------------------------------------------------------------
create or replace function public._hash_token(p_token text)
returns text
language sql immutable
set search_path = public
as $$
  select encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
$$;

create or replace function public._limpa(p text, p_max int)
returns text
language sql immutable
set search_path = public
as $$
  select nullif(left(btrim(regexp_replace(coalesce(p, ''), '[[:cntrl:]]', '', 'g')), p_max), '');
$$;

create or replace function public.registrar_lead(
  p_nome                text,
  p_whatsapp            text,
  p_instagram           text,
  p_email               text    default null,
  p_negocio             text    default null,
  p_aceite_aviso        boolean default false,
  p_versao_aviso        text    default null,
  p_autoriza_mensagens  boolean default false,
  p_origem              jsonb   default '{}'::jsonb
)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_nome      text := public._limpa(regexp_replace(coalesce(p_nome, ''), '\s+', ' ', 'g'), 120);
  v_whatsapp  text := '+' || regexp_replace(coalesce(p_whatsapp, ''), '[^0-9]', '', 'g');
  v_instagram text := lower(regexp_replace(btrim(coalesce(p_instagram, '')), '^@+', ''));
  v_email     text := lower(public._limpa(p_email, 254));
  v_negocio   text := public._limpa(p_negocio, 120);
  v_token     text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  v_recentes  int;
  v_id        uuid;
  v_origem    jsonb := case when jsonb_typeof(p_origem) = 'object' then p_origem else '{}'::jsonb end;
begin
  if coalesce(p_aceite_aviso, false) is not true then
    raise exception 'É preciso confirmar a leitura do aviso de privacidade.' using errcode = '22023';
  end if;
  if v_nome is null or v_nome !~ '\S+\s+\S+' then
    raise exception 'Informe o nome completo.' using errcode = '22023';
  end if;
  if v_whatsapp !~ '^\+[1-9][0-9]{9,14}$' then
    raise exception 'WhatsApp inválido. Use DDI + DDD + número.' using errcode = '22023';
  end if;
  if v_instagram !~ '^[a-z0-9._]{1,30}$' then
    raise exception 'Instagram inválido.' using errcode = '22023';
  end if;
  if v_email is not null and v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'E-mail inválido.' using errcode = '22023';
  end if;

  -- Freio contra envio em massa: até 5 cadastros por WhatsApp por hora
  select count(*) into v_recentes
  from public.leads
  where whatsapp = v_whatsapp and criado_em > now() - interval '1 hour';
  if v_recentes >= 5 then
    raise exception 'Muitos cadastros com este WhatsApp. Tente novamente mais tarde.' using errcode = '54000';
  end if;

  insert into public.leads (
    nome, whatsapp, instagram, email, negocio,
    aviso_privacidade_em, versao_aviso,
    autoriza_mensagens, autoriza_mensagens_em,
    utm_source, utm_medium, utm_campaign, utm_content, referrer,
    token_hash
  ) values (
    v_nome, v_whatsapp, v_instagram, v_email, v_negocio,
    now(), coalesce(public._limpa(p_versao_aviso, 40), 'desconhecida'),
    coalesce(p_autoriza_mensagens, false),
    case when coalesce(p_autoriza_mensagens, false) then now() end,
    public._limpa(v_origem ->> 'utm_source', 100),
    public._limpa(v_origem ->> 'utm_medium', 100),
    public._limpa(v_origem ->> 'utm_campaign', 150),
    public._limpa(v_origem ->> 'utm_content', 150),
    public._limpa(v_origem ->> 'referrer', 300),
    public._hash_token(v_token)
  )
  returning id into v_id;

  return jsonb_build_object('id', v_id, 'token', v_token);
end;
$$;

create or replace function public._confere_token(p_lead_id uuid, p_token text)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.leads
    where id = p_lead_id
      and p_token is not null
      and token_hash = public._hash_token(p_token)
  );
$$;

create or replace function public.salvar_diagnostico(
  p_lead_id       uuid,
  p_token         text,
  p_respostas     jsonb,
  p_nivel         text,
  p_frente        text,
  p_recomendacoes jsonb
)
returns int
language plpgsql security definer
set search_path = public
as $$
declare
  v_qtd       int;
  v_pontos    int;
  v_max       int;
  v_pontuacao int;
begin
  if not public._confere_token(p_lead_id, p_token) then
    raise exception 'Cadastro não encontrado.' using errcode = '42501';
  end if;

  if jsonb_typeof(p_respostas) <> 'array' then
    raise exception 'Respostas inválidas.' using errcode = '22023';
  end if;

  v_qtd := jsonb_array_length(p_respostas);
  if v_qtd < 1 or v_qtd > 30 then
    raise exception 'Respostas inválidas.' using errcode = '22023';
  end if;

  -- Cada resposta vale de 0 a 3; a pontuação é recalculada aqui, não aceita do navegador
  if exists (
    select 1 from jsonb_array_elements(p_respostas) r
    where jsonb_typeof(r) <> 'object'
       or jsonb_typeof(r -> 'valor') <> 'number'
       or (r ->> 'valor') !~ '^[0-3]$'
       or coalesce(r ->> 'pergunta', '') !~ '^[a-z_]{1,40}$'
  ) then
    raise exception 'Respostas inválidas.' using errcode = '22023';
  end if;

  select sum((r ->> 'valor')::int) into v_pontos from jsonb_array_elements(p_respostas) r;
  v_max := v_qtd * 3;
  v_pontuacao := round(v_pontos * 100.0 / v_max);

  if jsonb_typeof(coalesce(p_recomendacoes, '[]'::jsonb)) <> 'array'
     or octet_length(coalesce(p_recomendacoes, '[]'::jsonb)::text) > 20000 then
    raise exception 'Recomendações inválidas.' using errcode = '22023';
  end if;

  insert into public.diagnosticos (lead_id, respostas, pontos, pontuacao, nivel, frente, recomendacoes)
  values (
    p_lead_id, p_respostas, v_pontos, v_pontuacao,
    coalesce(public._limpa(p_nivel, 80), '—'),
    case when p_frente in ('organizacao', 'anuncios', 'ambas', 'manutencao') then p_frente else 'ambas' end,
    coalesce(p_recomendacoes, '[]'::jsonb)
  )
  on conflict (lead_id) do update set
    respostas     = excluded.respostas,
    pontos        = excluded.pontos,
    pontuacao     = excluded.pontuacao,
    nivel         = excluded.nivel,
    frente        = excluded.frente,
    recomendacoes = excluded.recomendacoes,
    concluido_em  = now();

  return v_pontuacao;
end;
$$;

create or replace function public.solicitar_reuniao(p_lead_id uuid, p_token text)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  if not public._confere_token(p_lead_id, p_token) then
    raise exception 'Cadastro não encontrado.' using errcode = '42501';
  end if;

  update public.leads
  set reuniao_solicitada_em = coalesce(reuniao_solicitada_em, now()),
      status = case
                 when status in ('novo', 'contatado', 'interessado') then 'reuniao_solicitada'::public.status_comercial
                 else status
               end
  where id = p_lead_id;
end;
$$;

-- ---------------------------------------------------------------------
-- Permissões
-- ---------------------------------------------------------------------
alter table public.administradores  enable row level security;
alter table public.configuracoes    enable row level security;
alter table public.leads            enable row level security;
alter table public.diagnosticos     enable row level security;
alter table public.historico_status enable row level security;

-- Tira tudo e devolve só o necessário
revoke all on public.administradores, public.configuracoes, public.leads,
              public.diagnosticos, public.historico_status, public.vw_leads
  from anon, authenticated, public;

-- Visitante: só lê configurações públicas (links e textos do aviso)
grant select on public.configuracoes to anon, authenticated;
create policy configuracoes_leitura_publica on public.configuracoes
  for select to anon, authenticated
  using (publica or public.is_admin());

grant update (valor) on public.configuracoes to authenticated;
create policy configuracoes_edicao_admin on public.configuracoes
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Leads: somente administradores. token_hash nunca é exposto.
grant select (
  id, nome, whatsapp, instagram, email, negocio,
  aviso_privacidade_em, versao_aviso, autoriza_mensagens, autoriza_mensagens_em,
  utm_source, utm_medium, utm_campaign, utm_content, referrer,
  status, observacoes, reuniao_solicitada_em, criado_em, atualizado_em
) on public.leads to authenticated;
grant update (status, observacoes) on public.leads to authenticated;
grant delete on public.leads to authenticated;

create policy leads_leitura_admin on public.leads
  for select to authenticated using (public.is_admin());
create policy leads_edicao_admin on public.leads
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy leads_exclusao_admin on public.leads
  for delete to authenticated using (public.is_admin());

grant select on public.diagnosticos to authenticated;
create policy diagnosticos_leitura_admin on public.diagnosticos
  for select to authenticated using (public.is_admin());

grant select on public.historico_status to authenticated;
create policy historico_leitura_admin on public.historico_status
  for select to authenticated using (public.is_admin());

grant select on public.vw_leads to authenticated;

-- Lista de administradores: visível para administradores; alterações só pela Edge Function
grant select on public.administradores to authenticated;
create policy administradores_leitura on public.administradores
  for select to authenticated using (public.is_admin());

-- Funções: ninguém executa por padrão; liberamos apenas as portas de entrada
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public.registrar_lead(text, text, text, text, text, boolean, text, boolean, jsonb) to anon, authenticated;
grant execute on function public.salvar_diagnostico(uuid, text, jsonb, text, text, jsonb) to anon, authenticated;
grant execute on function public.solicitar_reuniao(uuid, text) to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.is_owner() to authenticated;
