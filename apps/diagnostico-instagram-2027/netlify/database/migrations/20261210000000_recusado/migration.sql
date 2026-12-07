-- =====================================================================
-- Status "Recusado" + data da recusa
--
-- * Novo valor no status comercial: 'recusado'.
-- * leads.recusado_em: preenchida automaticamente (pelo banco) no momento em
--   que o lead passa para "recusado"; limpa se o lead sair desse status.
--   O histórico (historico_lead) continua guardando todas as mudanças.
--
-- Observação: o valor novo do enum não é usado como literal nesta migração
-- (comparações são feitas como texto), para funcionar mesmo dentro de uma
-- transação.
-- NÃO edite este arquivo depois de aplicado: crie uma nova migração.
-- =====================================================================

alter type public.status_comercial add value if not exists 'recusado';

alter table public.leads add column recusado_em timestamptz;

create or replace function public.tg_leads_recusa()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.status::text = 'recusado' then
    if tg_op = 'INSERT' or old.status::text is distinct from 'recusado' then
      new.recusado_em := now();
    end if;
  else
    new.recusado_em := null;
  end if;
  return new;
end;
$$;

create trigger leads_recusa
before insert or update of status on public.leads
for each row execute function public.tg_leads_recusa();

-- A visão do painel ganha "recusado_em" (no fim, para o "create or replace").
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
  ) as potencial_alto,
  l.cadastrado_por,
  l.recusado_em
from public.leads l
left join public.diagnosticos d on d.lead_id = l.id;
