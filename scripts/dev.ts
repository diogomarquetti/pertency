/**
 * Sobe o app local escolhendo o banco de propósito (ver docs/ambientes.md):
 *
 *   pnpm dev          banco de desenvolvimento (.env.development.local)
 *   pnpm dev:piloto   banco do piloto (.env.local), pedindo confirmação
 *
 * O Next carrega os dois arquivos e completa o que faltar em um com o outro.
 * Por isso as variáveis são montadas aqui, e o que não é do ambiente
 * escolhido vai vazio — o dev nunca herda uma chave do piloto.
 */
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { parseEnv } from "node:util";

import { refDaUrl, verificarAmbienteDev } from "../lib/ambiente";
import { ARQUIVO_DEV } from "./ambiente";

const ARQUIVO_PILOTO = ".env.local";

function ler(arquivo: string): Record<string, string> {
  return existsSync(arquivo) ? (parseEnv(readFileSync(arquivo, "utf8")) as Record<string, string>) : {};
}

function montarAmbiente(escolhido: Record<string, string>, outro: Record<string, string>) {
  const env: NodeJS.ProcessEnv = { ...process.env };
  for (const chave of Object.keys(outro)) env[chave] = "";
  for (const [chave, valor] of Object.entries(escolhido)) {
    if (valor !== "" || chave in outro) env[chave] = valor;
  }
  return env;
}

function abortar(mensagem: string): never {
  console.error(`✗ ${mensagem}`);
  process.exit(1);
}

async function main() {
  const args = process.argv.slice(2);
  const piloto = args.includes("--piloto");
  const dev = ler(ARQUIVO_DEV);
  const local = ler(ARQUIVO_PILOTO);
  const env = piloto ? montarAmbiente(local, dev) : montarAmbiente(dev, local);

  if (piloto) {
    console.log(`\n⚠️  PILOTO (ref ${refDaUrl(env.NEXT_PUBLIC_SUPABASE_URL) ?? "?"}) — banco real da escola.`);
    console.log("Tudo o que for salvo no app vale de verdade.\n");
    const terminal = createInterface({ input: process.stdin, output: process.stdout });
    const resposta = await terminal.question('Digite "piloto" para continuar: ');
    terminal.close();
    if (resposta.trim() !== "piloto") abortar("Cancelado.");
    env.PERTENCY_ENV = "";
  } else {
    const resultado = verificarAmbienteDev(env);
    if (!resultado.ok) abortar(resultado.mensagem);
    for (const chave of ["NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"]) {
      if (!env[chave]) abortar(`Falta ${chave} em ${ARQUIVO_DEV}.`);
    }
    console.log(`Banco: dev (ref ${resultado.ref})`);
  }

  const next = spawn("next", ["dev", ...args.filter((arg) => arg !== "--piloto")], { stdio: "inherit", env });
  next.on("exit", (codigo) => process.exit(codigo ?? 1));
}

main();
