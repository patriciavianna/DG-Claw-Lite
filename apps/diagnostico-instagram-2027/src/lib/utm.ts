// Preserva os parâmetros UTM desde a chegada à página até o cadastro.
const CHAVE = "dim-origem";
const CAMPOS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;

export type Origem = Partial<Record<(typeof CAMPOS)[number] | "referrer", string>>;

export function capturarOrigem(): void {
  try {
    const params = new URLSearchParams(window.location.search);
    const novos: Origem = {};
    for (const c of CAMPOS) {
      const v = params.get(c);
      if (v) novos[c] = v.slice(0, 150);
    }
    const externo =
      document.referrer && !document.referrer.startsWith(window.location.origin)
        ? new URL(document.referrer).hostname
        : "";
    if (externo) novos.referrer = externo;
    // Uma nova campanha na URL substitui a anterior; sem UTM, mantém a da chegada.
    const temUtm = CAMPOS.some((c) => novos[c]);
    if (temUtm || !sessionStorage.getItem(CHAVE)) {
      sessionStorage.setItem(CHAVE, JSON.stringify(novos));
    }
  } catch {
    /* navegação privada sem storage: segue sem origem */
  }
}

export function lerOrigem(): Origem {
  try {
    return JSON.parse(sessionStorage.getItem(CHAVE) ?? "{}") as Origem;
  } catch {
    return {};
  }
}
