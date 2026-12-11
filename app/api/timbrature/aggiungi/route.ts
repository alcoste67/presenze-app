import type { NextRequest } from "next/server";

import { HTTP_STATUS } from "@/constants/api";
import {
  ERRORI_TIMBRATURE_ADMIN_DB,
  MODIFICHE_TIMBRATURE,
  MODIFICHE_TIMBRATURE_TESTI,
} from "@/constants/modificheTimbrature";
import { TIMBRATURE } from "@/constants/stati";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { romaLocalToUtc } from "@/lib/timezoneRoma";
import { isRecord } from "@/lib/typeGuards";
import {
  messaggioConfermaRichiesta,
  trovaRichiestaAssenzaSulGiorno,
} from "@/services/assenze/richiestaAssenzaSulGiorno";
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
const TIPI_AGGIUNGIBILI: readonly string[] = [
  TIMBRATURE.ENTRATA,
  TIMBRATURE.PAUSA,
  TIMBRATURE.RIENTRO,
  TIMBRATURE.USCITA,
];

function jsonErrore(errore: string, status: number) {
  return Response.json({ errore }, { status, headers: NO_STORE });
}

/** L'admin aggiunge una timbratura mancante (motivo obbligatorio, registro, mail al dipendente). */
export async function POST(request: NextRequest): Promise<Response> {
  const testi = MODIFICHE_TIMBRATURE_TESTI.ERRORI;

  const admin = await autenticaAdminRichiesta(request);
  if (!admin) {
    return jsonErrore(testi.NON_AUTORIZZATO, HTTP_STATUS.FORBIDDEN);
  }

  const body = (await request.json().catch(() => null)) as unknown;
  if (
    !isRecord(body) ||
    typeof body.dipendenteId !== "string" ||
    !body.dipendenteId ||
    typeof body.tipo !== "string" ||
    !TIPI_AGGIUNGIBILI.includes(body.tipo) ||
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

  const { data: dipendente } = await supabaseAdmin
    .from("dipendenti")
    .select("id, auth_user_id")
    .eq("id", body.dipendenteId)
    .eq("azienda_id", admin.azienda_id)
    .maybeSingle();
  if (!dipendente?.auth_user_id) {
    return jsonErrore(testi.DIPENDENTE_NON_TROVATO, HTTP_STATUS.NOT_FOUND);
  }

  const orario = romaLocalToUtc(body.data, body.ora);
  if (Number.isNaN(orario.getTime())) {
    return jsonErrore(testi.DATI_NON_VALIDI, HTTP_STATUS.BAD_REQUEST);
  }

  // Giorno coperto da ferie/permesso/malattia: si registra solo dopo una
  // conferma esplicita dell'admin (un permesso di poche ore e il lavoro nel
  // resto della giornata possono convivere).
  if (body.confermaRichiesta !== true) {
    const richiesta = await trovaRichiestaAssenzaSulGiorno(supabaseAdmin, {
      aziendaId: admin.azienda_id,
      dipendenteId: dipendente.id,
      data: body.data,
    });
    if (richiesta) {
      return Response.json(
        { errore: messaggioConfermaRichiesta(body.data, richiesta), richiestaDaConfermare: true },
        { status: HTTP_STATUS.CONFLICT, headers: NO_STORE }
      );
    }
  }

  // Controlli (ruolo, periodo, sequenza) e registro avvengono nel database,
  // nella stessa transazione dell'inserimento.
  const { error: erroreAggiunta } = await supabaseAdmin.rpc("aggiungi_timbratura_admin", {
    p_dipendente_id: dipendente.id,
    p_tipo: body.tipo,
    p_orario: orario.toISOString(),
    p_admin_id: admin.id,
    p_motivo: motivo,
  });

  if (erroreAggiunta) {
    const messaggio = ERRORI_TIMBRATURE_ADMIN_DB[erroreAggiunta.message];
    if (messaggio) {
      return jsonErrore(messaggio, HTTP_STATUS.CONFLICT);
    }
    console.error("Errore aggiunta timbratura admin", erroreAggiunta);
    return jsonErrore(testi.GENERICO, HTTP_STATUS.INTERNAL_SERVER_ERROR);
  }

  const tipo = etichettaTipoTimbratura(body.tipo as TipoTimbratura);
  const giorno = formattaDataRoma.format(orario);
  const nomeAdmin = `${admin.nome ?? ""} ${admin.cognome ?? ""}`.trim();
  await avvisaDipendenteTimbratura({
    authUserId: dipendente.auth_user_id,
    aziendaId: admin.azienda_id,
    oggetto: `Aggiunta una timbratura di ${tipo} il ${giorno}`,
    righe: [
      `${nomeAdmin || "L'amministratore"} ha aggiunto una timbratura di ${tipo} che mancava:`,
      `alle ${formattaOraRoma.format(orario)} del ${giorno}`,
      "",
      `Motivo: ${motivo}`,
    ],
  });

  return Response.json({ ok: true }, { headers: NO_STORE });
}
