import { supabase } from "@/lib/supabase";
import { getAziendaIdFromAuthUser } from "@/lib/multiTenant";
import { NextRequest, NextResponse } from "next/server";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { firmPath } = await request.json();
    const authUser = await supabase.auth.getUser();

    if (!authUser.data.user) {
      return NextResponse.json(
        { error: "Non autenticato" },
        { status: 401 }
      );
    }

    const aziendaId = await getAziendaIdFromAuthUser(
      supabase,
      authUser.data.user.id
    );

    // Verifica proprietà rapporto
    const { data: rapporto } = await supabase
      .from("rapporti_lavoro")
      .select("id, stato")
      .eq("id", id)
      .eq("azienda_id", aziendaId)
      .single();

    if (!rapporto) {
      return NextResponse.json(
        { error: "Rapporto non trovato" },
        { status: 404 }
      );
    }

    if (rapporto.stato !== "bozza") {
      return NextResponse.json(
        { error: "Rapporto non è in bozza" },
        { status: 400 }
      );
    }

    if (!firmPath) {
      return NextResponse.json(
        { error: "Firma richiesta" },
        { status: 400 }
      );
    }

    // Aggiorna stato a firmato
    const { data, error } = await supabase
      .from("rapporti_lavoro")
      .update({
        stato: "firmato",
        firmato_il: new Date().toISOString(),
        firma_path: firmPath,
      })
      .eq("id", id)
      .eq("azienda_id", aziendaId)
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { error: String(err) },
      { status: 500 }
    );
  }
}
