import type { NextRequest } from "next/server";
import { Resend } from "resend";

import { HTTP_STATUS } from "@/constants/api";
import { CORREZIONI_TIMBRATURE, CORREZIONI_TIMBRATURE_TESTI } from "@/constants/correzioniTimbrature";
import { TIMBRATURE } from "@/constants/stati";
import { estraiBearerToken } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { isRecord } from "@/lib/typeGuards";
import {
  generaCodiceCorrezione,
  hashCodiceCorrezione,
  mascheraEmail,
} from "@/services/timbrature/codiciCorrezioneUscita";
import { validaFinestraCorrezione } from "@/services/timbrature/validaFinestraCorrezione";

export const runtime = "nodejs";

const MITTENTE = "Cantivo <notifiche@cantivo.it>";
const NO_STORE = { "Cache-Control": "no-store" } as const;
const REGEX_ORARIO = /^([01]\d|2[0-3]):([0-5]\d)$/;

function jsonErrore(errore: string, status: number) {
  return Response.json({ errore }, { status, headers: NO_STORE });
}

export async function POST(request: NextRequest) {
  const errori = CORREZIONI_TIMBRATURE_TESTI.ERRORI;

  const accessToken = estraiBearerToken(request);
  if (!accessToken) {
    return jsonErrore("Token mancante", HTTP_STATUS.UNAUTHORIZED);
  }

  const {
    data: { user },
    error: authError,
  } = await supabaseAdmin.auth.getUser(accessToken);
  if (authError || !user) {
    return jsonErrore("Token non valido", HTTP_STATUS.UNAUTHORIZED);
  }

  const { data: dipendente } = await supabaseAdmin
    .from("dipendenti")
    .select("id, azienda_id, nome")
    .eq("auth_user_id", user.id)
    .eq("attivo", true)
    .maybeSingle();
  if (!dipendente) {
    return jsonErrore("Dipendente non trovato", HTTP_STATUS.FORBIDDEN);
  }

  // Il codice va alla stessa casella con cui il dipendente fa il login (OTP).
  if (!user.email) {
    return jsonErrore(errori.CODICE_INVIO, HTTP_STATUS.INTERNAL_SERVER_ERROR);
  }

  const body = (await request.json().catch(() => null)) as unknown;
  if (!isRecord(body) || typeof body.orario !== "string" || !REGEX_ORARIO.test(body.orario)) {
    return jsonErrore(errori.ORARIO_OBBLIGATORIO, HTTP_STATUS.BAD_REQUEST);
  }

  const finestra = await validaFinestraCorrezione({
    userId: user.id,
    dipendenteId: dipendente.id,
    tipo: TIMBRATURE.USCITA,
    orario: body.orario,
  });
  if (!finestra.ok) {
    return jsonErrore(finestra.errore, finestra.status);
  }

  const inizioFinestraRichieste = new Date(
    Date.now() - CORREZIONI_TIMBRATURE.CODICE_USCITA_FINESTRA_RICHIESTE_MINUTI * 60_000
  ).toISOString();
  const { count: richiesteRecenti } = await supabaseAdmin
    .from("codici_correzione_uscita")
    .select("id", { count: "exact", head: true })
    .eq("dipendente_id", dipendente.id)
    .gte("created_at", inizioFinestraRichieste);
  if ((richiesteRecenti ?? 0) >= CORREZIONI_TIMBRATURE.CODICE_USCITA_MAX_RICHIESTE) {
    return jsonErrore(errori.CODICE_TROPPE_RICHIESTE, HTTP_STATUS.TROPPE_RICHIESTE);
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error("RESEND_API_KEY mancante: impossibile inviare il codice di correzione");
    return jsonErrore(errori.CODICE_INVIO, HTTP_STATUS.INTERNAL_SERVER_ERROR);
  }

  const codice = generaCodiceCorrezione();
  const { data: riga, error: erroreInsert } = await supabaseAdmin
    .from("codici_correzione_uscita")
    .insert({
      azienda_id: dipendente.azienda_id,
      dipendente_id: dipendente.id,
      codice_hash: hashCodiceCorrezione(dipendente.id, codice),
      orario_dichiarato: finestra.dichiarato.toISOString(),
      scadenza: new Date(
        Date.now() + CORREZIONI_TIMBRATURE.CODICE_USCITA_VALIDITA_MINUTI * 60_000
      ).toISOString(),
    })
    .select("id")
    .single();
  if (erroreInsert || !riga) {
    console.error("Errore salvataggio codice correzione uscita", erroreInsert);
    return jsonErrore(errori.CODICE_INVIO, HTTP_STATUS.INTERNAL_SERVER_ERROR);
  }

  try {
    const { error: erroreMail } = await new Resend(apiKey).emails.send({
      from: MITTENTE,
      to: [user.email],
      subject: `Codice per correggere l'uscita: ${codice}`,
      text: [
        `Ciao ${dipendente.nome ?? ""},`.trim(),
        "",
        `hai chiesto di registrare l'uscita di oggi alle ${body.orario}.`,
        `Il tuo codice di conferma è: ${codice}`,
        "",
        `Vale ${CORREZIONI_TIMBRATURE.CODICE_USCITA_VALIDITA_MINUTI} minuti. Se non sei stato tu, ignora questa email e avvisa il tuo responsabile.`,
        "",
        "Email generata automaticamente da Cantivo (cantivo.it).",
      ].join("\n"),
    });
    if (erroreMail) throw erroreMail;
  } catch (errore) {
    console.error("Errore invio codice correzione uscita", errore);
    await supabaseAdmin.from("codici_correzione_uscita").delete().eq("id", riga.id);
    return jsonErrore(errori.CODICE_INVIO, HTTP_STATUS.INTERNAL_SERVER_ERROR);
  }

  return Response.json({ ok: true, email: mascheraEmail(user.email) }, { headers: NO_STORE });
}
