import { supabase } from "@/lib/supabase";
import { getAziendaIdFromAuthUser } from "@/lib/multiTenant";
import { NextRequest, NextResponse } from "next/server";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { mergeWithId } = await request.json(); // Se unire con lavorazione esistente

    const authUser = await supabase.auth.getUser();
    if (!authUser.data.user) {
      return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
    }

    const aziendaId = await getAziendaIdFromAuthUser(
      supabase,
      authUser.data.user.id
    );

    // Solo admin può approvare
    if (!(await supabase.rpc("current_is_admin"))) {
      return NextResponse.json(
        { error: "Solo admin può approvare proposte" },
        { status: 403 }
      );
    }

    // Leggi proposta
    const { data: proposta } = await supabase
      .from("lavorazioni")
      .select("id, stato, cantiere_id")
      .eq("id", id)
      .eq("azienda_id", aziendaId)
      .single();

    if (!proposta) {
      return NextResponse.json(
        { error: "Proposta non trovata" },
        { status: 404 }
      );
    }

    if (proposta.stato !== "proposta") {
      return NextResponse.json(
        { error: "Solo le proposte possono essere approvate" },
        { status: 400 }
      );
    }

    if (mergeWithId) {
      // Unisci: ricollega avanzamenti dalla proposta a lavorazione esistente
      const { error: updateError } = await supabase
        .from("avanzamenti")
        .update({ lavorazione_id: mergeWithId })
        .eq("lavorazione_id", id);

      if (updateError) {
        return NextResponse.json(
          { error: updateError.message },
          { status: 500 }
        );
      }

      // Elimina proposta (non più utile)
      await supabase.from("lavorazioni").delete().eq("id", id);

      return NextResponse.json({
        success: true,
        message: "Proposte unificate",
      });
    } else {
      // Approva come nuova lavorazione
      const { data, error } = await supabase
        .from("lavorazioni")
        .update({
          stato: "approvata",
          approvata_da: authUser.data.user.id,
          approvata_il: new Date().toISOString(),
        })
        .eq("id", id)
        .eq("azienda_id", aziendaId)
        .select()
        .single();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      return NextResponse.json({ lavorazione: data });
    }
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
