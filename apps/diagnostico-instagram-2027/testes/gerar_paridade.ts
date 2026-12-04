// Gera SQL que confere, para as 2.187 combinações de respostas, que a função
// calcular_diagnostico do banco devolve o mesmo que src/lib/diagnostico.ts.
// Também confere as 81 combinações da frente de tráfego (calcular_trafego) e a
// frente prioritária (_frente_prioritaria) para todos os pares de percentuais possíveis.
import {
  calcularResultado,
  calcularTrafego,
  decodificarCompartilhado,
  decodificarRespostas,
  frentePrioritaria,
} from "../src/lib/diagnostico.ts";

const linhas: string[] = [];
for (let n = 0; n < 3 ** 7; n++) {
  const resp = decodificarRespostas(n.toString(3).padStart(7, "0"))!;
  const r = calcularResultado(resp);
  const esperado = {
    pontos: r.pontos,
    percentual: r.percentual,
    categoria: r.categoria.id,
    prioridades: r.prioridades.map((p) => p.pergunta.id),
  };
  linhas.push(`('${JSON.stringify(resp)}'::jsonb, '${JSON.stringify(esperado)}'::jsonb)`);
}
const linhasT: string[] = [];
const percT = new Set<number>();
for (let n = 0; n < 3 ** 4; n++) {
  const t = decodificarCompartilhado("2222222" + n.toString(3).padStart(4, "0"))!.trafego!;
  const r = calcularTrafego(t);
  percT.add(r.percentual);
  const esperado = {
    pontos: r.pontos,
    percentual: r.percentual,
    categoria: r.categoria.id,
    prioridades: r.prioridades.map((p) => p.pergunta.id),
  };
  linhasT.push(`('${JSON.stringify(t)}'::jsonb, '${JSON.stringify(esperado)}'::jsonb)`);
}
const percP = new Set<number>();
for (let n = 0; n < 3 ** 7; n++) percP.add(calcularResultado(decodificarRespostas(n.toString(3).padStart(7, "0"))!).percentual);
const linhasF: string[] = [];
for (const p of percP) for (const t of percT) linhasF.push(`(${p}, ${t}, '${frentePrioritaria(p, t)}')`);

console.log(`do $$
declare n int;
begin
  select count(*) into n from (values ${linhasT.join(",\n")}) t(resp, esperado)
  where public.calcular_trafego(resp) <> esperado;
  if n > 0 then raise exception 'tráfego: banco e app divergem em % combinações', n; end if;
  select count(*) into n from (values ${linhasF.join(",\n")}) t(p, tr, esperado)
  where public._frente_prioritaria(p, tr) <> esperado;
  if n > 0 then raise exception 'frente prioritária: banco e app divergem em % pares', n; end if;
end $$;`);

console.log(`do $$
declare n int;
begin
  select count(*) into n from (values ${linhas.join(",\n")}) t(resp, esperado)
  where public.calcular_diagnostico(resp) <> esperado;
  if n > 0 then raise exception 'banco e app divergem em % combinações', n; end if;
end $$;`);
