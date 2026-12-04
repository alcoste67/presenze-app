import { supabase } from "@/lib/supabase";
import { getAziendaIdFromAuthUser } from "@/lib/multiTenant";
import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

function generaCodice(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

export async function POST(request: NextRequest) {
  try {
    const { orario } = (await request.json()) as { orario: string };

    if (!orario) {
      return NextResponse.json(
        { error: "Orario obbligatorio" },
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
      .select("id, nome, cognome, email, azienda_id")
      .eq("auth_user_id", authUser.data.user.id)
      .eq("attivo", true)
      .maybeSingle();

    if (!dipendente || dipendente.azienda_id !== aziendaId) {
      return NextResponse.json({ error: "Dipendente non trovato" }, { status: 404 });
    }

    // Genera codice (6 digit)
    const codice = generaCodice();
    const scadenza = new Date(Date.now() + 10 * 60 * 1000); // 10 minuti

    // Inserisci codice
    const { error: insertError } = await supabase
      .from("codici_correzione_timbratura")
      .insert({
        azienda_id: aziendaId,
        dipendente_id: dipendente.id,
        codice,
        tipo: "USCITA",
        orario_dichiarato: orario,
        scadenza: scadenza.toISOString(),
      });

    if (insertError) {
      // Potrebbe fallire se esiste già un codice per questo orario
      if (insertError.code === "23505") {
        return NextResponse.json(
          { error: "Correzione già in corso per questo orario" },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: insertError.message },
        { status: 500 }
      );
    }

    // Invia email con codice
    await resend.emails.send({
      from: "timbrature@cantivo.it",
      to: dipendente.email,
      subject: "Codice conferma correzione uscita — Cantivo",
      html: `
        <p>Ciao ${dipendente.nome},</p>
        <p>Hai richiesto una correzione dell'orario di uscita.</p>
        <p><strong>Codice di conferma:</strong> ${codice}</p>
        <p>Questo codice è valido per 10 minuti.</p>
        <p>Se non hai richiesto questa correzione, ignora questo messaggio.</p>
      `,
    });

    return NextResponse.json(
      { message: "Codice inviato via email" },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
