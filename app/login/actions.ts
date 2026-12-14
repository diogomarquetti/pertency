"use server";

import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

import { loginSchema, type LoginValues } from "./schema";

export async function login(values: LoginValues) {
  const parsed = loginSchema.safeParse(values);

  if (!parsed.success) {
    return { error: "Dados inválidos." };
  }

  const supabase = await createClient();
  const { data: signInData, error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    return { error: "E-mail ou senha incorretos." };
  }

  const { data: perfil, error: perfilError } = await supabase
    .from("usuarios")
    .select("status")
    .eq("id", signInData.user.id)
    .maybeSingle();

  if (perfilError) {
    // Só código e mensagem do banco (sem e-mail nem dado pessoal), para achar a causa nos logs.
    console.error("[login] falha ao ler o perfil:", perfilError.code, perfilError.message);
    await supabase.auth.signOut();
    return { error: "Não foi possível verificar seu acesso agora. Tente novamente em instantes." };
  }

  if (!perfil) {
    await supabase.auth.signOut();
    return { error: "Esta conta não tem acesso ao app das escolas. Contate o administrador." };
  }

  if (perfil.status !== "ativo") {
    await supabase.auth.signOut();
    return { error: "Usuário inativo. Contate o administrador." };
  }

  redirect("/");
}
