import { supabase } from "@/lib/supabase";
import { getAziendaIdFromAuthUser } from "@/lib/multiTenant";
import { NextRequest, NextResponse } from "next/server";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { ragione_sociale, email, telefono, indirizzo, note } =
      await request.json();

    const authUser = await supabase.auth.getUser();
    if (!authUser.data.user) {
      return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
    }

    const aziendaId = await getAziendaIdFromAuthUser(
      supabase,
      authUser.data.user.id
    );

    // Verifica proprietà cliente
    const { data: cliente } = await supabase
      .from("clienti")
      .select("id")
      .eq("id", id)
      .eq("azienda_id", aziendaId)
      .single();

    if (!cliente) {
      return NextResponse.json(
        { error: "Cliente non trovato" },
        { status: 404 }
      );
    }

    // Solo admin può modificare
    if (!(await supabase.rpc("current_is_admin"))) {
      return NextResponse.json(
        { error: "Accesso negato" },
        { status: 403 }
      );
    }

    const { data, error } = await supabase
      .from("clienti")
      .update({
        ragione_sociale,
        email,
        telefono,
        indirizzo,
        note,
        aggiornato_il: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("azienda_id", aziendaId)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const authUser = await supabase.auth.getUser();
    if (!authUser.data.user) {
      return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
    }

    const aziendaId = await getAziendaIdFromAuthUser(
      supabase,
      authUser.data.user.id
    );

    // Solo admin può eliminare
    if (!(await supabase.rpc("current_is_admin"))) {
      return NextResponse.json(
        { error: "Accesso negato" },
        { status: 403 }
      );
    }

    const { error } = await supabase
      .from("clienti")
      .delete()
      .eq("id", id)
      .eq("azienda_id", aziendaId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
