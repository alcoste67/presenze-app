import type { NextRequest } from "next/server";

import { ASSENZE_TESTI } from "@/constants/assenze";
import { ATTIVITA } from "@/constants/attivita";
import { HTTP_STATUS } from "@/constants/api";
import { ERRORI_TIMBRATURE_ADMIN_DB, MOTIVO_GIORNATA_LAVORATA } from "@/constants/modificheTimbrature";
import { TIMBRATURE_TESTI } from "@/constants/stati";
import { isRecord } from "@/lib/typeGuards";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { romaLocalToUtc } from "@/lib/timezoneRoma";
import {
  messaggioConfermaRichiesta,
  trovaRichiestaAssenzaSulGiorno,
} from "@/services/assenze/richiestaAssenzaSulGiorno";
import { autenticaAdminRichiesta } from "@/services/timbrature/autenticaAdminRichiesta";
import { validaDestinazioneTimbratura } from "@/services/timbrature/validaDestinazioneTimbratura";
import type { TipoAttivita } from "@/types/attivita";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" } as const;
const DATA_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const REGEX_ORARIO = /^([01]\d|2[0-3]):([0-5]\d)$/;
const TIPI_ATTIVITA_VALIDI: readonly string[] = Object.values(ATTIVITA).filter(
  (tipo) => tipo !== ATTIVITA.CANTIERE_NUOVO
);

function jsonErrore(errore: string, status: number) {
  return Response.json({ errore }, { status, headers: NO_STORE });
}

function orarioFacoltativo(valore: unknown): string | null | undefined {
  if (valore === undefined || valore === null || valore === "") return null;
  return typeof valore === "string" && REGEX_ORARIO.test(valore) ? valore : undefined;
}

/**
 * L'admin registra come lavorata una giornata senza timbrature: ENTRATA e
 * USCITA, con PAUSA e RIENTRO se indicati. Controlli (ruolo, periodo,
 * giornata vuota, sequenza) e registro avvengono nel database, in una
 * sola transazione.
 */
export async function POST(request: NextRequest): Promise<Response> {
  try {
    const admin = await autenticaAdminRichiesta(request);
    if (!admin) {
      return jsonErrore(ASSENZE_TESTI.ERRORI.ACCESSO_NEGATO, HTTP_STATUS.FORBIDDEN);
    }

    const body = await request.json().catch(() => null);
    if (
      !isRecord(body) ||
      typeof body.dipendenteId !== "string" ||
      !body.dipendenteId ||
      typeof body.data !== "string" ||
      !DATA_PATTERN.test(body.data) ||
      typeof body.oraIngresso !== "string" ||
      !REGEX_ORARIO.test(body.oraIngresso) ||
      typeof body.oraUscita !== "string" ||
      !REGEX_ORARIO.test(body.oraUscita)
    ) {
      return jsonErrore(ASSENZE_TESTI.ERRORI.GENERICO, HTTP_STATUS.BAD_REQUEST);
    }

    const oraInizioPausa = orarioFacoltativo(body.oraInizioPausa);
    const oraFinePausa = orarioFacoltativo(body.oraFinePausa);
    if (oraInizioPausa === undefined || oraFinePausa === undefined || (oraInizioPausa === null) !== (oraFinePausa === null)) {
      return jsonErrore(ERRORI_TIMBRATURE_ADMIN_DB.CANTIVO_ORARI_GIORNATA, HTTP_STATUS.BAD_REQUEST);
    }

    const cantiereId = typeof body.cantiereId === "string" && body.cantiereId ? body.cantiereId : null;
    const attivitaTipo =
      typeof body.attivitaTipo === "string" && TIPI_ATTIVITA_VALIDI.includes(body.attivitaTipo)
        ? (body.attivitaTipo as TipoAttivita)
        : null;

    const validazioneDestinazione = validaDestinazioneTimbratura({ cantiereId, attivitaTipo });
    if (!validazioneDestinazione.valida) {
      return jsonErrore(
        validazioneDestinazione.errore || TIMBRATURE_TESTI.ERRORI.DESTINAZIONE_OBBLIGATORIA,
        HTTP_STATUS.BAD_REQUEST
      );
    }

    if (cantiereId) {
      const { data: cantiere } = await supabaseAdmin
        .from("cantieri")
        .select("azienda_id")
        .eq("id", cantiereId)
        .maybeSingle();

      if (!cantiere || cantiere.azienda_id !== admin.azienda_id) {
        return jsonErrore(TIMBRATURE_TESTI.ERRORI.CANTIERE_NON_DISPONIBILE, HTTP_STATUS.BAD_REQUEST);
      }
    }

    const { data: dipendente } = await supabaseAdmin
      .from("dipendenti")
      .select("id")
      .eq("id", body.dipendenteId)
      .eq("azienda_id", admin.azienda_id)
      .maybeSingle();
    if (!dipendente) {
      return jsonErrore(ERRORI_TIMBRATURE_ADMIN_DB.CANTIVO_DIPENDENTE_NON_TROVATO, HTTP_STATUS.NOT_FOUND);
    }

    // Giorno coperto da ferie/permesso/malattia: serve la conferma esplicita.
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

    const utc = (ora: string | null) => (ora ? romaLocalToUtc(body.data as string, ora).toISOString() : null);

    const { data: ids, error } = await supabaseAdmin.rpc("registra_giornata_lavorata_admin", {
      p_dipendente_id: dipendente.id,
      p_entrata: utc(body.oraIngresso),
      p_inizio_pausa: utc(oraInizioPausa),
      p_fine_pausa: utc(oraFinePausa),
      p_uscita: utc(body.oraUscita),
      p_cantiere_id: cantiereId,
      p_attivita_tipo: attivitaTipo,
      p_admin_id: admin.id,
      p_motivo: MOTIVO_GIORNATA_LAVORATA,
    });

    if (error) {
      const messaggio = ERRORI_TIMBRATURE_ADMIN_DB[error.message];
      if (messaggio) {
        return jsonErrore(messaggio, HTTP_STATUS.CONFLICT);
      }
      throw error;
    }

    return Response.json({ ok: true, timbratureIds: ids }, { headers: NO_STORE });
  } catch (error: unknown) {
    console.error("Errore creazione giornata lavorata", error);
    return jsonErrore(ASSENZE_TESTI.ERRORI.SALVATAGGIO, HTTP_STATUS.INTERNAL_SERVER_ERROR);
  }
}
