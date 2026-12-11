import type { NextRequest } from "next/server";

import { HTTP_STATUS } from "@/constants/api";
import { BLOCCO_GIORNO_PRECEDENTE_TESTI } from "@/constants/bloccoGiornoPrecedente";
import { CORREZIONI_TIMBRATURE_TESTI } from "@/constants/correzioniTimbrature";
import { LAVORAZIONI_LIMITI, LAVORAZIONI_TESTI } from "@/constants/lavorazioni";
import { STATI, TIMBRATURE } from "@/constants/stati";
import { estraiBearerToken } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { isRecord } from "@/lib/typeGuards";
import { dataRomaDi, dataRomaOggi, romaLocalToUtc } from "@/lib/timezoneRoma";
import { calcolaStatoDaUltimaTimbratura } from "@/services/timbrature/calcolaStato";
import { calcolaTurnoApertoENetteOre } from "@/services/timbrature/calcolaOreNetteTurnoAperto";
import { validaSequenzaTimbratura } from "@/services/timbrature/validaSequenzaTimbratura";
import { notificaAdminTurnoCorretto } from "@/services/timbrature/notificaAdminTurnoCorretto";
import type { TimbraturaLavorazioneInput } from "@/types/timbratureLavorazioni";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" } as const;
const REGEX_DATA = /^\d{4}-\d{2}-\d{2}$/;
const REGEX_ORARIO = /^([01]\d|2[0-3]):([0-5]\d)$/;

function jsonErrore(errore: string, status: number) {
  return Response.json({ errore }, { status, headers: NO_STORE });
}

// Codici sollevati da registra_rientro_dichiarato() nel database.
const ERRORI_RIENTRO_DB: Record<string, string> = {
  CANTIVO_DIPENDENTE_NON_TROVATO: BLOCCO_GIORNO_PRECEDENTE_TESTI.ERRORI.NON_AUTORIZZATO,
  CANTIVO_DICHIARAZIONE_MANCANTE: BLOCCO_GIORNO_PRECEDENTE_TESTI.ERRORI.DICHIARAZIONE_MANCANTE,
  CANTIVO_NON_IN_PAUSA: BLOCCO_GIORNO_PRECEDENTE_TESTI.ERRORI.SEQUENZA,
  CANTIVO_ORARIO_FINE_PAUSA: BLOCCO_GIORNO_PRECEDENTE_TESTI.ERRORI.ORARIO_FINE_PAUSA,
  CANTIVO_ORARIO_USCITA: BLOCCO_GIORNO_PRECEDENTE_TESTI.ERRORI.ORARIO_USCITA_DOPO_PAUSA,
};

export async function POST(request: NextRequest): Promise<Response> {
  const accessToken = estraiBearerToken(request);
  if (!accessToken) {
    return jsonErrore(
      BLOCCO_GIORNO_PRECEDENTE_TESTI.ERRORI.NON_AUTORIZZATO,
      HTTP_STATUS.UNAUTHORIZED
    );
  }

  const {
    data: { user },
    error: authError,
  } = await supabaseAdmin.auth.getUser(accessToken);
  if (authError || !user) {
    return jsonErrore(
      BLOCCO_GIORNO_PRECEDENTE_TESTI.ERRORI.NON_AUTORIZZATO,
      HTTP_STATUS.UNAUTHORIZED
    );
  }

  const { data: dipendente } = await supabaseAdmin
    .from("dipendenti")
    .select("id, nome, cognome, azienda_id, auth_user_id")
    .eq("auth_user_id", user.id)
    .eq("attivo", true)
    .maybeSingle();

  if (!dipendente?.auth_user_id) {
    return jsonErrore(
      BLOCCO_GIORNO_PRECEDENTE_TESTI.ERRORI.NON_AUTORIZZATO,
      HTTP_STATUS.UNAUTHORIZED
    );
  }

  const body = (await request.json().catch(() => null)) as unknown;
  if (
    !isRecord(body) ||
    typeof body.data !== "string" ||
    !REGEX_DATA.test(body.data) ||
    typeof body.ora !== "string" ||
    !REGEX_ORARIO.test(body.ora)
  ) {
    return jsonErrore(
      BLOCCO_GIORNO_PRECEDENTE_TESTI.ERRORI.ORARIO_OBBLIGATORIO,
      HTTP_STATUS.BAD_REQUEST
    );
  }

  const lavorazioniInput: TimbraturaLavorazioneInput[] = [];
  if (body.lavorazioni !== undefined) {
    if (!Array.isArray(body.lavorazioni)) {
      return jsonErrore(LAVORAZIONI_TESTI.ERRORI.PERCENTUALE_NON_VALIDA, HTTP_STATUS.BAD_REQUEST);
    }
    for (const voce of body.lavorazioni) {
      if (
        !isRecord(voce) ||
        typeof voce.lavorazioneId !== "string" ||
        !voce.lavorazioneId ||
        (voce.percentualeAvanzamento !== null &&
          (typeof voce.percentualeAvanzamento !== "number" ||
            !Number.isInteger(voce.percentualeAvanzamento) ||
            voce.percentualeAvanzamento < LAVORAZIONI_LIMITI.PERCENTUALE_MIN ||
            voce.percentualeAvanzamento > LAVORAZIONI_LIMITI.PERCENTUALE_MAX))
      ) {
        return jsonErrore(LAVORAZIONI_TESTI.ERRORI.PERCENTUALE_NON_VALIDA, HTTP_STATUS.BAD_REQUEST);
      }
      lavorazioniInput.push({
        lavorazioneId: voce.lavorazioneId,
        percentualeAvanzamento: voce.percentualeAvanzamento,
      });
    }
  }

  const { data: eventi } = await supabaseAdmin
    .from("timbrature")
    .select("id, tipo, cantiere_id, attivita_tipo, created_at")
    .eq("user_id", dipendente.auth_user_id)
    .order("created_at", { ascending: false })
    .limit(40);

  const turno = eventi?.length
    ? calcolaTurnoApertoENetteOre([...eventi].reverse())
    : null;

  if (!turno) {
    return jsonErrore(
      BLOCCO_GIORNO_PRECEDENTE_TESTI.ERRORI.TURNO_GIA_CHIUSO,
      HTTP_STATUS.CONFLICT
    );
  }

  if (dataRomaDi(turno.apertoDalle) >= dataRomaOggi()) {
    return jsonErrore(
      BLOCCO_GIORNO_PRECEDENTE_TESTI.ERRORI.TURNO_DI_OGGI,
      HTTP_STATUS.CONFLICT
    );
  }

  const orarioProposto = romaLocalToUtc(body.data, body.ora);
  if (orarioProposto.getTime() > Date.now()) {
    return jsonErrore(
      BLOCCO_GIORNO_PRECEDENTE_TESTI.ERRORI.ORARIO_FUTURO,
      HTTP_STATUS.BAD_REQUEST
    );
  }
  if (orarioProposto.getTime() <= turno.apertoDalle.getTime()) {
    return jsonErrore(
      BLOCCO_GIORNO_PRECEDENTE_TESTI.ERRORI.ORARIO_PRECEDENTE_ENTRATA,
      HTTP_STATUS.BAD_REQUEST
    );
  }

  const ultimaTimbratura = eventi?.[0];
  const statoAttuale = calcolaStatoDaUltimaTimbratura(ultimaTimbratura?.tipo);
  let uscitaId: string;

  if (statoAttuale === STATI.IN_PAUSA) {
    // Turno rimasto in pausa: mai l'uscita direttamente dalla pausa. Serve
    // la fine pausa dichiarata; fine pausa, dichiarazione e uscita si
    // salvano insieme nel database, che ricontrolla sequenza e orari.
    const finePausa = isRecord(body.finePausa) ? body.finePausa : null;
    if (!finePausa || typeof finePausa.ora !== "string" || !REGEX_ORARIO.test(finePausa.ora)) {
      return jsonErrore(
        BLOCCO_GIORNO_PRECEDENTE_TESTI.ERRORI.FINE_PAUSA_OBBLIGATORIA,
        HTTP_STATUS.BAD_REQUEST
      );
    }
    const dichiarazione = CORREZIONI_TIMBRATURE_TESTI.DICHIARAZIONE_RIENTRO;
    if (
      !isRecord(finePausa.dichiarazione) ||
      finePausa.dichiarazione.accettata !== true ||
      finePausa.dichiarazione.versione !== dichiarazione.VERSIONE
    ) {
      return jsonErrore(
        BLOCCO_GIORNO_PRECEDENTE_TESTI.ERRORI.DICHIARAZIONE_MANCANTE,
        HTTP_STATUS.BAD_REQUEST
      );
    }

    const { data: esito, error: erroreRientro } = await supabaseAdmin.rpc("registra_rientro_dichiarato", {
      p_dipendente_id: dipendente.id,
      p_user_id: dipendente.auth_user_id,
      p_orario: romaLocalToUtc(body.data, finePausa.ora).toISOString(),
      p_uscita: orarioProposto.toISOString(),
      p_dichiarazione_versione: dichiarazione.VERSIONE,
      // Il testo salvato è ricostruito qui, mai preso dal client.
      p_dichiarazione_testo: dichiarazione.TESTO.replace("{ORARIO}", finePausa.ora),
      p_user_agent: request.headers.get("user-agent")?.slice(0, 500) ?? null,
    });

    if (erroreRientro || !isRecord(esito) || typeof esito.uscita_id !== "string") {
      const messaggio = erroreRientro ? ERRORI_RIENTRO_DB[erroreRientro.message] : undefined;
      if (messaggio) {
        return jsonErrore(messaggio, HTTP_STATUS.CONFLICT);
      }
      console.error("Errore chiusura turno rimasto in pausa", erroreRientro);
      return jsonErrore(
        BLOCCO_GIORNO_PRECEDENTE_TESTI.ERRORI.GENERICO,
        HTTP_STATUS.INTERNAL_SERVER_ERROR
      );
    }
    uscitaId = esito.uscita_id;
  } else {
    if (!validaSequenzaTimbratura(statoAttuale, TIMBRATURE.USCITA).valida) {
      return jsonErrore(BLOCCO_GIORNO_PRECEDENTE_TESTI.ERRORI.SEQUENZA, HTTP_STATUS.CONFLICT);
    }

    const { data: nuovaTimbratura, error: erroreInsert } = await supabaseAdmin
      .from("timbrature")
      .insert({
        user_id: dipendente.auth_user_id,
        cantiere_id: ultimaTimbratura?.cantiere_id ?? null,
        attivita_tipo: ultimaTimbratura?.attivita_tipo ?? null,
        tipo: TIMBRATURE.USCITA,
        azienda_id: dipendente.azienda_id,
        created_at: orarioProposto.toISOString(),
      })
      .select("id")
      .single();

    if (erroreInsert || !nuovaTimbratura) {
      console.error("Errore chiusura turno precedente", erroreInsert);
      return jsonErrore(
        BLOCCO_GIORNO_PRECEDENTE_TESTI.ERRORI.GENERICO,
        HTTP_STATUS.INTERNAL_SERVER_ERROR
      );
    }
    uscitaId = nuovaTimbratura.id;
  }

  if (lavorazioniInput.length > 0) {
    const lavorazioniUniche = Array.from(
      new Map(lavorazioniInput.map((l) => [l.lavorazioneId, l])).values()
    );

    const { error: erroreLavorazioni } = await supabaseAdmin
      .from("timbrature_lavorazioni")
      .upsert(
        lavorazioniUniche.map((lavorazione) => ({
          timbratura_id: uscitaId,
          lavorazione_id: lavorazione.lavorazioneId,
          percentuale_avanzamento: lavorazione.percentualeAvanzamento,
          azienda_id: dipendente.azienda_id,
        })),
        { onConflict: "timbratura_id,lavorazione_id" }
      );

    if (erroreLavorazioni) {
      console.error("Errore salvataggio lavorazioni chiusura turno", erroreLavorazioni);
      return jsonErrore(LAVORAZIONI_TESTI.ERRORI.GENERICO, HTTP_STATUS.INTERNAL_SERVER_ERROR);
    }

    await Promise.all(
      lavorazioniUniche
        .filter((lavorazione) => lavorazione.percentualeAvanzamento !== null)
        .map((lavorazione) =>
          supabaseAdmin
            .from("lavorazioni_cantiere")
            .update({ percentuale_completamento: lavorazione.percentualeAvanzamento })
            .eq("id", lavorazione.lavorazioneId)
        )
    );
  }

  await supabaseAdmin
    .from("timbrature_avvisi_anomalia")
    .update({ risolto_il: new Date().toISOString() })
    .eq("timbratura_apertura_id", turno.timbraturaAperturaId)
    .is("risolto_il", null);

  // Il dipendente ha chiuso da sé il turno: eventuali proposte admin
  // ancora in attesa per lo stesso turno non servono più.
  await supabaseAdmin
    .from("timbrature_proposte_correzione")
    .update({ stato: "ANNULLATA", risposto_il: new Date().toISOString() })
    .eq("dipendente_id", dipendente.id)
    .eq("stato", "IN_ATTESA");

  await notificaAdminTurnoCorretto({
    dipendenteId: dipendente.id,
    apertoDalle: turno.apertoDalle,
    orarioUscita: orarioProposto,
    cantiereId: ultimaTimbratura?.cantiere_id ?? null,
    attivitaTipo: ultimaTimbratura?.attivita_tipo ?? null,
  });

  return Response.json(
    { ok: true, id: uscitaId, cantiereId: ultimaTimbratura?.cantiere_id ?? null },
    { headers: NO_STORE }
  );
}
