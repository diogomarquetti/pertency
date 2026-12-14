/**
 * Dados de referência que não vêm das migrations: os componentes curriculares
 * foram inseridos à mão no banco original. Num banco novo, sem eles, as
 * matrizes do Ensino Fundamental ficam vazias (a migration
 * 20261027090100_turma_ef_ciclo_matriz.sql não acha o que vincular).
 * Chamado pelo seed de desenvolvimento; idempotente.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

// Mesmas áreas e ordem da migration citada acima.
const COMPONENTES = [
  { nome: "Português", area: "Linguagens" },
  { nome: "Arte", area: "Linguagens" },
  { nome: "Educação Física", area: "Linguagens" },
  { nome: "Matemática", area: "Matemática" },
  { nome: "Ciências", area: "Ciências da Natureza" },
  { nome: "Geografia", area: "Ciências Humanas" },
  { nome: "História", area: "Ciências Humanas" },
];

export async function garantirComponentesCurriculares(supabase: SupabaseClient) {
  console.log("Componentes curriculares:");
  const { error: erroComponentes } = await supabase
    .from("componentes_curriculares")
    .upsert(COMPONENTES.map(({ nome }) => ({ nome })), { onConflict: "nome", ignoreDuplicates: true });
  if (erroComponentes) throw erroComponentes;

  const { data: componentes, error: erroLeitura } = await supabase.from("componentes_curriculares").select("id, nome");
  if (erroLeitura) throw erroLeitura;
  const { data: matrizes, error: erroMatrizes } = await supabase
    .from("matrizes_curriculares")
    .select("id")
    .not("ciclo", "is", null);
  if (erroMatrizes) throw erroMatrizes;

  const vinculos = matrizes.flatMap((matriz) =>
    COMPONENTES.map(({ nome, area }, indice) => ({
      matriz_id: matriz.id,
      componente_id: componentes.find((c) => c.nome === nome)!.id,
      area,
      ordem: indice + 1,
    })),
  );
  const { error } = await supabase
    .from("matriz_componentes")
    .upsert(vinculos, { onConflict: "matriz_id,componente_id", ignoreDuplicates: true });
  if (error) throw error;
  console.log(`  ✓ ${COMPONENTES.length} componentes em ${matrizes.length} matrizes do Ensino Fundamental\n`);
}
