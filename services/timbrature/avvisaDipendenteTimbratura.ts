import { Resend } from "resend";

import { LABEL_TIMBRATURE_REPORT } from "@/constants/reportPresenze";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import type { TipoTimbratura } from "@/types/timbrature";

const MITTENTE = "Cantivo <notifiche@cantivo.it>";

export const formattaDataRoma = new Intl.DateTimeFormat("it-IT", {
  timeZone: "Europe/Rome",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

export const formattaOraRoma = new Intl.DateTimeFormat("it-IT", {
  timeZone: "Europe/Rome",
  hour: "2-digit",
  minute: "2-digit",
});

/** "entrata", "pausa", ... per il testo delle mail. */
export function etichettaTipoTimbratura(tipo: TipoTimbratura): string {
  return (LABEL_TIMBRATURE_REPORT[tipo] ?? "timbratura").toLowerCase();
}

/**
 * Mail al dipendente dopo un intervento dell'admin sulle sue timbrature.
 * Best-effort: l'intervento è già salvato, un errore di invio non lo annulla.
 */
export async function avvisaDipendenteTimbratura(params: {
  authUserId: string;
  aziendaId: string;
  oggetto: string;
  righe: string[];
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return;

  try {
    const { data: dipendente } = await supabaseAdmin
      .from("dipendenti")
      .select("email, nome")
      .eq("auth_user_id", params.authUserId)
      .eq("azienda_id", params.aziendaId)
      .maybeSingle();
    if (!dipendente?.email) return;

    await new Resend(apiKey).emails.send({
      from: MITTENTE,
      to: [dipendente.email],
      subject: params.oggetto,
      text: [
        `Ciao ${dipendente.nome ?? ""},`.trim(),
        "",
        ...params.righe,
        "",
        "Se non sei d'accordo, parlane subito con il tuo responsabile.",
        "",
        "Email generata automaticamente da Cantivo (cantivo.it).",
      ].join("\n"),
    });
  } catch (errore) {
    console.error("Errore invio mail al dipendente su intervento timbrature", errore);
  }
}
