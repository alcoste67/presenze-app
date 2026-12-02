import { supabase } from "@/lib/supabase";
import { getAziendaIdFromAuthUser } from "@/lib/multiTenant";
import { NextRequest, NextResponse } from "next/server";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: duplicateId } = await params;
    const { principalId } = (await request.json()) as { principalId: string };

    if (!duplicateId || !principalId) {
      return NextResponse.json(
        { error: "Mancano parametri obbligatori (id, principalId)" },
        { status: 400 }
      );
    }

    if (duplicateId === principalId) {
      return NextResponse.json(
        { error: "Non puoi mergeeare un cliente con se stesso" },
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

    // Verifica che entrambi i clienti appartengano alla stessa azienda
    const { data: clients, error: clientsError } = await supabase
      .from("clienti")
      .select("id, azienda_id")
      .in("id", [duplicateId, principalId])
      .eq("azienda_id", aziendaId);

    if (clientsError || !clients || clients.length !== 2) {
      return NextResponse.json(
        { error: "Clienti non trovati o non autorizzati" },
        { status: 404 }
      );
    }

    // 1. Ricollegare cantieri da duplicato a principale
    const { error: cantieriError } = await supabase
      .from("cantieri")
      .update({ cliente_id: principalId })
      .eq("cliente_id", duplicateId)
      .eq("azienda_id", aziendaId);

    if (cantieriError) {
      return NextResponse.json(
        { error: `Errore ricollegamento cantieri: ${cantieriError.message}` },
        { status: 500 }
      );
    }

    // 2. Ricollegare rapporti da duplicato a principale
    const { error: rapportiError } = await supabase
      .from("rapporti_lavoro")
      .update({ cliente_id: principalId })
      .eq("cliente_id", duplicateId)
      .eq("azienda_id", aziendaId);

    if (rapportiError) {
      return NextResponse.json(
        { error: `Errore ricollegamento rapporti: ${rapportiError.message}` },
        { status: 500 }
      );
    }

    // 3. Soft delete: disattivare cliente duplicato
    const { error: deleteError } = await supabase
      .from("clienti")
      .update({ attivo: false })
      .eq("id", duplicateId)
      .eq("azienda_id", aziendaId);

    if (deleteError) {
      return NextResponse.json(
        { error: `Errore disattivazione cliente: ${deleteError.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { message: "Merge completato con successo" },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
