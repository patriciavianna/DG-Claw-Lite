-- =====================================================================
-- Diagnóstico Instagram 2027 — segunda frente: tráfego pago
--
-- O diagnóstico passa a medir as duas frentes da mentoria, cada uma com
-- a própria nota:
--   * organização do perfil (7 perguntas, 14 pontos) — sem mudanças;
--   * tráfego pago (4 perguntas, 8 pontos) — nova;
-- e uma pergunta final, sem pontuação, sobre o interesse em aprender
-- tráfego pago (só para qualificar o lead).
-- A frente prioritária (abordagem) passa a considerar as duas notas.
-- Diagnósticos antigos continuam válidos, sem nota de tráfego.
-- NÃO edite este arquivo depois de aplicado: crie uma nova migração.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Perguntas de tráfego (os textos ficam em src/lib/diagnostico.ts)
-- ordem_prioridade: menor = mais prioritária dentro da frente.
-- ---------------------------------------------------------------------
alter table public.perguntas
  add column frente text not null default 'perfil' check (frente in ('perfil', 'trafego'));

insert into public.perguntas (id, ordem, ordem_prioridade, titulo, frente) values
  ('anuncios',   8, 14, 'Experiência com anúncios', 'trafego'),
  ('publico',    9, 12, 'Público dos anúncios',     'trafego'),
  ('medicao',   10, 11, 'Medição de resultados',    'trafego'),
  ('orcamento', 11, 13, 'Orçamento e objetivo',     'trafego');

-- ---------------------------------------------------------------------
-- Novas colunas do diagnóstico (nulas nos diagnósticos antigos)
-- ---------------------------------------------------------------------
alter table public.diagnosticos
  add column respostas_trafego   jsonb,
  add column pontos_trafego      int  check (pontos_trafego between 0 and 8),
  add column percentual_trafego  int  check (percentual_trafego between 0 and 100),
  add column categoria_trafego   text check (categoria_trafego in ('iniciando', 'desenvolvimento', 'estruturado')),
  add column prioridades_trafego text[],
  add column interesse_trafego   text check (interesse_trafego in ('sim', 'depois', 'nao'));

-- ---------------------------------------------------------------------
-- Cálculo por frente: mesma regra para as duas (0 antes de 1, desempate
-- pela ordem_prioridade, até 3 prioridades; percentual sobre o máximo da frente).
-- ---------------------------------------------------------------------
create or replace function public._calcular_frente(p_respostas jsonb, p_frente text)
returns jsonb
language plpgsql stable
set search_path = public
as $$
declare
  v_total       int;
  v_pontos      int;
  v_percentual  int;
  v_categoria   text;
  v_prioridades text[];
begin
  select count(*) into v_total from public.perguntas where frente = p_frente;

  if p_respostas is null
     or jsonb_typeof(p_respostas) <> 'object'
     or (select count(*) from jsonb_object_keys(p_respostas)) <> v_total
     or exists (
          select 1 from jsonb_each(p_respostas) r
          where r.key not in (select id from public.perguntas where frente = p_frente)
             or jsonb_typeof(r.value) <> 'number'
             or r.value::text not in ('0', '1', '2')
        ) then
    raise exception '%', case p_frente
        when 'perfil' then 'Respostas inválidas: responda às sete perguntas.'
        else 'Respostas inválidas: responda às perguntas sobre tráfego pago.'
      end
      using errcode = '22023';
  end if;

  select sum(value::text::int) into v_pontos from jsonb_each(p_respostas);
  v_percentual := round(v_pontos * 100.0 / (v_total * 2));
  v_categoria := case
    when p_frente = 'perfil' then
      case when v_percentual <= 40 then 'atencao'
           when v_percentual <= 75 then 'desenvolvimento'
           else 'boa_base' end
    else
      case when v_percentual <= 40 then 'iniciando'
           when v_percentual <= 75 then 'desenvolvimento'
           else 'estruturado' end
  end;

  select coalesce(array_agg(id order by valor, ordem_prioridade), '{}') into v_prioridades
  from (
    select p.id, (p_respostas ->> p.id)::int as valor, p.ordem_prioridade
    from public.perguntas p
    where p.frente = p_frente and (p_respostas ->> p.id)::int < 2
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

-- Frente do perfil: mesmo resultado de antes (agora ignora as perguntas de tráfego).
create or replace function public.calcular_diagnostico(p_respostas jsonb)
returns jsonb
language sql stable
set search_path = public
as $$
  select public._calcular_frente(p_respostas, 'perfil');
$$;

create or replace function public.calcular_trafego(p_respostas jsonb)
returns jsonb
language sql stable
set search_path = public
as $$
  select public._calcular_frente(p_respostas, 'trafego');
$$;

-- Frente prioritária. "Precisa" = até 75%. Sem nota de tráfego (diagnósticos
-- antigos), vale a regra anterior: até 75% organização, acima tráfego.
create or replace function public._frente_prioritaria(p_perfil int, p_trafego int)
returns text
language sql immutable
set search_path = public
as $$
  select case
    when p_perfil is null then null
    when p_trafego is null then case when p_perfil > 75 then 'trafego' else 'organizacao' end
    when p_perfil <= 75 and p_trafego <= 75 then 'ambas'
    when p_perfil <= 75 then 'organizacao'
    when p_trafego <= 75 then 'trafego'
    else 'otimizacao'
  end;
$$;

-- ---------------------------------------------------------------------
-- Salvar diagnóstico: agora recebe as duas frentes e o interesse.
-- ---------------------------------------------------------------------
drop function public.salvar_diagnostico(uuid, text, jsonb);

create function public.salvar_diagnostico(
  p_lead_id           uuid,
  p_token             text,
  p_respostas         jsonb,
  p_respostas_trafego jsonb,
  p_interesse         text
)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_res jsonb;
  v_tr  jsonb;
begin
  if not public._confere_token(p_lead_id, p_token) then
    raise exception 'Cadastro não encontrado. Recomece o diagnóstico.' using errcode = '42501';
  end if;

  v_res := public.calcular_diagnostico(p_respostas);
  v_tr  := public.calcular_trafego(p_respostas_trafego);
  if p_interesse is null or p_interesse not in ('sim', 'depois', 'nao') then
    raise exception 'Responda se você gostaria de aprender tráfego pago.' using errcode = '22023';
  end if;

  insert into public.diagnosticos (
    lead_id, respostas, pontos, percentual, categoria, prioridades,
    respostas_trafego, pontos_trafego, percentual_trafego, categoria_trafego, prioridades_trafego,
    interesse_trafego
  )
  values (
    p_lead_id, p_respostas,
    (v_res ->> 'pontos')::int, (v_res ->> 'percentual')::int, v_res ->> 'categoria',
    array(select jsonb_array_elements_text(v_res -> 'prioridades')),
    p_respostas_trafego,
    (v_tr ->> 'pontos')::int, (v_tr ->> 'percentual')::int, v_tr ->> 'categoria',
    array(select jsonb_array_elements_text(v_tr -> 'prioridades')),
    p_interesse
  )
  on conflict (lead_id) do update set
    respostas           = excluded.respostas,
    pontos              = excluded.pontos,
    percentual          = excluded.percentual,
    categoria           = excluded.categoria,
    prioridades         = excluded.prioridades,
    respostas_trafego   = excluded.respostas_trafego,
    pontos_trafego      = excluded.pontos_trafego,
    percentual_trafego  = excluded.percentual_trafego,
    categoria_trafego   = excluded.categoria_trafego,
    prioridades_trafego = excluded.prioridades_trafego,
    interesse_trafego   = excluded.interesse_trafego,
    concluido_em        = now(),
    vezes_refeito       = public.diagnosticos.vezes_refeito + 1;

  return v_res || jsonb_build_object(
    'trafego', v_tr,
    'frente', public._frente_prioritaria((v_res ->> 'percentual')::int, (v_tr ->> 'percentual')::int)
  );
end;
$$;

-- ---------------------------------------------------------------------
-- Visão do painel com as duas frentes
-- Qualificado: pediu conversa, OU tem o que melhorar em alguma frente
-- (até o limite configurado), OU quer aprender tráfego pago.
-- ---------------------------------------------------------------------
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
