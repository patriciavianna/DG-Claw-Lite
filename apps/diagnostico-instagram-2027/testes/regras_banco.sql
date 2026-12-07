-- Regras de negócio do banco. Cada bloco falha (raise) se a regra não valer.
\set ON_ERROR_STOP 1
create temp table ctx (chave text primary key, valor jsonb);

-- 1. Cadastro, diagnóstico (cálculo no servidor) e pedido de contato
insert into ctx select 'lead', registrar_lead(
  'Maria  da Silva', '+55 (11) 98765-4321', '@Maria.Doces', 'Maria@Exemplo.com',
  'Doces da Maria', 'Confeitaria', true, 'v1-2026-12', true, false,
  '{"utm_source":"instagram","utm_medium":"organic","utm_campaign":"diagnostico2027","utm_content":"patricia_vianna"}');

do $$
declare v jsonb; r jsonb;
begin
  select valor into v from ctx where chave = 'lead';
  r := salvar_diagnostico((v->>'id')::uuid, v->>'token',
        '{"oferta":2,"bio":0,"destaques":1,"conteudo":1,"confianca":0,"conversao":0,"ia":2}',
        '{"anuncios":1,"publico":1,"medicao":0,"orcamento":2}', 'sim');
  if r <> '{"pontos":6,"percentual":43,"categoria":"desenvolvimento","prioridades":["conversao","bio","confianca"],
            "trafego":{"pontos":4,"percentual":50,"categoria":"desenvolvimento","prioridades":["medicao","publico","anuncios"]},
            "frente":"ambas"}'::jsonb then
    raise exception 'cálculo errado: %', r;
  end if;
  if (select abordagem || '|' || interesse_trafego || '|' || percentual_trafego from vw_leads where id = (v->>'id')::uuid)
     <> 'ambas|sim|50' then
    raise exception 'visão sem as colunas de tráfego';
  end if;
  perform solicitar_contato((v->>'id')::uuid, v->>'token');
  if (select status from leads where id = (v->>'id')::uuid) <> 'reuniao_solicitada' then
    raise exception 'pedido de contato não mudou o status';
  end if;
  if (select nome || '|' || whatsapp || '|' || instagram || '|' || email from leads where id = (v->>'id')::uuid)
     <> 'Maria da Silva|+5511987654321|maria.doces|maria@exemplo.com' then
    raise exception 'normalização errada';
  end if;
  if (select utm_campaign from vw_leads where id = (v->>'id')::uuid) <> 'diagnostico2027' then
    raise exception 'UTM não preservado';
  end if;
  if not (select qualificado from vw_leads where id = (v->>'id')::uuid) then
    raise exception 'deveria ser qualificado';
  end if;
end $$;

-- 2. Token errado
do $$
declare v jsonb;
begin
  select valor into v from ctx where chave = 'lead';
  begin
    perform salvar_diagnostico((v->>'id')::uuid, 'falso', '{"oferta":2,"bio":2,"destaques":2,"conteudo":2,"confianca":2,"conversao":2,"ia":2}', '{"anuncios":2,"publico":2,"medicao":2,"orcamento":2}', 'nao');
    raise exception 'token falso aceito';
  exception when insufficient_privilege then null; end;
  begin perform solicitar_contato((v->>'id')::uuid, null); raise exception 'token nulo aceito';
  exception when insufficient_privilege then null; end;
end $$;

-- 3. Validação
do $$
begin
  begin perform registrar_lead('Maria', '+5511987654321', 'maria', null, null, null, true, 'v1', false, false, '{}');
    raise exception 'aceitou nome sem sobrenome'; exception when invalid_parameter_value then null; end;
  begin perform registrar_lead('Maria Silva', '11987654321', 'maria', null, null, null, true, 'v1', false, false, '{}');
    raise exception 'aceitou WhatsApp sem DDI'; exception when invalid_parameter_value then null; end;
  begin perform registrar_lead('Maria Silva', '+5511987654321', 'maria!!', null, null, null, true, 'v1', false, false, '{}');
    raise exception 'aceitou Instagram inválido'; exception when invalid_parameter_value then null; end;
  begin perform registrar_lead('Maria Silva', '+5511987654321', 'maria', null, null, null, false, 'v1', false, false, '{}');
    raise exception 'aceitou sem ciência do aviso'; exception when invalid_parameter_value then null; end;
  begin perform registrar_lead('Maria Silva', '+5511987654321', 'maria', null, null, null, true, 'v1', false, true, '{}');
    raise exception 'aceitou canal e-mail sem e-mail'; exception when invalid_parameter_value then null; end;
end $$;

do $$
declare v jsonb;
begin
  v := registrar_lead('João Pereira', '+5521999990000', 'joao', null, null, null, true, 'v1', false, false, '{}');
  begin perform salvar_diagnostico((v->>'id')::uuid, v->>'token', '{"oferta":3,"bio":2,"destaques":2,"conteudo":2,"confianca":2,"conversao":2,"ia":2}', '{"anuncios":2,"publico":2,"medicao":2,"orcamento":2}', 'nao');
    raise exception 'aceitou resposta fora da escala'; exception when invalid_parameter_value then null; end;
  begin perform salvar_diagnostico((v->>'id')::uuid, v->>'token', '{"oferta":2}', '{"anuncios":2,"publico":2,"medicao":2,"orcamento":2}', 'nao');
    raise exception 'aceitou incompleto'; exception when invalid_parameter_value then null; end;
  begin perform salvar_diagnostico((v->>'id')::uuid, v->>'token', '{"oferta":2,"bio":2,"destaques":2,"conteudo":2,"confianca":2,"conversao":2,"ia":2}', null, 'sim');
    raise exception 'aceitou sem tráfego'; exception when invalid_parameter_value then null; end;
  begin perform salvar_diagnostico((v->>'id')::uuid, v->>'token', '{"oferta":2,"bio":2,"destaques":2,"conteudo":2,"confianca":2,"conversao":2,"ia":2}', '{"anuncios":2,"publico":2,"medicao":2,"oferta":2}', 'sim');
    raise exception 'aceitou tráfego com pergunta do perfil'; exception when invalid_parameter_value then null; end;
  begin perform salvar_diagnostico((v->>'id')::uuid, v->>'token', '{"oferta":2,"bio":2,"destaques":2,"conteudo":2,"confianca":2,"conversao":2,"ia":2}', '{"anuncios":2,"publico":2,"medicao":2,"orcamento":2}', 'talvez');
    raise exception 'aceitou interesse inválido'; exception when invalid_parameter_value then null; end;
  if salvar_diagnostico((v->>'id')::uuid, v->>'token', '{"oferta":2,"bio":2,"destaques":2,"conteudo":2,"confianca":2,"conversao":2,"ia":2}', '{"anuncios":2,"publico":2,"medicao":2,"orcamento":2}', 'nao')
     <> '{"pontos":14,"percentual":100,"categoria":"boa_base","prioridades":[],
          "trafego":{"pontos":8,"percentual":100,"categoria":"estruturado","prioridades":[]},"frente":"otimizacao"}'::jsonb then
    raise exception 'cálculo 100%% errado';
  end if;
  -- 100% no perfil e só a pergunta de interesse "sim": qualificado pelo interesse
  if (select qualificado from vw_leads where id = (v->>'id')::uuid) then
    raise exception 'não deveria ser qualificado (100%% nas duas, sem interesse)';
  end if;
  -- diagnóstico antigo (sem tráfego) mantém a regra anterior de abordagem
  update diagnosticos set respostas_trafego = null, pontos_trafego = null, percentual_trafego = null,
    categoria_trafego = null, prioridades_trafego = null, interesse_trafego = null
  where lead_id = (v->>'id')::uuid;
  if (select abordagem from vw_leads where id = (v->>'id')::uuid) <> 'trafego' then
    raise exception 'diagnóstico antigo com abordagem errada';
  end if;
end $$;

-- 4. Duplicidade controlada e freio
do $$
declare i int; v_id uuid;
begin
  for i in 1..4 loop
    perform registrar_lead('Maria da Silva', '+5511987654321', 'maria.doces', null, null, null, true, 'v1', false, false, '{}');
  end loop;
  begin perform registrar_lead('Maria da Silva', '+5511987654321', 'maria.doces', null, null, null, true, 'v1', false, false, '{}');
    raise exception 'freio não funcionou'; exception when program_limit_exceeded then null; end;
  select (valor->>'id')::uuid into v_id from ctx where chave = 'lead';
  if (select count(*) from leads where cadastro_original_id = v_id) <> 4 then
    raise exception 'recadastros não ligados ao original';
  end if;
end $$;

-- 5. Painel: status com autor no histórico, revogação, sem forjar consentimento
do $$
declare v_id uuid;
begin
  select (valor->>'id')::uuid into v_id from ctx where chave = 'lead';
  perform admin_atualizar_lead(v_id, 'dona@exemplo.com', 'matriculado', 'Fechou janeiro', true, false);
  if not exists (select 1 from historico_lead where lead_id = v_id and evento = 'status' and para = 'matriculado' and alterado_por = 'dona@exemplo.com') then
    raise exception 'histórico sem autor';
  end if;
  if (select observacoes from leads where id = v_id) <> 'Fechou janeiro' then raise exception 'obs não salva'; end if;
  perform admin_atualizar_lead(v_id, 'dona@exemplo.com', null, null, false, true);
  if (select autoriza_mensagens or canal_whatsapp or mensagens_revogadas_em is null from leads where id = v_id) then
    raise exception 'revogação não aplicada';
  end if;
  begin update leads set autoriza_mensagens = true, canal_whatsapp = true where id = v_id;
    raise exception 'consentimento forjado'; exception when insufficient_privilege then null; end;
  begin perform admin_atualizar_lead(v_id, 'x', 'inexistente', null, false, false);
    raise exception 'status inválido aceito'; exception when invalid_text_representation then null; end;
  begin perform admin_salvar_config('link_contato', 'javascript:alert(1)', 'x');
    raise exception 'link não https aceito'; exception when check_violation then null; end;
  perform admin_salvar_config('link_contato', 'https://wa.me/5511900000000', 'dona@exemplo.com');
  if (select atualizado_por from configuracoes where chave = 'link_contato') <> 'dona@exemplo.com' then
    raise exception 'autor da configuração não registrado';
  end if;
  if aplicar_retencao() <> 0 then raise exception 'retenção apagou recente'; end if;
end $$;

-- 5b. Métricas: eventos anônimos, lead só com o token certo, vendas nunca identifica
do $$
declare v jsonb; m jsonb;
begin
  select valor into v from ctx where chave = 'lead';
  perform registrar_evento('visita', 'inicio', null, null, '{"utm_source":"instagram","utm_content":"patricia_vianna"}');
  perform registrar_evento('clique_mentoria', 'resultado', (v->>'id')::uuid, v->>'token', '{}');
  perform registrar_evento('clique_mentoria', 'resultado', (v->>'id')::uuid, 'token-falso', '{}');
  perform registrar_evento('visita', 'vendas', null, null, '{"utm_source":"diagnostico"}');
  perform registrar_evento('clique_compra', 'vendas', (v->>'id')::uuid, v->>'token', '{"utm_source":"diagnostico"}');
  if (select count(*) from eventos where lead_id = (v->>'id')::uuid) <> 1 then
    raise exception 'clique associado sem token válido, ou evento de vendas identificado';
  end if;
  begin perform registrar_evento('clique_compra', 'resultado', null, null, '{}');
    raise exception 'clique de compra fora da página de vendas aceito'; exception when invalid_parameter_value then null; end;
  begin perform registrar_evento('clique_mentoria', 'vendas', null, null, '{}');
    raise exception 'evento inválido na página de vendas aceito'; exception when invalid_parameter_value then null; end;
  m := metricas_funil(30);
  if (m->>'visitas')::int <> 1 or (m->>'cliques_mentoria')::int <> 2 or (m->>'leads_clicaram')::int <> 1
     or (m->>'vendas_visitas')::int <> 1 or (m->>'vendas_compra')::int <> 1 then
    raise exception 'funil errado: %', m;
  end if;
  if not exists (select 1 from jsonb_array_elements(m->'por_origem') o
                 where o->>'origem' = 'diagnostico' and (o->>'vendas_compra')::int = 1) then
    raise exception 'origem da página de vendas não agrupada: %', m->'por_origem';
  end if;
end $$;

-- 5c. Parte 3 · Seu momento: só com token, só opções válidas, selo de potencial alto
do $$
declare v jsonb; m jsonb;
begin
  select valor into v from ctx where chave = 'lead';
  begin perform salvar_momento((v->>'id')::uuid, 'token-falso', '15k_50k', 'ate_300', 'individual');
    raise exception 'momento com token falso aceito'; exception when insufficient_privilege then null; end;
  begin perform salvar_momento((v->>'id')::uuid, v->>'token', '1 milhão', 'ate_300', 'individual');
    raise exception 'faixa inválida aceita'; exception when invalid_parameter_value then null; end;
  perform salvar_momento((v->>'id')::uuid, v->>'token', '15k_50k', 'ate_300', 'individual');
  if not (select potencial_alto from vw_leads where id = (v->>'id')::uuid) then
    raise exception 'deveria ter potencial alto';
  end if;
  m := metricas_momento(30);
  if (m->>'responderam')::int <> 1 or (m->>'potencial_alto')::int <> 1 or (m->'faturamento'->>'15k_50k')::int <> 1 then
    raise exception 'métricas do momento erradas: %', m;
  end if;
  perform salvar_momento((v->>'id')::uuid, v->>'token', 'nao_informado', 'nao_informado', 'sozinho');
  if (select potencial_alto from vw_leads where id = (v->>'id')::uuid) then
    raise exception 'não deveria ter potencial alto';
  end if;
end $$;

-- 5d. Cadastro manual pelo painel: sem ciência forjada, sem autorização, com autor e histórico
do $$
declare v_id uuid; l record;
begin
  v_id := admin_criar_lead('dona@exemplo.com', 'Maurício Móveis', '+55 21 99611-2570', null, null,
    'Móveis Inteligentes', 'Móveis planejados', 'Empresários SA', 'contatado', 'Veio por indicação', 'dona@exemplo.com', current_date + 1);
  select * into l from vw_leads where id = v_id;
  if l.aviso_privacidade_em is not null or l.autoriza_mensagens or l.cadastrado_por <> 'dona@exemplo.com'
     or l.origem <> 'Empresários SA' or l.status <> 'contatado' or l.instagram is not null or l.diagnostico_concluido then
    raise exception 'cadastro manual errado: %', row_to_json(l);
  end if;
  if not exists (select 1 from historico_lead where lead_id = v_id and evento = 'cadastro_manual' and alterado_por = 'dona@exemplo.com') then
    raise exception 'cadastro manual sem histórico';
  end if;
  begin perform admin_criar_lead('dona@exemplo.com', 'Fulano', '123', null, null, null, null, null, null, null, null, null);
    raise exception 'WhatsApp inválido aceito'; exception when invalid_parameter_value then null; end;
  -- o diagnóstico continua exigindo ciência do aviso e Instagram
  begin insert into leads (nome, whatsapp, versao_aviso, token_hash) values ('Sem Aviso', '+5521999990000', 'x', 'x');
    raise exception 'lead sem aviso e sem autor aceito'; exception when check_violation or not_null_violation then null; end;
  delete from leads where id = v_id;
end $$;

-- 5e. Status "Recusado": data gravada pelo banco, histórico com autor, data some se sair do status
do $$
declare v_id uuid; v_data timestamptz;
begin
  select (valor->>'id')::uuid into v_id from ctx where chave = 'lead';
  perform admin_atualizar_lead(v_id, 'dona@exemplo.com', 'recusado', null, false, false);
  select recusado_em into v_data from vw_leads where id = v_id;
  if v_data is null or v_data < now() - interval '1 minute' then raise exception 'recusa sem data'; end if;
  if not exists (select 1 from historico_lead where lead_id = v_id and evento = 'status' and para = 'recusado' and alterado_por = 'dona@exemplo.com') then
    raise exception 'recusa sem histórico';
  end if;
  -- mudar só a observação não mexe na data da recusa
  perform admin_atualizar_lead(v_id, 'dona@exemplo.com', null, 'Disse que não é o momento', true, false);
  if (select recusado_em from leads where id = v_id) is distinct from v_data then raise exception 'data da recusa mudou sem mudar status'; end if;
  perform admin_atualizar_lead(v_id, 'dona@exemplo.com', 'matriculado', null, false, false);
  if (select recusado_em from leads where id = v_id) is not null then raise exception 'data da recusa ficou após mudar status'; end if;
  v_id := admin_criar_lead('dona@exemplo.com', 'Recusou Direto', '+55 21 99611-0000', null, null,
    null, null, null, 'recusado', null, null, null);
  if (select recusado_em from leads where id = v_id) is null then raise exception 'cadastro manual recusado sem data'; end if;
  delete from leads where id = v_id;
end $$;

-- 6. Retenção
update leads set criado_em = now() - interval '25 months';
do $$
begin
  if aplicar_retencao() <> 5 then raise exception 'retenção deveria apagar 5'; end if;
  if (select count(*) from leads) <> 1 then raise exception 'matrícula deveria ficar'; end if;
end $$;
