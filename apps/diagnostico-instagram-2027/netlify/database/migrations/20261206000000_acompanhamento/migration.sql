-- =====================================================================
-- Diagnóstico Instagram 2027 — acompanhamento comercial no painel
--   * retorno_em:  data combinada para voltar a falar com o lead;
--   * responsavel: e-mail de quem da equipe está atendendo o lead.
-- Alterados pelo painel (níveis Principal, Administradora e Atendimento).
-- NÃO edite este arquivo depois de aplicado: crie uma nova migração.
-- =====================================================================

alter table public.leads
  add column retorno_em  date,
  add column responsavel text check (char_length(responsavel) <= 254);

create index leads_retorno_idx on public.leads (retorno_em) where retorno_em is not null;

-- A visão do painel passa a trazer as duas colunas novas.
drop view public.vw_leads;

create view public.vw_leads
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
  ) as qualificado
from public.leads l
left join public.diagnosticos d on d.lead_id = l.id;
