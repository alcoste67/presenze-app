import { supabase } from "@/lib/supabase";
import { getAziendaIdFromAuthUser } from "@/lib/multiTenant";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File;
    const avanzamento_id = formData.get("avanzamento_id") as string;
    const nota = formData.get("nota") as string | undefined;

    if (!file || !avanzamento_id) {
      return NextResponse.json(
        { error: "File e avanzamento_id richiesti" },
        { status: 400 }
      );
    }

    const authUser = await supabase.auth.getUser();
    if (!authUser.data.user) {
      return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
    }

    const aziendaId = await getAziendaIdFromAuthUser(
      supabase,
      authUser.data.user.id
    );

    // Leggi avanzamento per ottenere cantiere_id e lavorazione_id
    const { data: avanzamento, error: avanzError } = await supabase
      .from("avanzamenti")
      .select("cantiere_id, lavorazione_id")
      .eq("id", avanzamento_id)
      .eq("azienda_id", aziendaId)
      .single();

    if (avanzError || !avanzamento) {
      return NextResponse.json(
        { error: "Avanzamento non trovato" },
        { status: 404 }
      );
    }

    // Path Storage: {azienda_id}/{cantiere_id}/{lavorazione_id}/{timestamp}.jpg
    const timestamp = new Date().getTime();
    const storage_path = `${aziendaId}/${avanzamento.cantiere_id}/${avanzamento.lavorazione_id}/${timestamp}.jpg`;

    // Upload su Storage
    const buffer = await file.arrayBuffer();
    const { error: uploadError } = await supabase.storage
      .from("foto-lavorazioni")
      .upload(storage_path, buffer, {
        contentType: "image/jpeg",
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        { error: uploadError.message },
        { status: 500 }
      );
    }

    // Salva record in DB
    const { data, error } = await supabase
      .from("foto_avanzamenti")
      .insert({
        azienda_id: aziendaId,
        avanzamento_id,
        storage_path,
        nota: nota || null,
        caricata_da: authUser.data.user.id,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
