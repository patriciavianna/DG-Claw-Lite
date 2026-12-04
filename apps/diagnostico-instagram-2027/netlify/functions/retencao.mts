// Rotina diária de retenção: apaga cadastros mais antigos que "retencao_meses"
// (configurável no painel), exceto matrículas.
import type { Config } from "@netlify/functions";
import { db } from "../lib/db.ts";

export default async () => {
  const [linha] = await db.sql<{ apagados: number }>`select aplicar_retencao() as apagados`;
  console.log(`Retenção aplicada: ${linha.apagados} cadastro(s) excluído(s).`);
};

export const config: Config = { schedule: "17 6 * * *" }; // todo dia, 6h17 UTC (3h17 em Brasília)
