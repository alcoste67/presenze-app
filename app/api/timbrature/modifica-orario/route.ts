import type { NextRequest } from "next/server";

import { HTTP_STATUS } from "@/constants/api";
import {
  ERRORI_TIMBRATURE_ADMIN_DB,
  MODIFICHE_TIMBRATURE,
  MODIFICHE_TIMBRATURE_TESTI,
} from "@/constants/modificheTimbrature";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { romaLocalToUtc } from "@/lib/timezoneRoma";
import { isRecord } from "@/lib/typeGuards";
import { autenticaAdminRichiesta } from "@/services/timbrature/autenticaAdminRichiesta";
import {
  avvisaDipendenteTimbratura,
  etichettaTipoTimbratura,
  formattaDataRoma,
  formattaOraRoma,
} from "@/services/timbrature/avvisaDipendenteTimbratura";
import type { TipoTimbratura } from "@/types/timbrature";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" } as const;
const REGEX_DATA = /^\d{4}-\d{2}-\d{2}$/;
const REGEX_ORA = /^([01]\d|2[0-3]):([0-5]\d)$/;

function jsonErrore(errore: string, status: number) {
  return Response.json({ errore }, { status, headers: NO_STORE });
}

/** L'admin modifica l'orario di una timbratura (motivo obbligatorio, registro, mail al dipendente). */
export async function POST(request: NextRequest): Promise<Response> {
  const testi = MODIFICHE_TIMBRATURE_TESTI.ERRORI;

  const admin = await autenticaAdminRichiesta(request);
  if (!admin) {
    return jsonErrore(testi.NON_AUTORIZZATO, HTTP_STATUS.FORBIDDEN);
  }

  const body = (await request.json().catch(() => null)) as unknown;
  if (
    !isRecord(body) ||
    typeof body.timbraturaId !== "string" ||
    !body.timbraturaId ||
    typeof body.data !== "string" ||
    !REGEX_DATA.test(body.data) ||
    typeof body.ora !== "string" ||
    !REGEX_ORA.test(body.ora) ||
    typeof body.motivo !== "string"
  ) {
    return jsonErrore(testi.DATI_NON_VALIDI, HTTP_STATUS.BAD_REQUEST);
  }

  const motivo = body.motivo.trim();
  if (
    motivo.length < MODIFICHE_TIMBRATURE.MOTIVO_MIN_CARATTERI ||
    motivo.length > MODIFICHE_TIMBRATURE.MOTIVO_MAX_CARATTERI
  ) {
    return jsonErrore(testi.MOTIVO_OBBLIGATORIO, HTTP_STATUS.BAD_REQUEST);
  }

  const { data: timbratura } = await supabaseAdmin
    .from("timbrature")
    .select("id, user_id, tipo, created_at")
    .eq("id", body.timbraturaId)
    .eq("azienda_id", admin.azienda_id)
    .maybeSingle();
  if (!timbratura) {
    return jsonErrore(testi.TIMBRATURA_NON_TROVATA, HTTP_STATUS.NOT_FOUND);
  }

  const nuovoOrario = romaLocalToUtc(body.data, body.ora);
  if (Number.isNaN(nuovoOrario.getTime())) {
    return jsonErrore(testi.DATI_NON_VALIDI, HTTP_STATUS.BAD_REQUEST);
  }

  // Controlli (periodo, ordine, ruolo) e registro avvengono nel database,
  // nella stessa transazione dell'aggiornamento.
  const { error: erroreModifica } = await supabaseAdmin.rpc("modifica_orario_timbratura", {
    p_timbratura_id: timbratura.id,
    p_nuovo_orario: nuovoOrario.toISOString(),
    p_modificata_da: admin.id,
    p_motivo: motivo,
  });

  if (erroreModifica) {
    const messaggio = ERRORI_TIMBRATURE_ADMIN_DB[erroreModifica.message];
    if (messaggio) {
      return jsonErrore(messaggio, HTTP_STATUS.CONFLICT);
    }
    console.error("Errore modifica orario timbratura", erroreModifica);
    return jsonErrore(testi.GENERICO, HTTP_STATUS.INTERNAL_SERVER_ERROR);
  }

  const tipo = etichettaTipoTimbratura(timbratura.tipo as TipoTimbratura);
  const orarioPrima = new Date(timbratura.created_at);
  const giorno = formattaDataRoma.format(orarioPrima);
  const nomeAdmin = `${admin.nome ?? ""} ${admin.cognome ?? ""}`.trim();
  await avvisaDipendenteTimbratura({
    authUserId: timbratura.user_id,
    aziendaId: admin.azienda_id,
    oggetto: `Modifica del tuo orario di ${tipo} del ${giorno}`,
    righe: [
      `${nomeAdmin || "L'amministratore"} ha modificato il tuo orario di ${tipo}:`,
      `da ${formattaOraRoma.format(orarioPrima)} del ${giorno}`,
      `a ${formattaOraRoma.format(nuovoOrario)} del ${formattaDataRoma.format(nuovoOrario)}`,
      "",
      `Motivo: ${motivo}`,
    ],
  });

  return Response.json({ ok: true }, { headers: NO_STORE });
}
