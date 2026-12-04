import { useEffect, useState } from "react";
import { lerConfigServidor } from "./servidor";

export interface ConfigPublica {
  link_mentoria: string;
  link_contato: string;
  controlador_nome: string;
  contato_privacidade: string;
  retencao_meses: string;
}

export const CONFIG_PADRAO: ConfigPublica = {
  link_mentoria: "https://divulgacaoemmaos.netlify.app/",
  link_contato: "",
  controlador_nome: "",
  contato_privacidade: "",
  retencao_meses: "24",
};

/** Só aceita links https (evita "javascript:" e similares). */
export function linkSeguro(v: string | undefined): string {
  return v && /^https:\/\/[^\s<>"']+$/.test(v) ? v : "";
}

let cache: Promise<ConfigPublica> | null = null;

export function carregarConfig(): Promise<ConfigPublica> {
  cache ??= lerConfigServidor().then((dados) => {
    const cfg = { ...CONFIG_PADRAO };
    for (const [chave, valor] of Object.entries(dados ?? {})) {
      if (chave in cfg && typeof valor === "string") (cfg as Record<string, string>)[chave] = valor;
    }
    cfg.link_mentoria = linkSeguro(cfg.link_mentoria) || CONFIG_PADRAO.link_mentoria;
    cfg.link_contato = linkSeguro(cfg.link_contato);
    return cfg;
  });
  return cache;
}

export function useConfig(): ConfigPublica | null {
  const [cfg, setCfg] = useState<ConfigPublica | null>(null);
  useEffect(() => {
    let vivo = true;
    carregarConfig().then((c) => vivo && setCfg(c));
    return () => {
      vivo = false;
    };
  }, []);
  return cfg;
}
