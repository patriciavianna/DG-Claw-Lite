import { useEffect, useState } from "react";
import { chamarApi, mensagemDeErro } from "../lib/servidor";
import { Aviso, Botao, Carregando } from "../components/ui";

interface Config {
  chave: string;
  valor: string;
  descricao: string | null;
  atualizado_em: string;
}

const ROTULOS: Record<string, string> = {
  link_mentoria: "Link da página da mentoria",
  link_contato: "Destino do botão “Quero conversar com a equipe”",
  controlador_nome: "Responsável pelos dados (aviso de privacidade)",
  contato_privacidade: "E-mail para assuntos de privacidade",
  limite_qualificado: "Limite de lead qualificado (%)",
  retencao_meses: "Retenção dos cadastros (meses)",
};

const ORDEM = Object.keys(ROTULOS);

function validar(chave: string, valor: string): string {
  const v = valor.trim();
  if (chave.startsWith("link_") && v && !/^https:\/\/[^\s<>"']+$/.test(v))
    return "Use um endereço completo começando com https://";
  if ((chave === "limite_qualificado" || chave === "retencao_meses") && !/^[0-9]{1,3}$/.test(v))
    return "Informe um número inteiro.";
  if (chave === "limite_qualificado" && Number(v) > 100) return "Use um valor de 0 a 100.";
  if (chave === "retencao_meses" && Number(v) < 1) return "Use pelo menos 1 mês.";
  return "";
}

export function Configuracoes() {
  const [itens, setItens] = useState<Config[] | null>(null);
  const [valores, setValores] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<Record<string, { tipo: "erro" | "sucesso"; texto: string }>>({});
  const [retencao, setRetencao] = useState<{ tipo: "erro" | "sucesso"; texto: string } | null>(null);
  const [rodando, setRodando] = useState(false);

  useEffect(() => {
    chamarApi<Config[]>("/api/admin/config")
      .catch(() => [] as Config[])
      .then((data) => {
        const lista = data.sort((a, b) => ORDEM.indexOf(a.chave) - ORDEM.indexOf(b.chave));
        setItens(lista);
        setValores(Object.fromEntries(lista.map((c) => [c.chave, c.valor])));
      });
  }, []);

  const salvar = async (chave: string) => {
    const valor = (valores[chave] ?? "").trim();
    const erro = validar(chave, valor);
    if (erro) return setMsg((m) => ({ ...m, [chave]: { tipo: "erro", texto: erro } }));
    try {
      await chamarApi("/api/admin/config", { metodo: "PUT", corpo: { chave, valor } });
      setMsg((m) => ({ ...m, [chave]: { tipo: "sucesso", texto: "Salvo." } }));
    } catch (e) {
      setMsg((m) => ({ ...m, [chave]: { tipo: "erro", texto: mensagemDeErro(e) } }));
    }
  };

  const aplicarRetencao = async () => {
    if (!window.confirm("Apagar agora os cadastros mais antigos que o prazo de retenção (exceto matrículas)?")) return;
    setRodando(true);
    try {
      const r = await chamarApi<{ apagados: number }>("/api/admin/retencao", { metodo: "POST", corpo: {} });
      setRetencao({ tipo: "sucesso", texto: `${r.apagados} cadastro(s) antigo(s) excluído(s).` });
    } catch (e) {
      setRetencao({ tipo: "erro", texto: mensagemDeErro(e) });
    } finally {
      setRodando(false);
    }
  };

  if (!itens) return <Carregando />;

  return (
    <div className="max-w-3xl space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold">Configurações</h1>
        <p className="text-sm text-cinza-texto">
          Os links e os dados do aviso de privacidade aparecem para os visitantes assim que forem salvos.
        </p>
      </div>

      {itens.map((c) => (
        <div key={c.chave} className="rounded-2xl bg-branco p-4">
          <label htmlFor={`cfg-${c.chave}`} className="font-semibold">{ROTULOS[c.chave] ?? c.chave}</label>
          {c.descricao && <p className="mt-0.5 text-xs text-cinza-texto">{c.descricao}</p>}
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input
              id={`cfg-${c.chave}`}
              value={valores[c.chave] ?? ""}
              onChange={(e) => setValores((v) => ({ ...v, [c.chave]: e.target.value }))}
              inputMode={["limite_qualificado", "retencao_meses"].includes(c.chave) ? "numeric" : undefined}
              placeholder={c.chave === "link_contato" ? "https://wa.me/55... ou https://calendly.com/..." : ""}
              className="min-h-11 flex-1 rounded-xl border border-cinza-borda px-3 text-sm focus:border-preto focus:outline-none focus:ring-2 focus:ring-amarelo/60"
            />
            <Botao onClick={() => salvar(c.chave)}>Salvar</Botao>
          </div>
          {msg[c.chave] && <Aviso tipo={msg[c.chave].tipo} className="mt-2">{msg[c.chave].texto}</Aviso>}
        </div>
      ))}

      <div className="rounded-2xl border border-red-200 bg-branco p-4">
        <p className="font-semibold">Rotina de retenção</p>
        <p className="mt-0.5 text-sm text-cinza-texto">
          Exclui cadastros mais antigos que o prazo acima, exceto matrículas. Ela já roda sozinha todo
          dia; este botão executa agora.
        </p>
        <Botao variante="perigo" className="mt-3" onClick={aplicarRetencao} carregando={rodando}>
          Aplicar retenção agora
        </Botao>
        {retencao && <Aviso tipo={retencao.tipo} className="mt-2">{retencao.texto}</Aviso>}
      </div>
    </div>
  );
}
