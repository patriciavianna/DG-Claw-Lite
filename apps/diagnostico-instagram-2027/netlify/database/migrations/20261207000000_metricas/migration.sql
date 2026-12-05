-- =====================================================================
-- Diagnóstico Instagram 2027 — métricas do funil
-- Eventos anônimos: visitas e cliques no diagnóstico ("QUERO CONHECER A
-- MENTORIA") e na página de vendas (comprar, WhatsApp, fazer o diagnóstico).
-- Não guardam nome, telefone, IP nem cookie.
-- O clique só fica ligado a um lead quando vem com o token do próprio
-- cadastro (assim ninguém associa cliques a leads de outras pessoas).
-- NÃO edite este arquivo depois de aplicado: crie uma nova migração.
-- =====================================================================

create table public.eventos (
  id          bigint generated always as identity primary key,
  tipo        text not null check (tipo in ('visita', 'clique_mentoria', 'clique_compra', 'clique_whatsapp', 'clique_diagnostico')),
  pagina      text not null check (pagina in ('inicio', 'resultado', 'compartilhado', 'vendas')),
  lead_id     uuid references public.leads (id) on delete set null,
  utm_source  text check (char_length(utm_source)  <= 100),
  utm_content text check (char_length(utm_content) <= 150),
  criado_em   timestamptz not null default now()
);

create index eventos_tipo_data_idx on public.eventos (tipo, criado_em desc);
create index eventos_lead_idx on public.eventos (lead_id) where lead_id is not null;

create or replace function public.registrar_evento(
  p_tipo    text,
  p_pagina  text,
  p_lead_id uuid,
  p_token   text,
  p_origem  jsonb
)
returns void
language plpgsql security definer
set search_path = public
as $$
declare
  v_origem jsonb := case when jsonb_typeof(p_origem) = 'object' then p_origem else '{}'::jsonb end;
  v_lead   uuid := case when p_lead_id is not null and public._confere_token(p_lead_id, p_token)
                        then p_lead_id end;
begin
  if p_pagina = 'vendas' then
    if p_tipo not in ('visita', 'clique_compra', 'clique_whatsapp', 'clique_diagnostico') then
      raise exception 'Evento inválido.' using errcode = '22023';
    end if;
    v_lead := null; -- a página de vendas nunca identifica ninguém
  elsif p_tipo not in ('visita', 'clique_mentoria') or p_pagina not in ('inicio', 'resultado', 'compartilhado') then
    raise exception 'Evento inválido.' using errcode = '22023';
  end if;
  insert into public.eventos (tipo, pagina, lead_id, utm_source, utm_content)
  values (p_tipo, p_pagina, v_lead,
          public._limpa(v_origem ->> 'utm_source', 100),
          public._limpa(v_origem ->> 'utm_content', 150));
end;
$$;

-- Funil do período (em dias) para a aba Métricas do painel.
-- Cadastros, diagnósticos, pedidos de conversa e matrículas contam WhatsApps únicos.
create or replace function public.metricas_funil(p_dias int)
returns jsonb
language sql stable
set search_path = public
as $$
  with periodo as (select now() - make_interval(days => greatest(1, least(p_dias, 3650))) as desde),
  l as (select l.* from public.vw_leads l, periodo where l.criado_em >= periodo.desde),
  e as (select e.* from public.eventos e, periodo where e.criado_em >= periodo.desde)
  select jsonb_build_object(
    'visitas',            (select count(*) from e where tipo = 'visita' and pagina <> 'vendas'),
    'cadastros',          (select count(distinct whatsapp) from l),
    'diagnosticos',       (select count(distinct whatsapp) from l where diagnostico_concluido),
    'cliques_mentoria',   (select count(*) from e where tipo = 'clique_mentoria'),
    'leads_clicaram',     (select count(distinct lead_id) from e where tipo = 'clique_mentoria' and lead_id is not null),
    'pedidos_conversa',   (select count(distinct whatsapp) from l where contato_solicitado_em is not null),
    'matriculas',         (select count(distinct whatsapp) from l where status = 'matriculado'),
    'vendas_visitas',     (select count(*) from e where pagina = 'vendas' and tipo = 'visita'),
    'vendas_compra',      (select count(*) from e where tipo = 'clique_compra'),
    'vendas_whatsapp',    (select count(*) from e where tipo = 'clique_whatsapp'),
    'vendas_diagnostico', (select count(*) from e where tipo = 'clique_diagnostico'),
    'por_origem', coalesce((
      select jsonb_agg(o order by o.visitas + o.vendas_visitas desc, o.cliques desc) from (
        select coalesce(nullif(utm_source, ''), 'direto') as origem,
               coalesce(nullif(utm_content, ''), '—') as conteudo,
               count(*) filter (where tipo = 'visita' and pagina <> 'vendas') as visitas,
               count(*) filter (where tipo = 'clique_mentoria') as cliques,
               count(*) filter (where tipo = 'visita' and pagina = 'vendas') as vendas_visitas,
               count(*) filter (where tipo = 'clique_compra') as vendas_compra,
               count(*) filter (where tipo = 'clique_whatsapp') as vendas_whatsapp
        from e group by 1, 2
      ) o), '[]'::jsonb),
    'por_dia', coalesce((
      select jsonb_agg(d order by d.dia) from (
        select to_char(date_trunc('day', criado_em at time zone 'America/Sao_Paulo'), 'YYYY-MM-DD') as dia,
               count(*) filter (where tipo = 'visita' and pagina <> 'vendas') as visitas,
               count(*) filter (where tipo = 'clique_mentoria') as cliques,
               count(*) filter (where tipo = 'visita' and pagina = 'vendas') as vendas_visitas,
               count(*) filter (where tipo = 'clique_compra') as vendas_compra
        from e group by 1
      ) d), '[]'::jsonb)
  );
$$;
