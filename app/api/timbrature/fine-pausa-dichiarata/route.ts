import type { NextRequest } from "next/server";

import { HTTP_STATUS } from "@/constants/api";
import { CORREZIONI_TIMBRATURE_TESTI } from "@/constants/correzioniTimbrature";
import { MODIFICHE_TIMBRATURE } from "@/constants/modificheTimbrature";
import { RUOLI_DIPENDENTE } from "@/constants/ruoliDipendente";
import { estraiBearerToken } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { dataRomaOggi, romaLocalToUtc } from "@/lib/timezoneRoma";
import { isRecord } from "@/lib/typeGuards";
import { notificaAdminAzienda } from "@/services/notifiche/notificaAdminAzienda";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" } as const;
const REGEX_ORARIO = /^([01]\d|2[0-3]):([0-5]\d)$/;
const RUOLI_ADMIN = [RUOLI_DIPENDENTE.ADMIN, RUOLI_DIPENDENTE.SUPERADMIN] as const;

function jsonErrore(errore: string, status: number) {
  return Response.json({ errore }, { status, headers: NO_STORE });
}

function baseUrl(request: NextRequest): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  const host = request.headers.get("host");
  return host ? `https://${host}` : "https://cantivo.it";
}

const TESTI = CORREZIONI_TIMBRATURE_TESTI;

// Codici sollevati da registra_rientro_dichiarato() nel database.
const ERRORI_DB: Record<string, string> = {
  CANTIVO_DIPENDENTE_NON_TROVATO: TESTI.ERRORI.GENERICO,
  CANTIVO_DICHIARAZIONE_MANCANTE: TESTI.FINE_PAUSA.DICHIARAZIONE_MANCANTE,
  CANTIVO_NON_IN_PAUSA: TESTI.ERRORI.FUORI_FINESTRA,
  CANTIVO_ORARIO_FINE_PAUSA: TESTI.FINE_PAUSA.ORARIO_NON_VALIDO,
};

/**
 * Fine pausa dimenticata, dichiarata dal dipendente oggi: la fine pausa
 * viene registrata all'orario indicato, insieme alla dichiarazione di
 * sicurezza. Sequenza e orari li ricontrolla il database.
 */
export async function POST(request: NextRequest): Promise<Response> {
  const accessToken = estraiBearerToken(request);
  if (!accessToken) return jsonErrore(TESTI.ERRORI.GENERICO, HTTP_STATUS.UNAUTHORIZED);

  const {
    data: { user },
    error: authError,
  } = await supabaseAdmin.auth.getUser(accessToken);
  if (authError || !user) return jsonErrore(TESTI.ERRORI.GENERICO, HTTP_STATUS.UNAUTHORIZED);

  const { data: dipendente } = await supabaseAdmin
    .from("dipendenti")
    .select("id, nome, cognome, azienda_id, auth_user_id")
    .eq("auth_user_id", user.id)
    .eq("attivo", true)
    .maybeSingle();
  if (!dipendente?.auth_user_id) return jsonErrore(TESTI.ERRORI.GENERICO, HTTP_STATUS.FORBIDDEN);

  const body = (await request.json().catch(() => null)) as unknown;
  if (!isRecord(body) || typeof body.ora !== "string" || !REGEX_ORARIO.test(body.ora)) {
    return jsonErrore(TESTI.ERRORI.ORARIO_OBBLIGATORIO, HTTP_STATUS.BAD_REQUEST);
  }

  const dichiarazione = TESTI.DICHIARAZIONE_RIENTRO;
  if (
    !isRecord(body.dichiarazione) ||
    body.dichiarazione.accettata !== true ||
    body.dichiarazione.versione !== dichiarazione.VERSIONE
  ) {
    return jsonErrore(TESTI.FINE_PAUSA.DICHIARAZIONE_MANCANTE, HTTP_STATUS.BAD_REQUEST);
  }

  const orario = romaLocalToUtc(dataRomaOggi(), body.ora);
  const { data: esito, error } = await supabaseAdmin.rpc("registra_rientro_dichiarato", {
    p_dipendente_id: dipendente.id,
    p_user_id: dipendente.auth_user_id,
    p_orario: orario.toISOString(),
    p_uscita: null,
    p_dichiarazione_versione: dichiarazione.VERSIONE,
    // Il testo salvato è ricostruito qui, mai preso dal client.
    p_dichiarazione_testo: dichiarazione.TESTO.replace("{ORARIO}", body.ora),
    p_user_agent: request.headers.get("user-agent")?.slice(0, 500) ?? null,
  });

  if (error || !isRecord(esito) || typeof esito.rientro_id !== "string") {
    const messaggio = error ? ERRORI_DB[error.message] : undefined;
    if (messaggio) return jsonErrore(messaggio, HTTP_STATUS.CONFLICT);
    console.error("Errore fine pausa dichiarata", error);
    return jsonErrore(TESTI.ERRORI.GENERICO, HTTP_STATUS.INTERNAL_SERVER_ERROR);
  }

  // Best-effort: la fine pausa è già salvata, un errore di invio non la annulla.
  const nome = `${dipendente.nome ?? ""} ${dipendente.cognome ?? ""}`.trim();
  await notificaAdminAzienda(supabaseAdmin, {
    aziendaId: dipendente.azienda_id,
    ruoli: RUOLI_ADMIN,
    escludiDipendenteId: dipendente.id,
    titolo: `Fine pausa dichiarata: ${nome}`,
    corpoPush: `Ha dichiarato di aver ripreso alle ${body.ora}`,
    urlPush: MODIFICHE_TIMBRATURE.PERCORSO_PRESENZE,
    oggettoMail: `Fine pausa dichiarata da verificare — ${nome}`,
    testoMail: [
      `${nome} non aveva timbrato la fine della pausa e ha dichiarato l'orario in cui ha ripreso.`,
      "",
      `Orario dichiarato: ${body.ora} del ${dataRomaOggi()}`,
      "",
      "Testo accettato dal dipendente:",
      dichiarazione.TESTO.replace("{ORARIO}", body.ora),
      "",
      "La giornata prosegue con l'orario dichiarato. Puoi confermarlo o modificarlo qui:",
      `${baseUrl(request)}${MODIFICHE_TIMBRATURE.PERCORSO_PRESENZE}`,
    ],
  });

  return Response.json({ ok: true, id: esito.rientro_id }, { headers: NO_STORE });
}
