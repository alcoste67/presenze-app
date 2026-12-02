import { supabase } from "@/lib/supabase";
import { getAziendaIdFromAuthUser } from "@/lib/multiTenant";
import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

export async function POST(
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

    // Leggi rapporto e cliente
    const { data: rapporto } = await supabase
      .from("rapporti_lavoro")
      .select("*, clienti(email)")
      .eq("id", id)
      .eq("azienda_id", aziendaId)
      .single();

    if (!rapporto) {
      return NextResponse.json(
        { error: "Rapporto non trovato" },
        { status: 404 }
      );
    }

    if (rapporto.stato !== "firmato") {
      return NextResponse.json(
        { error: "Rapporto non è firmato" },
        { status: 400 }
      );
    }

    if (!rapporto.clienti?.email) {
      return NextResponse.json(
        { error: "Cliente non ha email" },
        { status: 400 }
      );
    }

    // Leggi admin azienda (rimandato: per ora solo cliente)
    const destinatari = [rapporto.clienti.email];

    // Invia email (semplificato: senza PDF attachment per ora)
    const result = await resend.emails.send({
      from: "rapporti@cantivo.it",
      to: destinatari,
      subject: `Rapporto di lavoro — ${rapporto.id}`,
      html: `<p>Rapporto firmato e pronto per la revisione.</p>`,
    });

    if (result.error) {
      return NextResponse.json(
        { error: result.error.message },
        { status: 500 }
      );
    }

    // Aggiorna stato a inviato
    const { data: updated, error } = await supabase
      .from("rapporti_lavoro")
      .update({
        stato: "inviato",
        inviato_il: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("azienda_id", aziendaId)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Log invio
    await supabase.from("email_log").insert({
      azienda_id: aziendaId,
      rapporto_id: id,
      destinatari: destinatari.join(","),
      esito: "success",
      message_id: result.data?.id,
    });

    return NextResponse.json(updated);
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
