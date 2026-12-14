/**
 * Em qual banco estamos — fonte única do ref do piloto e da trava usada pelos
 * scripts que gravam em banco, pelo `pnpm dev` e pelo selo "DEV" da topbar
 * (ver docs/ambientes.md).
 */

/** Projeto Supabase que a escola usa de verdade (São Paulo). */
export const REF_PILOTO = "rftbkbpirieoymktwutn";

/** Projeto antigo (Oregon): cópia de segurança do piloto, também intocável. */
export const REF_PILOTO_ANTIGO = "wmxugjbqivihqzcumifi";

const REFS_PROTEGIDOS: readonly string[] = [REF_PILOTO, REF_PILOTO_ANTIGO];

type Variaveis = Record<string, string | undefined>;

/** Ref do projeto a partir da URL; "local" para um Supabase na própria máquina. */
export function refDaUrl(url: string | undefined): string | null {
  if (!url) return null;
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
  if (host === "localhost" || host === "127.0.0.1") return "local";
  return /^([a-z]{20})\.supabase\.co$/.exec(host)?.[1] ?? null;
}

export function verificarAmbienteDev(
  env: Variaveis,
  url: string | undefined = env.NEXT_PUBLIC_SUPABASE_URL,
): { ok: true; ref: string } | { ok: false; mensagem: string } {
  const bloquear = (motivo: string) => ({
    ok: false as const,
    mensagem: `Bloqueado: este script só roda no ambiente de desenvolvimento. ${motivo}`,
  });

  const ref = refDaUrl(url);
  if (ref && REFS_PROTEGIDOS.includes(ref)) return bloquear(`Destino atual: piloto (ref ${ref}).`);
  if (!ref) {
    return bloquear(
      url
        ? "Destino atual: desconhecido (a URL do Supabase não é um projeto reconhecível)."
        : "Destino atual: nenhum (falta NEXT_PUBLIC_SUPABASE_URL em .env.development.local).",
    );
  }
  if (env.PERTENCY_ENV !== "development") {
    return bloquear(`Falta PERTENCY_ENV=development. Destino atual: ref ${ref}.`);
  }
  return { ok: true, ref };
}
