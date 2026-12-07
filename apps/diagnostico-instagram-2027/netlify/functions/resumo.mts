// Resumo diário para o aviso automático: só NÚMEROS das últimas 24 horas,
// nunca nome, telefone ou e-mail. Protegido por uma chave (variável RESUMO_TOKEN,
// guardada só no servidor). Sem a variável configurada, a rota fica desligada.
import type { Config } from "@netlify/functions";
import { timingSafeEqual } from "node:crypto";
import { db } from "../lib/db.ts";
import { erro, json, tratarErro } from "../lib/http.ts";

function igual(recebida: string, esperada: string): boolean {
  if (esperada.length < 32 || recebida.length !== esperada.length) return false;
  return timingSafeEqual(Buffer.from(recebida), Buffer.from(esperada));
}

/** A chave pode vir no cabeçalho "X-Resumo-Chave" (usado pela rotina diária) ou em "Authorization: Bearer". */
function chaveConfere(req: Request): boolean {
  const esperada = process.env.RESUMO_TOKEN ?? "";
  const propria = (req.headers.get("X-Resumo-Chave") ?? "").trim();
  const bearer = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  return igual(propria, esperada) || igual(bearer, esperada);
}

export default async (req: Request) => {
  if (req.method !== "GET") return erro("Método não permitido.", 405);
  if (!chaveConfere(req)) return erro("Não autorizado.", 401);
  try {
    const [r] = await db.sql<Record<string, number>>`
      with l as (select * from vw_leads where criado_em >= now() - interval '24 hours'),
           e as (select * from eventos  where criado_em >= now() - interval '24 hours')
      select
        (select count(distinct whatsapp) from l)                                      as leads_novos,
        (select count(distinct whatsapp) from l where diagnostico_concluido)          as diagnosticos,
        (select count(distinct whatsapp) from l where qualificado)                    as qualificados,
        (select count(distinct whatsapp) from l where potencial_alto)                 as potencial_alto,
        (select count(*) from vw_leads where contato_solicitado_em >= now() - interval '24 hours') as pedidos_conversa,
        (select count(*) from e where pagina = 'vendas' and tipo = 'visita')          as visitas_pagina_vendas,
        (select count(*) from e where tipo = 'clique_compra')                         as cliques_reservar_vaga,
        (select count(distinct whatsapp) from vw_leads)                               as total_leads,
        (select count(distinct whatsapp) from l where interesse_trafego = 'sim')      as querem_aprender_trafego`;
    // O que os leads novos precisam (frente prioritária) e de onde vieram (anúncio pago × orgânico × direto).
    const precisam = await db.sql<{ frente: string; leads: number }>`
      select abordagem as frente, count(distinct whatsapp) as leads
      from vw_leads where criado_em >= now() - interval '24 hours' and abordagem is not null
      group by 1 order by 2 desc`;
    const vieram = await db.sql<{ canal: string; leads: number }>`
      select case
               when nullif(utm_source, '') is null then 'direto'
               when coalesce(utm_medium, '') ~* '(impulsion|ads|cpc|pago|paid|anuncio|anúncio)' then 'pago'
               else 'organico'
             end as canal,
             count(distinct whatsapp) as leads
      from vw_leads where criado_em >= now() - interval '24 hours'
      group by 1 order by 2 desc`;
    const origens = await db.sql<{ origem: string; conteudo: string | null; leads: number }>`
      select origem, nullif(coalesce(utm_content, utm_medium), '') as conteudo, count(distinct whatsapp) as leads
      from vw_leads where criado_em >= now() - interval '24 hours'
      group by 1, 2 order by 3 desc limit 5`;
    return json({
      periodo: "últimas 24 horas",
      ...r,
      // ambas = perfil + tráfego; organizacao = organizar o perfil (orgânico); trafego = aprender tráfego pago;
      // otimizacao = as duas frentes já estão boas
      precisam,
      // pago = utm_medium de anúncio/impulsionado; organico = veio com UTM sem ser anúncio (Reels, bio, Stories,
      // ManyChat, página de vendas); direto = sem UTM
      vieram,
      principais_origens: origens,
    });
  } catch (e) {
    return tratarErro(e);
  }
};

export const config: Config = { path: "/api/resumo" };
