-- =====================================================================
-- Diagnóstico Instagram 2027 — cadastro de empreendedores e painel de leads
-- Mentoria Divulgação em Mãos (Patrícia Vianna e Patrícia Penha)
--
-- Modelo de segurança
--   * Visitantes (papel "anon") NÃO leem nenhuma tabela de leads.
--     Eles só chamam três funções: registrar_lead, salvar_diagnostico e
--     solicitar_contato. As duas últimas exigem o token secreto devolvido no
--     cadastro, que fica apenas no navegador de quem se cadastrou.
--   * A pontuação, a categoria e as prioridades são calculadas AQUI, no
--     servidor, a partir das respostas. O navegador não decide o resultado
--     que fica gravado.
--   * Só quem está na tabela "administradores" lê e altera leads. Ter uma
--     conta no Supabase Auth, sozinho, não dá acesso a nada.
--   * Administradores são cadastrados pela Edge Function "admin-usuarios"
--     (a chave service_role fica só no servidor do Supabase).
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
  'Quem pode acessar o painel /admin. "owner" também gerencia outros administradores.';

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
-- Configurações editáveis pelo painel
-- ---------------------------------------------------------------------
create table public.configuracoes (
  chave          text primary key,
  valor          text not null default '',
  descricao      text,
  publica        boolean not null default true,
  atualizado_em  timestamptz not null default now(),
  atualizado_por uuid references auth.users (id) on delete set null,
  constraint configuracoes_link_https check (
    chave not like 'link\_%' or valor = '' or valor ~ '^https://[^\s<>"'']+$'
  ),
  constraint configuracoes_numero check (
    chave not in ('limite_qualificado', 'retencao_meses') or valor ~ '^[0-9]{1,3}$'
  ),
  constraint configuracoes_tamanho check (char_length(valor) <= 2000)
);

insert into public.configuracoes (chave, valor, descricao, publica) values
  ('link_mentoria', 'https://divulgacaoemmaos.netlify.app/',
   'Destino do botão "QUERO CONHECER A MENTORIA".', true),
  ('link_contato', '',
   'Destino oficial do botão "QUERO CONVERSAR COM A EQUIPE" (WhatsApp oficial em https://wa.me/..., Calendly, Google Agenda etc.). Vazio = o pedido é registrado e a equipe retorna pelo WhatsApp informado.', true),
  ('controlador_nome', '',
   'Nome (pessoa ou empresa) responsável pelos dados pessoais, exibido no aviso de privacidade.', true),
  ('contato_privacidade', '',
   'E-mail para pedidos sobre dados pessoais (acesso, correção, exclusão, parar mensagens).', true),
  ('limite_qualificado', '75',
   'Percentual máximo para um diagnóstico concluído contar como lead qualificado (quem tem mais a melhorar). Pedidos de contato sempre contam.', false),
  ('retencao_meses', '24',
   'Meses que um cadastro é mantido. Depois disso, a rotina de retenção apaga leads que não viraram matrícula. Aparece no aviso de privacidade.', true);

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
  negocio                  text check (negocio  is null or char_length(negocio)  <= 120),
  segmento                 text check (segmento is null or char_length(segmento) <= 120),

  -- Recadastro com o mesmo WhatsApp aponta para o primeiro cadastro
  cadastro_original_id     uuid references public.leads (id) on delete set null,

  -- Ciência do aviso de privacidade (obrigatória para fazer o diagnóstico)
  aviso_privacidade_em     timestamptz not null,
  versao_aviso             text not null check (char_length(versao_aviso) <= 40),

  -- Autorização de comunicações comerciais (opcional, separada, por canal)
  autoriza_mensagens       boolean not null default false,
  canal_whatsapp           boolean not null default false,
  canal_email              boolean not null default false,
  autoriza_mensagens_em    timestamptz,
  mensagens_revogadas_em   timestamptz,
  constraint leads_canais_coerentes check (
    (autoriza_mensagens and (canal_whatsapp or canal_email))
    or (not autoriza_mensagens and not canal_whatsapp and not canal_email)
  ),
  constraint leads_canal_email_exige_email check (not canal_email or email is not null),

  -- Origem da campanha (parâmetros UTM preservados desde a chegada)
  utm_source               text check (char_length(utm_source)   <= 100),
  utm_medium               text check (char_length(utm_medium)   <= 100),
  utm_campaign             text check (char_length(utm_campaign) <= 150),
  utm_content              text check (char_length(utm_content)  <= 150),
  utm_term                 text check (char_length(utm_term)     <= 150),
  referrer                 text check (char_length(referrer)     <= 300),

  -- Gestão comercial
  status                   public.status_comercial not null default 'novo',
  observacoes              text check (char_length(observacoes) <= 5000),
  contato_solicitado_em    timestamptz,

  -- Hash do token entregue ao navegador do empreendedor (o token não é guardado)
  token_hash               text not null,

  criado_em                timestamptz not null default now(),
  atualizado_em            timestamptz not null default now()
);

create index leads_criado_em_idx on public.leads (criado_em desc);
create index leads_whatsapp_idx  on public.leads (whatsapp);
create index leads_instagram_idx on public.leads (instagram);

-- ---------------------------------------------------------------------
-- Perguntas (identificadores e ordem de desempate das prioridades)
-- Os textos ficam no aplicativo (src/lib/diagnostico.ts).
-- ---------------------------------------------------------------------
create table public.perguntas (
  id                 text primary key,
  ordem              int  not null unique,     -- ordem em que aparece no diagnóstico
  ordem_prioridade   int  not null unique,     -- desempate: menor = mais prioritária
  titulo             text not null
);

insert into public.perguntas (id, ordem, ordem_prioridade, titulo) values
  ('oferta',    1, 2, 'Clareza da oferta'),
  ('bio',       2, 3, 'Bio estratégica'),
  ('destaques', 3, 5, 'Destaques e posts fixados'),
  ('conteudo',  4, 6, 'Conteúdo estratégico'),
  ('confianca', 5, 4, 'Confiança'),
  ('conversao', 6, 1, 'Caminho de conversão'),
  ('ia',        7, 7, 'Planejamento e IA');

-- ---------------------------------------------------------------------
-- Diagnósticos (um por lead; refazer substitui o anterior)
-- ---------------------------------------------------------------------
create table public.diagnosticos (
  id             uuid primary key default gen_random_uuid(),
  lead_id        uuid not null unique references public.leads (id) on delete cascade,
  respostas      jsonb not null,           -- {"oferta": 2, "bio": 1, ...}
  pontos         int  not null check (pontos between 0 and 14),
  percentual     int  not null check (percentual between 0 and 100),
  categoria      text not null check (categoria in ('atencao', 'desenvolvimento', 'boa_base')),
  prioridades    text[] not null default '{}',
  concluido_em   timestamptz not null default now(),
  vezes_refeito  int not null default 0
);

-- ---------------------------------------------------------------------
-- Histórico de mudanças de status e de autorização
-- ---------------------------------------------------------------------
create table public.historico_lead (
  id           bigint generated always as identity primary key,
  lead_id      uuid not null references public.leads (id) on delete cascade,
  evento       text not null,              -- 'status', 'mensagens_revogadas', 'contato_solicitado'
  de           text,
  para         text,
  alterado_por uuid references auth.users (id) on delete set null,
  alterado_em  timestamptz not null default now()
);

create index historico_lead_idx on public.historico_lead (lead_id, alterado_em desc);

create or replace function public.tg_leads_atualizacao()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  new.atualizado_em := now();

  if new.status is distinct from old.status then
    insert into public.historico_lead (lead_id, evento, de, para, alterado_por)
    values (new.id, 'status', old.status::text, new.status::text, auth.uid());
  end if;

  -- A autorização comercial só pode ser RETIRADA pelo painel, nunca concedida
  -- em nome do empreendedor.
  if (new.autoriza_mensagens and not old.autoriza_mensagens)
     or (new.canal_whatsapp and not old.canal_whatsapp)
     or (new.canal_email and not old.canal_email) then
    raise exception 'A autorização de mensagens só pode ser dada pelo próprio empreendedor.'
      using errcode = '42501';
  end if;

  if (old.autoriza_mensagens and not new.autoriza_mensagens) then
    new.canal_whatsapp := false;
    new.canal_email := false;
    new.mensagens_revogadas_em := now();
    insert into public.historico_lead (lead_id, evento, de, para, alterado_por)
    values (new.id, 'mensagens_revogadas', 'autorizado', 'revogado', auth.uid());
  elsif old.autoriza_mensagens and not (new.canal_whatsapp or new.canal_email) then
    -- retirou o último canal: equivale a revogar
    new.autoriza_mensagens := false;
    new.mensagens_revogadas_em := now();
    insert into public.historico_lead (lead_id, evento, de, para, alterado_por)
    values (new.id, 'mensagens_revogadas', 'autorizado', 'revogado', auth.uid());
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
  l.id, l.nome, l.whatsapp, l.instagram, l.email, l.negocio, l.segmento,
  l.cadastro_original_id,
  l.aviso_privacidade_em, l.versao_aviso,
  l.autoriza_mensagens, l.canal_whatsapp, l.canal_email,
  l.autoriza_mensagens_em, l.mensagens_revogadas_em,
  l.utm_source, l.utm_medium, l.utm_campaign, l.utm_content, l.utm_term, l.referrer,
  coalesce(nullif(l.utm_source, ''), 'direto') as origem,
  l.status, l.observacoes, l.contato_solicitado_em,
  l.criado_em, l.atualizado_em,
  d.respostas, d.pontos, d.percentual, d.categoria, d.prioridades, d.concluido_em,
  coalesce(d.vezes_refeito, 0) as vezes_refeito,
  (d.id is not null) as diagnostico_concluido,
  -- Abordagem sugerida: quem ainda precisa organizar o perfil -> organização
  -- (Patrícia Vianna); quem já tem boa base -> tráfego pago (Patrícia Penha).
  case
    when d.id is null then null
    when d.percentual > 75 then 'trafego'
    else 'organizacao'
  end as abordagem,
  (
    l.contato_solicitado_em is not null
    or (
      d.id is not null
      and d.percentual <= coalesce(
        (select c.valor::int from public.configuracoes c
          where c.chave = 'limite_qualificado' and c.valor ~ '^[0-9]{1,3}$'),
        75)
    )
  ) as qualificado
from public.leads l
left join public.diagnosticos d on d.lead_id = l.id;

-- ---------------------------------------------------------------------
-- Funções auxiliares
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

-- ---------------------------------------------------------------------
-- Portas de entrada do visitante
-- ---------------------------------------------------------------------
create or replace function public.registrar_lead(
  p_nome            text,
  p_whatsapp        text,
  p_instagram       text,
  p_email           text    default null,
  p_negocio         text    default null,
  p_segmento        text    default null,
  p_aceite_aviso    boolean default false,
  p_versao_aviso    text    default null,
  p_canal_whatsapp  boolean default false,
  p_canal_email     boolean default false,
  p_origem          jsonb   default '{}'::jsonb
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
  v_cw        boolean := coalesce(p_canal_whatsapp, false);
  v_ce        boolean := coalesce(p_canal_email, false);
  v_token     text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  v_origem    jsonb := case when jsonb_typeof(p_origem) = 'object' then p_origem else '{}'::jsonb end;
  v_recentes  int;
  v_original  uuid;
  v_id        uuid;
begin
  if coalesce(p_aceite_aviso, false) is not true then
    raise exception 'É preciso confirmar a ciência do aviso de privacidade.' using errcode = '22023';
  end if;
  if v_nome is null or v_nome !~ '\S+\s+\S+' then
    raise exception 'Informe o nome completo.' using errcode = '22023';
  end if;
  if btrim(coalesce(p_whatsapp, '')) !~ '^\+'
     or v_whatsapp !~ '^\+[1-9][0-9]{9,14}$'
     or (v_whatsapp like '+55%' and char_length(v_whatsapp) not in (13, 14)) then
    raise exception 'WhatsApp inválido. Informe DDI, DDD e número.' using errcode = '22023';
  end if;
  if v_instagram !~ '^[a-z0-9._]{1,30}$' then
    raise exception 'Instagram inválido.' using errcode = '22023';
  end if;
  if v_email is not null and v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'E-mail inválido.' using errcode = '22023';
  end if;
  if v_ce and v_email is null then
    raise exception 'Para receber novidades por e-mail, informe o e-mail.' using errcode = '22023';
  end if;

  -- Freio contra envio em massa: até 5 cadastros por WhatsApp por hora
  select count(*) into v_recentes
  from public.leads
  where whatsapp = v_whatsapp and criado_em > now() - interval '1 hour';
  if v_recentes >= 5 then
    raise exception 'Recebemos muitos cadastros com este WhatsApp. Tente novamente mais tarde.'
      using errcode = '54000';
  end if;

  -- Duplicidade controlada: o novo cadastro é guardado (pode ser outra pessoa
  -- usando o mesmo número, ou dados atualizados), mas fica ligado ao primeiro.
  -- Não reaproveitamos o cadastro antigo, porque isso permitiria a qualquer um
  -- que soubesse um número ver ou alterar o diagnóstico de outra pessoa.
  select id into v_original
  from public.leads
  where whatsapp = v_whatsapp and cadastro_original_id is null
  order by criado_em
  limit 1;

  insert into public.leads (
    nome, whatsapp, instagram, email, negocio, segmento, cadastro_original_id,
    aviso_privacidade_em, versao_aviso,
    autoriza_mensagens, canal_whatsapp, canal_email, autoriza_mensagens_em,
    utm_source, utm_medium, utm_campaign, utm_content, utm_term, referrer,
    token_hash
  ) values (
    v_nome, v_whatsapp, v_instagram, v_email,
    public._limpa(p_negocio, 120), public._limpa(p_segmento, 120), v_original,
    now(), coalesce(public._limpa(p_versao_aviso, 40), 'desconhecida'),
    (v_cw or v_ce), v_cw, v_ce, case when (v_cw or v_ce) then now() end,
    public._limpa(v_origem ->> 'utm_source', 100),
    public._limpa(v_origem ->> 'utm_medium', 100),
    public._limpa(v_origem ->> 'utm_campaign', 150),
    public._limpa(v_origem ->> 'utm_content', 150),
    public._limpa(v_origem ->> 'utm_term', 150),
    public._limpa(v_origem ->> 'referrer', 300),
    public._hash_token(v_token)
  )
  returning id into v_id;

  return jsonb_build_object('id', v_id, 'token', v_token);
end;
$$;

-- Calcula pontuação, categoria e prioridades a partir das respostas.
-- Mesma regra do aplicativo (src/lib/diagnostico.ts); os testes conferem as duas.
create or replace function public.calcular_diagnostico(p_respostas jsonb)
returns jsonb
language plpgsql stable
set search_path = public
as $$
declare
  v_pontos     int;
  v_percentual int;
  v_categoria  text;
  v_prioridades text[];
begin
  if jsonb_typeof(p_respostas) <> 'object'
     or (select count(*) from jsonb_object_keys(p_respostas)) <> (select count(*) from public.perguntas)
     or exists (
          select 1 from jsonb_each(p_respostas) r
          where r.key not in (select id from public.perguntas)
             or jsonb_typeof(r.value) <> 'number'
             or r.value::text not in ('0', '1', '2')
        ) then
    raise exception 'Respostas inválidas: responda às sete perguntas.' using errcode = '22023';
  end if;

  select sum(value::text::int) into v_pontos from jsonb_each(p_respostas);
  v_percentual := round(v_pontos * 100.0 / 14);
  v_categoria := case
    when v_percentual <= 40 then 'atencao'
    when v_percentual <= 75 then 'desenvolvimento'
    else 'boa_base'
  end;

  select coalesce(array_agg(id order by valor, ordem_prioridade), '{}') into v_prioridades
  from (
    select p.id, (p_respostas ->> p.id)::int as valor, p.ordem_prioridade
    from public.perguntas p
    where (p_respostas ->> p.id)::int < 2
    order by (p_respostas ->> p.id)::int, p.ordem_prioridade
    limit 3
  ) t;

  return jsonb_build_object(
    'pontos', v_pontos,
    'percentual', v_percentual,
    'categoria', v_categoria,
    'prioridades', to_jsonb(v_prioridades)
  );
end;
$$;

create or replace function public.salvar_diagnostico(
  p_lead_id   uuid,
  p_token     text,
  p_respostas jsonb
)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_res jsonb;
begin
  if not public._confere_token(p_lead_id, p_token) then
    raise exception 'Cadastro não encontrado. Recomece o diagnóstico.' using errcode = '42501';
  end if;

  v_res := public.calcular_diagnostico(p_respostas);

  insert into public.diagnosticos (lead_id, respostas, pontos, percentual, categoria, prioridades)
  values (
    p_lead_id, p_respostas,
    (v_res ->> 'pontos')::int, (v_res ->> 'percentual')::int, v_res ->> 'categoria',
    array(select jsonb_array_elements_text(v_res -> 'prioridades'))
  )
  on conflict (lead_id) do update set
    respostas     = excluded.respostas,
    pontos        = excluded.pontos,
    percentual    = excluded.percentual,
    categoria     = excluded.categoria,
    prioridades   = excluded.prioridades,
    concluido_em  = now(),
    vezes_refeito = public.diagnosticos.vezes_refeito + 1;

  return v_res;
end;
$$;

create or replace function public.solicitar_contato(p_lead_id uuid, p_token text)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  if not public._confere_token(p_lead_id, p_token) then
    raise exception 'Cadastro não encontrado. Recomece o diagnóstico.' using errcode = '42501';
  end if;

  update public.leads
  set contato_solicitado_em = coalesce(contato_solicitado_em, now()),
      status = case
                 when status in ('novo', 'contatado', 'interessado')
                   then 'reuniao_solicitada'::public.status_comercial
                 else status
               end
  where id = p_lead_id;

  insert into public.historico_lead (lead_id, evento, para)
  values (p_lead_id, 'contato_solicitado', 'pelo diagnóstico');
end;
$$;

-- ---------------------------------------------------------------------
-- Retenção: apaga cadastros mais antigos que "retencao_meses",
-- exceto matrículas (que passam a ser relação de cliente).
-- Executada por agendamento (pg_cron, ver README) ou pelo painel.
-- ---------------------------------------------------------------------
create or replace function public.aplicar_retencao()
returns int
language plpgsql security definer
set search_path = public
as $$
declare
  v_meses int;
  v_apagados int;
begin
  -- Pelo painel, só administradores. Pelo agendador (sem usuário), roda como dono.
  if auth.uid() is not null and not public.is_admin() then
    raise exception 'Sem permissão.' using errcode = '42501';
  end if;

  select valor::int into v_meses from public.configuracoes
  where chave = 'retencao_meses' and valor ~ '^[0-9]{1,3}$';
  v_meses := greatest(coalesce(v_meses, 24), 1);

  delete from public.leads
  where criado_em < now() - make_interval(months => v_meses)
    and status <> 'matriculado';
  get diagnostics v_apagados = row_count;
  return v_apagados;
end;
$$;

-- ---------------------------------------------------------------------
-- Permissões
-- ---------------------------------------------------------------------
alter table public.administradores enable row level security;
alter table public.configuracoes   enable row level security;
alter table public.leads           enable row level security;
alter table public.diagnosticos    enable row level security;
alter table public.historico_lead  enable row level security;
alter table public.perguntas       enable row level security;

-- Tira tudo e devolve só o necessário
revoke all on public.administradores, public.configuracoes, public.leads,
              public.diagnosticos, public.historico_lead, public.perguntas,
              public.vw_leads
  from anon, authenticated, public;

-- Configurações: visitante lê só as públicas (links e dados do aviso)
grant select on public.configuracoes to anon, authenticated;
create policy configuracoes_leitura on public.configuracoes
  for select to anon, authenticated
  using (publica or public.is_admin());

grant update (valor) on public.configuracoes to authenticated;
create policy configuracoes_edicao_admin on public.configuracoes
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Perguntas: leitura para todos (não há dado pessoal)
grant select on public.perguntas to anon, authenticated;
create policy perguntas_leitura on public.perguntas for select to anon, authenticated using (true);

-- Leads: somente administradores. token_hash nunca é exposto.
grant select (
  id, nome, whatsapp, instagram, email, negocio, segmento, cadastro_original_id,
  aviso_privacidade_em, versao_aviso,
  autoriza_mensagens, canal_whatsapp, canal_email, autoriza_mensagens_em, mensagens_revogadas_em,
  utm_source, utm_medium, utm_campaign, utm_content, utm_term, referrer,
  status, observacoes, contato_solicitado_em, criado_em, atualizado_em
) on public.leads to authenticated;
grant update (status, observacoes, autoriza_mensagens, canal_whatsapp, canal_email)
  on public.leads to authenticated;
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

grant select on public.historico_lead to authenticated;
create policy historico_leitura_admin on public.historico_lead
  for select to authenticated using (public.is_admin());

grant select on public.vw_leads to authenticated;

-- Lista de administradores: visível para administradores; alterações só pela Edge Function
grant select on public.administradores to authenticated;
create policy administradores_leitura on public.administradores
  for select to authenticated using (public.is_admin());

-- Funções: ninguém executa por padrão; liberamos apenas o necessário
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public.registrar_lead(text, text, text, text, text, text, boolean, text, boolean, boolean, jsonb)
  to anon, authenticated;
grant execute on function public.salvar_diagnostico(uuid, text, jsonb) to anon, authenticated;
grant execute on function public.solicitar_contato(uuid, text) to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.is_owner() to authenticated;
grant execute on function public.aplicar_retencao() to authenticated;
