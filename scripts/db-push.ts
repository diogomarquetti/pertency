/**
 * Aplica as migrations pendentes no banco de **desenvolvimento**.
 *
 *   pnpm db:push --dry-run   só mostra o que seria aplicado
 *   pnpm db:push             aplica
 *
 * Confere que a CLI está ligada (`supabase link`) ao mesmo projeto do
 * `.env.development.local`. Levar migration ao piloto é um passo manual, à
 * parte (docs/ambientes.md).
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

import { carregarAmbienteDev, exigirAmbienteDev } from "./ambiente";

const ARQUIVO_LINK = "supabase/.temp/project-ref";
// Só flags que não mudam o destino do comando.
const FLAGS_ACEITAS = ["--dry-run", "--include-all"];

function abortar(mensagem: string): never {
  console.error(`✗ ${mensagem}`);
  process.exit(1);
}

const args = process.argv.slice(2);
const recusada = args.find((arg) => !FLAGS_ACEITAS.includes(arg));
if (recusada) abortar(`Opção não aceita: ${recusada}. Use apenas ${FLAGS_ACEITAS.join(" ou ")}.`);

carregarAmbienteDev();
const ref = exigirAmbienteDev();
const ligado = existsSync(ARQUIVO_LINK) ? readFileSync(ARQUIVO_LINK, "utf8").trim() : "";
if (ligado !== ref) {
  abortar(
    `A CLI está ligada a outro projeto (ref ${ligado || "nenhum"}), não ao dev (ref ${ref}). ` +
      `Rode: supabase link --project-ref ${ref}`,
  );
}

const resultado = spawnSync("supabase", ["db", "push", "--linked", ...args], { stdio: "inherit" });
process.exit(resultado.status ?? 1);
