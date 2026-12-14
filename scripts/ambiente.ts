/**
 * Porta de entrada dos scripts que gravam em banco. Eles leem só o
 * `.env.development.local` — nunca o `.env.local`, que aponta para o piloto.
 * Variável já definida no terminal tem precedência sobre o arquivo, e passa
 * pela mesma trava (lib/ambiente.ts).
 */
import { existsSync } from "node:fs";

import { verificarAmbienteDev } from "../lib/ambiente";

export const ARQUIVO_DEV = ".env.development.local";

export function carregarAmbienteDev() {
  if (existsSync(ARQUIVO_DEV)) process.loadEnvFile(ARQUIVO_DEV);
}

/** Aborta o processo, antes de qualquer escrita, se o destino não for o dev. */
export function exigirAmbienteDev(url?: string): string {
  const resultado = verificarAmbienteDev(process.env, url ?? process.env.NEXT_PUBLIC_SUPABASE_URL);
  if (!resultado.ok) {
    console.error(`✗ ${resultado.mensagem}`);
    process.exit(1);
  }
  console.log(`Vai rodar em: dev (ref ${resultado.ref})`);
  return resultado.ref;
}
