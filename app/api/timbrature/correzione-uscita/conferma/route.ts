import type { NextRequest } from "next/server";

import { HTTP_STATUS } from "@/constants/api";
import { CORREZIONI_TIMBRATURE, CORREZIONI_TIMBRATURE_TESTI } from "@/constants/correzioniTimbrature";
import { estraiBearerToken } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { dataRomaOggi, romaLocalToUtc } from "@/lib/timezoneRoma";
import { isRecord } from "@/lib/typeGuards";
import { codiceCorrezioneValido } from "@/services/timbrature/codiciCorrezioneUscita";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" } as const;
const REGEX_ORARIO = /^([01]\d|2[0-3]):([0-5]\d)$/;
const REGEX_CODICE = /^\d{6}$/;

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
    .select("id")
    .eq("auth_user_id", user.id)
    .eq("attivo", true)
    .maybeSingle();
  if (!dipendente) {
    return jsonErrore("Dipendente non trovato", HTTP_STATUS.FORBIDDEN);
  }

  const body = (await request.json().catch(() => null)) as unknown;
  if (!isRecord(body) || typeof body.orario !== "string" || !REGEX_ORARIO.test(body.orario)) {
    return jsonErrore(errori.ORARIO_OBBLIGATORIO, HTTP_STATUS.BAD_REQUEST);
  }
  if (typeof body.codice !== "string" || !REGEX_CODICE.test(body.codice)) {
    return jsonErrore(errori.CODICE_FORMATO, HTTP_STATUS.BAD_REQUEST);
  }

  const dichiarato = romaLocalToUtc(dataRomaOggi(), body.orario);

  const { data: riga } = await supabaseAdmin
    .from("codici_correzione_uscita")
    .select("id, codice_hash, tentativi, scadenza")
    .eq("dipendente_id", dipendente.id)
    .eq("orario_dichiarato", dichiarato.toISOString())
    .is("confermato_il", null)
    .is("usato_il", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!riga) {
    return jsonErrore(errori.CODICE_ASSENTE, HTTP_STATUS.BAD_REQUEST);
  }
  if (new Date(riga.scadenza).getTime() < Date.now()) {
    return jsonErrore(errori.CODICE_SCADUTO, HTTP_STATUS.BAD_REQUEST);
  }
  if (riga.tentativi >= CORREZIONI_TIMBRATURE.CODICE_USCITA_MAX_TENTATIVI) {
    return jsonErrore(errori.CODICE_TROPPI_TENTATIVI, HTTP_STATUS.TROPPE_RICHIESTE);
  }

  // Il tentativo si conta prima di verificare, e solo se nessun'altra
  // richiesta l'ha già contato: due invii in parallelo non raddoppiano i tentativi.
  const { data: tentativoRegistrato } = await supabaseAdmin
    .from("codici_correzione_uscita")
    .update({ tentativi: riga.tentativi + 1 })
    .eq("id", riga.id)
    .eq("tentativi", riga.tentativi)
    .select("id")
    .maybeSingle();
  if (!tentativoRegistrato) {
    return jsonErrore(errori.CODICE_ERRATO, HTTP_STATUS.BAD_REQUEST);
  }

  if (!codiceCorrezioneValido(dipendente.id, body.codice, riga.codice_hash)) {
    return jsonErrore(errori.CODICE_ERRATO, HTTP_STATUS.BAD_REQUEST);
  }

  const { error: erroreConferma } = await supabaseAdmin
    .from("codici_correzione_uscita")
    .update({ confermato_il: new Date().toISOString() })
    .eq("id", riga.id);
  if (erroreConferma) {
    console.error("Errore conferma codice correzione uscita", erroreConferma);
    return jsonErrore(errori.GENERICO, HTTP_STATUS.INTERNAL_SERVER_ERROR);
  }

  return Response.json({ ok: true }, { headers: NO_STORE });
}
