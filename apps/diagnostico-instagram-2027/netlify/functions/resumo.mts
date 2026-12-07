// Resumo diário para o aviso automático: só NÚMEROS das últimas 24 horas,
// nunca nome, telefone ou e-mail. Protegido por uma chave (variável RESUMO_TOKEN,
// guardada só no servidor). Sem a variável configurada, a rota fica desligada.
import type { Config } from "@netlify/functions";
import { timingSafeEqual } from "node:crypto";
import { db } from "../lib/db.ts";
import { erro, json, tratarErro } from "../lib/http.ts";

function chaveConfere(req: Request): boolean {
  const esperada = process.env.RESUMO_TOKEN ?? "";
  const recebida = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (esperada.length < 32 || recebida.length !== esperada.length) return false;
  return timingSafeEqual(Buffer.from(recebida), Buffer.from(esperada));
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
        (select count(distinct whatsapp) from vw_leads)                               as total_leads`;
    return json({ periodo: "últimas 24 horas", ...r });
  } catch (e) {
    return tratarErro(e);
  }
};

export const config: Config = { path: "/api/resumo" };
