import { supabase } from "@/lib/supabase";
import { getAziendaIdFromAuthUser } from "@/lib/multiTenant";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const { codice, orario } = (await request.json()) as {
      codice: string;
      orario: string;
    };

    if (!codice || !orario) {
      return NextResponse.json(
        { error: "Codice e orario obbligatori" },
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

    // Leggi dipendente
    const { data: dipendente } = await supabase
      .from("dipendenti")
      .select("id, azienda_id")
      .eq("auth_user_id", authUser.data.user.id)
      .eq("attivo", true)
      .maybeSingle();

    if (!dipendente || dipendente.azienda_id !== aziendaId) {
      return NextResponse.json({ error: "Dipendente non trovato" }, { status: 404 });
    }

    // Verifica codice
    const { data: codiceRecord } = await supabase
      .from("codici_correzione_timbratura")
      .select("id, scadenza, confermato_il")
      .eq("dipendente_id", dipendente.id)
      .eq("codice", codice)
      .eq("tipo", "USCITA")
      .eq("orario_dichiarato", orario)
      .maybeSingle();

    if (!codiceRecord) {
      return NextResponse.json(
        { error: "Codice non valido" },
        { status: 400 }
      );
    }

    // Verifica scadenza
    if (new Date() > new Date(codiceRecord.scadenza)) {
      return NextResponse.json(
        { error: "Codice scaduto (valido per 10 minuti)" },
        { status: 410 }
      );
    }

    // Verifica già confermato
    if (codiceRecord.confermato_il) {
      return NextResponse.json(
        { error: "Codice già utilizzato" },
        { status: 409 }
      );
    }

    // Marca codice come confermato
    await supabase
      .from("codici_correzione_timbratura")
      .update({ confermato_il: new Date().toISOString() })
      .eq("id", codiceRecord.id);

    // Inserisci timbratura di correzione (USCITA)
    const { data: nuovaTimbratura, error: insertError } = await supabase
      .from("timbrature")
      .insert({
        user_id: authUser.data.user.id,
        tipo: "USCITA",
        azienda_id: aziendaId,
        created_at: orario,
        è_correzione: true,
      })
      .select("id")
      .single();

    if (insertError || !nuovaTimbratura) {
      return NextResponse.json(
        { error: "Errore inserimento timbratura" },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { message: "Correzione uscita confermata", id: nuovaTimbratura.id },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
