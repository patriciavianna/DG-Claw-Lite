// Gera SQL que confere, para as 2.187 combinações de respostas, que a função
// calcular_diagnostico do banco devolve o mesmo que src/lib/diagnostico.ts.
import { calcularResultado, decodificarRespostas } from "../../src/lib/diagnostico.ts";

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
console.log(`do $$
declare n int;
begin
  select count(*) into n from (values ${linhas.join(",\n")}) t(resp, esperado)
  where public.calcular_diagnostico(resp) <> esperado;
  if n > 0 then raise exception 'banco e app divergem em % combinações', n; end if;
end $$;`);
