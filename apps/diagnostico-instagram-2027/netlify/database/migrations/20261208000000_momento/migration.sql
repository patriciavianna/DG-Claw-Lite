-- =====================================================================
-- Diagnóstico Instagram 2027 — Parte 3 · "Seu momento"
-- Três perguntas opcionais, sem pontuação, para entender se o público
-- pode investir e o que prefere (mentoria em grupo, individual ou agência):
--   * faturamento:  faixa de faturamento mensal (nunca o valor exato);
--   * investimento: quanto investe por mês em divulgação;
--   * preferencia:  aprender sozinho, com acompanhamento individual, ou
--                   que alguém faça por ele.
-- "Prefiro não dizer" é guardado como 'nao_informado'.
-- NÃO edite este arquivo depois de aplicado: crie uma nova migração.
-- =====================================================================

alter table public.diagnosticos
  add column faturamento  text check (faturamento  in ('ate_5k', '5k_15k', '15k_50k', 'acima_50k', 'nao_informado')),
  add column investimento text check (investimento in ('nada', 'ate_300', '300_1000', 'acima_1000', 'nao_informado')),
  add column preferencia  text check (preferencia  in ('sozinho', 'individual', 'fazer_por_mim', 'nao_informado'));

-- Grava as respostas da Parte 3 no diagnóstico do próprio lead (exige o token do cadastro).
create function public.salvar_momento(
  p_lead_id      uuid,
  p_token        text,
  p_faturamento  text,
  p_investimento text,
  p_preferencia  text
)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  if not public._confere_token(p_lead_id, p_token) then
    raise exception 'Cadastro não encontrado. Recomece o diagnóstico.' using errcode = '42501';
  end if;
  if coalesce(p_faturamento, '') not in ('ate_5k', '5k_15k', '15k_50k', 'acima_50k', 'nao_informado')
     or coalesce(p_investimento, '') not in ('nada', 'ate_300', '300_1000', 'acima_1000', 'nao_informado')
     or coalesce(p_preferencia, '') not in ('sozinho', 'individual', 'fazer_por_mim', 'nao_informado') then
    raise exception 'Respostas inválidas.' using errcode = '22023';
  end if;
  update public.diagnosticos
     set faturamento = p_faturamento, investimento = p_investimento, preferencia = p_preferencia
   where lead_id = p_lead_id;
  if not found then
    raise exception 'Conclua o diagnóstico antes.' using errcode = '22023';
  end if;
end;
$$;

-- A visão do painel ganha as respostas e o selo "potencial alto".
create or replace view public.vw_leads
as
with limite as (
  select coalesce(
    (select c.valor::int from public.configuracoes c
      where c.chave = 'limite_qualificado' and c.valor ~ '^[0-9]{1,3}$'),
    75) as valor
)
select
  l.id, l.nome, l.whatsapp, l.instagram, l.email, l.negocio, l.segmento,
  l.cadastro_original_id,
  l.aviso_privacidade_em, l.versao_aviso,
  l.autoriza_mensagens, l.canal_whatsapp, l.canal_email,
  l.autoriza_mensagens_em, l.mensagens_revogadas_em,
  l.utm_source, l.utm_medium, l.utm_campaign, l.utm_content, l.utm_term, l.referrer,
  coalesce(nullif(l.utm_source, ''), 'direto') as origem,
  l.status, l.observacoes, l.contato_solicitado_em,
  l.retorno_em, l.responsavel,
  l.criado_em, l.atualizado_em,
  d.respostas, d.pontos, d.percentual, d.categoria, d.prioridades, d.concluido_em,
  d.respostas_trafego, d.pontos_trafego, d.percentual_trafego, d.categoria_trafego,
  d.prioridades_trafego, d.interesse_trafego,
  coalesce(d.vezes_refeito, 0) as vezes_refeito,
  (d.id is not null) as diagnostico_concluido,
  public._frente_prioritaria(d.percentual, d.percentual_trafego) as abordagem,
  (
    l.contato_solicitado_em is not null
    or (d.id is not null and d.percentual <= (select valor from limite))
    or (d.percentual_trafego is not null and d.percentual_trafego <= (select valor from limite))
    or d.interesse_trafego = 'sim'
  ) as qualificado,
  -- Parte 3 · Seu momento (colunas novas sempre no fim, para o "create or replace")
  d.faturamento, d.investimento, d.preferencia,
  (
    d.faturamento in ('15k_50k', 'acima_50k')
    and d.preferencia in ('individual', 'fazer_por_mim')
  ) as potencial_alto
from public.leads l
left join public.diagnosticos d on d.lead_id = l.id;

-- Métricas: distribuição das respostas da Parte 3 no período (cada WhatsApp uma vez,
-- considerando o cadastro mais recente).
create or replace function public.metricas_momento(p_dias int)
returns jsonb
language sql stable
set search_path = public
as $$
  with periodo as (select now() - make_interval(days => greatest(1, least(p_dias, 3650))) as desde),
  l as (
    select distinct on (v.whatsapp) v.*
    from public.vw_leads v, periodo
    where v.criado_em >= periodo.desde and v.diagnostico_concluido
    order by v.whatsapp, v.criado_em desc
  )
  select jsonb_build_object(
    'responderam',    (select count(*) from l where faturamento is not null),
    'potencial_alto', (select count(*) from l where potencial_alto),
    'faturamento',  coalesce((select jsonb_object_agg(faturamento, n)  from (select faturamento,  count(*) n from l where faturamento  is not null group by 1) x), '{}'::jsonb),
    'investimento', coalesce((select jsonb_object_agg(investimento, n) from (select investimento, count(*) n from l where investimento is not null group by 1) x), '{}'::jsonb),
    'preferencia',  coalesce((select jsonb_object_agg(preferencia, n)  from (select preferencia,  count(*) n from l where preferencia  is not null group by 1) x), '{}'::jsonb)
  );
$$;
