import { supabase } from "@/lib/supabase";
import { getAziendaIdFromAuthUser } from "@/lib/multiTenant";
import { generaPdfRapporto } from "@/services/rapporti/generaPdfRapporto";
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

    // Leggi rapporto completo
    const { data: rapporto } = await supabase
      .from("rapporti_lavoro")
      .select("*, clienti(ragione_sociale, email), cantieri(nome, indirizzo)")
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

    // Leggi lavorazioni
    const { data: lavorazioni } = await supabase
      .from("avanzamenti")
      .select("nome: lavorazioni(nome), percentuale_completamento")
      .eq("rapporto_id", id)
      .eq("azienda_id", aziendaId);

    // Leggi lavori extra
    const { data: lavoriExtra } = await supabase
      .from("rapporto_lavori_extra")
      .select("descrizione, ore, note")
      .eq("rapporto_id", id)
      .eq("azienda_id", aziendaId);

    // Leggi dati operaio
    const { data: operaio } = await supabase
      .from("profiles")
      .select("full_name, email")
      .eq("id", rapporto.user_id)
      .single();

    // Leggi admin azienda
    const { data: adminAzienda } = await supabase
      .rpc("get_admin_azienda", { p_azienda_id: aziendaId });

    // Genera PDF
    const pdfBuffer = await generaPdfRapporto({
      rapporto,
      cantiere: rapporto.cantieri,
      cliente: rapporto.clienti,
      lavorazioni: lavorazioni?.map((l: any) => ({
        nome: l.nome?.nome || "Lavorazione",
        percentuale_completamento: l.percentuale_completamento,
      })),
      lavoriExtra: lavoriExtra || undefined,
      operaio: operaio
        ? { nome: operaio.full_name, email: operaio.email }
        : undefined,
      admin: adminAzienda?.[0]
        ? { nome: adminAzienda[0].nome, email: adminAzienda[0].email }
        : undefined,
    });

    // Archivia PDF su Storage
    const timestamp = new Date().getTime();
    const pdfPath = `${aziendaId}/${rapporto.id}/${timestamp}.pdf`;

    const { error: uploadError } = await supabase.storage
      .from("rapporti-pdf")
      .upload(pdfPath, pdfBuffer, {
        contentType: "application/pdf",
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        { error: uploadError.message },
        { status: 500 }
      );
    }

    // Costruisci lista destinatari
    const destinatari = [rapporto.clienti.email];
    if (operaio?.email) destinatari.push(operaio.email);
    if (adminAzienda?.[0]?.email) destinatari.push(adminAzienda[0].email);

    // Invia email con PDF
    const result = await resend.emails.send({
      from: "rapporti@cantivo.it",
      to: destinatari[0],
      cc: destinatari.slice(1),
      subject: `Rapporto di lavoro — ${rapporto.cantieri?.nome || "Cantiere"} — ${rapporto.data_rapporto}`,
      html: `
        <p>Allego il rapporto di lavoro firmato.</p>
        <p><strong>Cantiere:</strong> ${rapporto.cantieri?.nome}</p>
        <p><strong>Data:</strong> ${rapporto.data_rapporto}</p>
        <p><strong>Cliente:</strong> ${rapporto.clienti?.ragione_sociale}</p>
      `,
      attachments: [
        {
          filename: `rapporto-${rapporto.id}.pdf`,
          content: Buffer.from(pdfBuffer).toString("base64"),
        },
      ],
    });

    if (result.error) {
      return NextResponse.json(
        { error: result.error.message },
        { status: 500 }
      );
    }

    // Aggiorna rapporto: stato inviato + pdf_storage_path
    const { data: updated, error } = await supabase
      .from("rapporti_lavoro")
      .update({
        stato: "inviato",
        inviato_il: new Date().toISOString(),
        pdf_storage_path: pdfPath,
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
      destinatari: destinatari.join(", "),
      esito: "success",
      message_id: result.data?.id,
    });

    return NextResponse.json(updated);
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
