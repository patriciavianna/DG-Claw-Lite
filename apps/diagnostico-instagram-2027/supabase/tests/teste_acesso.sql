-- Testes de acesso e de regras de negócio. Rodados por teste_local.sh.
-- Cada bloco falha (raise) se a regra não for respeitada.
\set ON_ERROR_STOP 1

-- Usuários de teste no "Auth"
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'dona@exemplo.com'),
  ('00000000-0000-0000-0000-00000000000b', 'curioso@exemplo.com');
insert into public.administradores (user_id, email, papel)
values ('00000000-0000-0000-0000-00000000000a', 'dona@exemplo.com', 'owner');

create temp table ctx (chave text primary key, valor text);
grant all on ctx to anon, authenticated;

-- 1. Visitante cadastra, salva diagnóstico e pede contato -----------------
set role anon;
select set_config('request.jwt.claim.sub', '', false);

insert into ctx
select 'lead', registrar_lead(
  'Maria  da Silva', '+55 (11) 98765-4321', '@Maria.Doces', 'Maria@Exemplo.com',
  'Doces da Maria', 'Confeitaria', true, 'v1-2026-12', true, false,
  '{"utm_source":"instagram","utm_medium":"organic","utm_campaign":"diagnostico2027","utm_content":"patricia_vianna"}'
)::text;

do $$
declare v jsonb; r jsonb;
begin
  select valor::jsonb into v from ctx where chave = 'lead';
  r := salvar_diagnostico((v->>'id')::uuid, v->>'token',
        '{"oferta":2,"bio":0,"destaques":1,"conteudo":1,"confianca":0,"conversao":0,"ia":2}');
  -- 6 pontos -> 43% -> desenvolvimento; prioridades: zeros por desempate (conversao, bio, confianca)
  if r->>'pontos' <> '6' or r->>'percentual' <> '43' or r->>'categoria' <> 'desenvolvimento'
     or r->'prioridades' <> '["conversao","bio","confianca"]'::jsonb then
    raise exception 'cálculo errado: %', r;
  end if;
  perform solicitar_contato((v->>'id')::uuid, v->>'token');
end $$;

-- 2. Visitante NÃO lê leads, diagnósticos, histórico, nem configs privadas -
do $$
begin
  begin perform * from public.leads;          raise exception 'anon leu leads';
  exception when insufficient_privilege then null; end;
  begin perform * from public.diagnosticos;   raise exception 'anon leu diagnosticos';
  exception when insufficient_privilege then null; end;
  begin perform * from public.vw_leads;       raise exception 'anon leu vw_leads';
  exception when insufficient_privilege then null; end;
  begin perform * from public.historico_lead; raise exception 'anon leu historico';
  exception when insufficient_privilege then null; end;
  begin perform * from public.administradores; raise exception 'anon leu administradores';
  exception when insufficient_privilege then null; end;
  begin insert into public.leads (nome) values ('x'); raise exception 'anon inseriu lead direto';
  exception when insufficient_privilege then null; end;
  begin perform aplicar_retencao(); raise exception 'anon rodou retenção';
  exception when insufficient_privilege then null; end;
  if exists (select 1 from public.configuracoes where chave = 'limite_qualificado') then
    raise exception 'anon leu configuração privada';
  end if;
  if not exists (select 1 from public.configuracoes where chave = 'link_mentoria') then
    raise exception 'anon não leu configuração pública';
  end if;
end $$;

-- 3. Token errado não grava nem pede contato ---------------------------------
do $$
declare v jsonb;
begin
  select valor::jsonb into v from ctx where chave = 'lead';
  begin
    perform salvar_diagnostico((v->>'id')::uuid, 'token-falso',
      '{"oferta":2,"bio":2,"destaques":2,"conteudo":2,"confianca":2,"conversao":2,"ia":2}');
    raise exception 'token falso aceito';
  exception when insufficient_privilege then null; end;
  begin
    perform solicitar_contato((v->>'id')::uuid, null);
    raise exception 'token nulo aceito';
  exception when insufficient_privilege then null; end;
end $$;

-- 4. Validação no servidor ---------------------------------------------------
do $$
begin
  begin perform registrar_lead('Maria', '+5511987654321', 'maria', null, null, null, true, 'v1', false, false, '{}');
    raise exception 'aceitou nome sem sobrenome';
  exception when invalid_parameter_value then null; end;
  begin perform registrar_lead('Maria Silva', '11987654321', 'maria', null, null, null, true, 'v1', false, false, '{}');
    raise exception 'aceitou WhatsApp sem DDI';
  exception when invalid_parameter_value then null; end;
  begin perform registrar_lead('Maria Silva', '+5511987654321', 'maria!!', null, null, null, true, 'v1', false, false, '{}');
    raise exception 'aceitou Instagram inválido';
  exception when invalid_parameter_value then null; end;
  begin perform registrar_lead('Maria Silva', '+5511987654321', 'maria', null, null, null, false, 'v1', false, false, '{}');
    raise exception 'aceitou sem ciência do aviso';
  exception when invalid_parameter_value then null; end;
  begin perform registrar_lead('Maria Silva', '+5511987654321', 'maria', null, null, null, true, 'v1', false, true, '{}');
    raise exception 'aceitou canal e-mail sem e-mail';
  exception when invalid_parameter_value then null; end;
end $$;

do $$
declare v jsonb;
begin
  v := registrar_lead('João Pereira', '+5521999990000', 'joao', null, null, null, true, 'v1', false, false, '{}');
  begin
    perform salvar_diagnostico((v->>'id')::uuid, v->>'token', '{"oferta":3,"bio":2,"destaques":2,"conteudo":2,"confianca":2,"conversao":2,"ia":2}');
    raise exception 'aceitou resposta fora da escala';
  exception when invalid_parameter_value then null; end;
  begin
    perform salvar_diagnostico((v->>'id')::uuid, v->>'token', '{"oferta":2}');
    raise exception 'aceitou diagnóstico incompleto';
  exception when invalid_parameter_value then null; end;
  -- 14/14: boa base, sem prioridades
  if salvar_diagnostico((v->>'id')::uuid, v->>'token',
       '{"oferta":2,"bio":2,"destaques":2,"conteudo":2,"confianca":2,"conversao":2,"ia":2}')
     <> '{"pontos":14,"percentual":100,"categoria":"boa_base","prioridades":[]}'::jsonb then
    raise exception 'cálculo 100%% errado';
  end if;
end $$;

-- 5. Duplicidade controlada e freio ------------------------------------------
do $$
declare i int;
begin
  for i in 1..4 loop
    perform registrar_lead('Maria da Silva', '+5511987654321', 'maria.doces', null, null, null, true, 'v1', false, false, '{}');
  end loop;
  begin
    perform registrar_lead('Maria da Silva', '+5511987654321', 'maria.doces', null, null, null, true, 'v1', false, false, '{}');
    raise exception 'freio de cadastros não funcionou';
  exception when program_limit_exceeded then null; end;
end $$;

-- 6. Usuário autenticado que NÃO é administrador não vê nada -----------------
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
do $$
begin
  if (select count(*) from public.vw_leads) <> 0 then raise exception 'não-admin viu leads'; end if;
  if (select count(*) from public.administradores) <> 0 then raise exception 'não-admin viu admins'; end if;
  update public.leads set status = 'matriculado';
  if found then raise exception 'não-admin alterou lead'; end if;
  begin perform aplicar_retencao(); raise exception 'não-admin rodou retenção';
  exception when insufficient_privilege then null; end;
end $$;

-- 7. Administrador vê, atualiza, não forja consentimento, não vê token -------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
do $$
declare v_id uuid; n int;
begin
  select count(*) into n from public.vw_leads;
  if n <> 6 then raise exception 'admin deveria ver 6 leads, viu %', n; end if;

  select id into v_id from public.vw_leads
  where instagram = 'maria.doces' and cadastro_original_id is null;
  if (select status from public.leads where id = v_id) <> 'reuniao_solicitada' then
    raise exception 'pedido de contato não mudou o status';
  end if;
  if not (select qualificado from public.vw_leads where id = v_id) then
    raise exception 'lead deveria ser qualificado';
  end if;
  if (select utm_campaign from public.vw_leads where id = v_id) <> 'diagnostico2027' then
    raise exception 'UTM não preservado';
  end if;
  if (select count(*) from public.vw_leads where whatsapp = '+5511987654321' and cadastro_original_id = v_id) <> 4 then
    raise exception 'recadastros não ligados ao original';
  end if;

  update public.leads set status = 'matriculado', observacoes = 'Fechou a turma de janeiro' where id = v_id;
  if not exists (select 1 from public.historico_lead where lead_id = v_id and evento = 'status' and para = 'matriculado'
                 and alterado_por = '00000000-0000-0000-0000-00000000000a') then
    raise exception 'histórico de status não registrado';
  end if;

  begin perform token_hash from public.leads limit 1; raise exception 'admin leu token_hash';
  exception when insufficient_privilege then null; end;

  -- revogar a autorização é permitido; conceder em nome do lead, não
  update public.leads set autoriza_mensagens = false where id = v_id;
  if (select canal_whatsapp or autoriza_mensagens or mensagens_revogadas_em is null from public.leads where id = v_id) then
    raise exception 'revogação não aplicada';
  end if;
  begin
    update public.leads set autoriza_mensagens = true, canal_whatsapp = true where id = v_id;
    raise exception 'admin conseguiu forjar autorização';
  exception when insufficient_privilege then null; end;

  begin update public.configuracoes set valor = 'javascript:alert(1)' where chave = 'link_contato';
    raise exception 'aceitou link não https';
  exception when check_violation then null; end;
  update public.configuracoes set valor = 'https://wa.me/5511900000000' where chave = 'link_contato';

  if aplicar_retencao() <> 0 then raise exception 'retenção apagou cadastro recente'; end if;
end $$;

reset role;
-- 8. Retenção apaga antigos não matriculados -----------------------------------
update public.leads set criado_em = now() - interval '25 months';
do $$
begin
  if public.aplicar_retencao() <> 5 then raise exception 'retenção deveria apagar 5'; end if;
  if (select count(*) from public.leads) <> 1 then raise exception 'matrícula deveria ficar'; end if;
end $$;
