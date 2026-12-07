-- =====================================================================
-- Diagnóstico Instagram 2027 — cadastro manual de leads pelo painel
-- Para contatos que chegaram por fora do diagnóstico (indicação, grupo de
-- empresários, WhatsApp). Diferenças em relação ao cadastro do diagnóstico:
--   * cadastrado_por guarda o e-mail de quem da equipe cadastrou;
--   * a pessoa não viu o aviso de privacidade no site, então
--     aviso_privacidade_em fica vazio (nunca fingimos uma ciência que não houve);
--   * a autorização de mensagens continua falsa: só o próprio empreendedor autoriza;
--   * o @ do Instagram passa a ser opcional (só para o cadastro manual).
-- NÃO edite este arquivo depois de aplicado: crie uma nova migração.
-- =====================================================================

alter table public.leads
  add column cadastrado_por text check (char_length(cadastrado_por) <= 254),
  alter column aviso_privacidade_em drop not null,
  alter column instagram drop not null;

-- Quem entrou pelo diagnóstico continua obrigado a ter ciência do aviso e Instagram.
alter table public.leads
  add constraint leads_aviso_ou_manual check (cadastrado_por is not null or aviso_privacidade_em is not null),
  add constraint leads_instagram_ou_manual check (cadastrado_por is not null or instagram is not null);

create function public.admin_criar_lead(
  p_por         text,
  p_nome        text,
  p_whatsapp    text,
  p_instagram   text,
  p_email       text,
  p_negocio     text,
  p_segmento    text,
  p_origem      text,
  p_status      text,
  p_observacoes text,
  p_responsavel text,
  p_retorno     date
)
returns uuid
language plpgsql security definer
set search_path = public
as $$
declare
  v_nome      text := public._limpa(regexp_replace(coalesce(p_nome, ''), '\s+', ' ', 'g'), 120);
  v_whatsapp  text := '+' || regexp_replace(coalesce(p_whatsapp, ''), '[^0-9]', '', 'g');
  v_instagram text := nullif(lower(regexp_replace(btrim(coalesce(p_instagram, '')), '^@+', '')), '');
  v_email     text := lower(public._limpa(p_email, 254));
  v_original  uuid;
  v_id        uuid;
begin
  if public._limpa(p_por, 254) is null then
    raise exception 'Autor do cadastro não informado.' using errcode = '22023';
  end if;
  if v_nome is null or char_length(v_nome) < 3 then
    raise exception 'Informe o nome.' using errcode = '22023';
  end if;
  if v_whatsapp !~ '^\+[1-9][0-9]{9,14}$'
     or (v_whatsapp like '+55%' and char_length(v_whatsapp) not in (13, 14)) then
    raise exception 'WhatsApp inválido. Informe DDI, DDD e número (ex.: +55 21 99999-9999).' using errcode = '22023';
  end if;
  if v_instagram is not null and v_instagram !~ '^[a-z0-9._]{1,30}$' then
    raise exception 'Instagram inválido.' using errcode = '22023';
  end if;
  if v_email is not null and v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'E-mail inválido.' using errcode = '22023';
  end if;

  -- Mesmo WhatsApp já cadastrado: fica ligado ao primeiro cadastro, como no diagnóstico.
  select id into v_original
  from public.leads
  where whatsapp = v_whatsapp and cadastro_original_id is null
  order by criado_em
  limit 1;

  insert into public.leads (
    nome, whatsapp, instagram, email, negocio, segmento, cadastro_original_id,
    aviso_privacidade_em, versao_aviso, cadastrado_por,
    utm_source, utm_medium,
    status, observacoes, responsavel, retorno_em, token_hash
  ) values (
    v_nome, v_whatsapp, v_instagram, v_email,
    public._limpa(p_negocio, 120), public._limpa(p_segmento, 120), v_original,
    null, 'cadastro_manual', lower(public._limpa(p_por, 254)),
    coalesce(public._limpa(p_origem, 100), 'manual'), 'cadastro_manual',
    coalesce(nullif(p_status, ''), 'novo')::public.status_comercial,
    public._limpa(p_observacoes, 5000),
    lower(public._limpa(p_responsavel, 254)), p_retorno,
    -- ninguém recebe token: o lead manual não tem diagnóstico para abrir
    public._hash_token(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
  )
  returning id into v_id;

  insert into public.historico_lead (lead_id, evento, de, para, alterado_por)
  values (v_id, 'cadastro_manual', null, coalesce(nullif(p_status, ''), 'novo'), lower(public._limpa(p_por, 254)));

  return v_id;
end;
$$;

-- A visão do painel ganha "cadastrado_por" (no fim, para o "create or replace").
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
  l.cadastrado_por
from public.leads l
left join public.diagnosticos d on d.lead_id = l.id;
