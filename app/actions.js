"use server";

import { revalidatePath } from "next/cache";
import { supabase } from "@/lib/supabase";

export async function excluirEntrega(formData) {
  const entregaId = formData.get("entregaId");

  if (!entregaId) return;

  await supabase.from("entregas").delete().eq("id", entregaId);

  revalidatePath("/");
}
