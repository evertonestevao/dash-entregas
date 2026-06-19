import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export async function GET() {
  const { data, error } = await supabase
    .from("entregas")
    .select(
      `
      id,
      endereco,
      data_entrega,
      horario,
      status,
      created_at,
      pedidos (
        total,
        observacao,
        cliente_nome,
        cliente_telefone
      )
    `,
    )
    .order("created_at", { ascending: false });

  if (error) {
    console.error("ERRO SUPABASE /api/entregas:", error);
    return NextResponse.json({ error }, { status: 500 });
  }

  return NextResponse.json(data);
}

export async function DELETE(request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");

  if (!id) {
    return NextResponse.json({ error: "ID não informado" }, { status: 400 });
  }

  const { error } = await supabase.from("entregas").delete().eq("id", id);

  if (error) {
    return NextResponse.json({ error }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
