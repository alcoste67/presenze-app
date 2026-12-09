import type { NextRequest } from "next/server";
import { Resend } from "resend";

import { HTTP_STATUS } from "@/constants/api";
import { CORREZIONI_TIMBRATURE, CORREZIONI_TIMBRATURE_TESTI } from "@/constants/correzioniTimbrature";
import { MODIFICHE_TIMBRATURE } from "@/constants/modificheTimbrature";
import { LAVORAZIONI_LIMITI, LAVORAZIONI_TESTI } from "@/constants/lavorazioni";
import { TIMBRATURE } from "@/constants/stati";
import { estraiBearerToken } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { isRecord } from "@/lib/typeGuards";
import { dataRomaOggi } from "@/lib/timezoneRoma";
import { notificaAdminTimbratura } from "@/services/timbrature/notificaAdminTimbratura";
import { validaFinestraCorrezione } from "@/services/timbrature/validaFinestraCorrezione";
import type { TimbraturaLavorazioneInput } from "@/types/timbratureLavorazioni";

export const runtime = "nodejs";

const MITTENTE = "Cantivo <notifiche@cantivo.it>";
const NO_STORE = { "Cache-Control": "no-store" } as const;

function baseUrl(request: NextRequest): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  const host = request.headers.get("host");
  return host ? `https://${host}` : "https://cantivo.it";
}

function jsonErrore(errore: string, status: number) {
  return Response.json({ errore }, { status, headers: NO_STORE });
}

const REGEX_ORARIO = /^([01]\d|2[0-3]):([0-5]\d)$/;

export async function POST(request: NextRequest) {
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
    .select("id, azienda_id, nome, cognome, email")
    .eq("auth_user_id", user.id)
    .eq("attivo", true)
    .maybeSingle();

  if (!dipendente) {
    return jsonErrore("Dipendente non trovato", HTTP_STATUS.FORBIDDEN);
  }

  const body = (await request.json().catch(() => null)) as unknown;
  if (
    !isRecord(body) ||
    (body.tipo !== TIMBRATURE.ENTRATA && body.tipo !== TIMBRATURE.USCITA) ||
    typeof body.orario !== "string" ||
    !REGEX_ORARIO.test(body.orario)
  ) {
    return jsonErrore(CORREZIONI_TIMBRATURE_TESTI.ERRORI.ORARIO_OBBLIGATORIO, HTTP_STATUS.BAD_REQUEST);
  }

  if (body.tipo === TIMBRATURE.ENTRATA && body.cantiereId != null && typeof body.cantiereId !== "string") {
    return jsonErrore(CORREZIONI_TIMBRATURE_TESTI.ERRORI.GENERICO, HTTP_STATUS.BAD_REQUEST);
  }

  const tipo = body.tipo as typeof TIMBRATURE.ENTRATA | typeof TIMBRATURE.USCITA;
  const orario = body.orario;
  const cantiereIdRichiesto = typeof body.cantiereId === "string" ? body.cantiereId : null;
  const attivitaTipoRichiesta = typeof body.attivitaTipo === "string" ? body.attivitaTipo : null;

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

  // Entrata: solo con la dichiarazione del dipendente (versione corrente).
  // Il testo salvato è ricostruito qui, mai preso dal client.
  const dichiarazione = CORREZIONI_TIMBRATURE_TESTI.DICHIARAZIONE_ENTRATA;
  if (
    tipo === TIMBRATURE.ENTRATA &&
    (!isRecord(body.dichiarazione) ||
      body.dichiarazione.accettata !== true ||
      body.dichiarazione.versione !== dichiarazione.VERSIONE)
  ) {
    return jsonErrore(CORREZIONI_TIMBRATURE_TESTI.ERRORI.DICHIARAZIONE_MANCANTE, HTTP_STATUS.BAD_REQUEST);
  }

  // ── La finestra di correzione va rivalutata qui: mai fidarsi del client ──
  const finestra = await validaFinestraCorrezione({
    userId: user.id,
    dipendenteId: dipendente.id,
    tipo,
    orario,
  });
  if (!finestra.ok) {
    return jsonErrore(finestra.errore, finestra.status);
  }
  const { dichiarato, ultimaTimbratura: ultimaTimbraturaVera } = finestra;

  const cantiereId = tipo === TIMBRATURE.ENTRATA ? cantiereIdRichiesto : ultimaTimbraturaVera?.cantiere_id ?? null;
  const attivitaTipo =
    tipo === TIMBRATURE.ENTRATA ? attivitaTipoRichiesta : ultimaTimbraturaVera?.attivita_tipo ?? null;

  if (tipo === TIMBRATURE.ENTRATA && !cantiereId && !attivitaTipo) {
    return jsonErrore(CORREZIONI_TIMBRATURE_TESTI.ERRORI.CANTIERE_O_ATTIVITA, HTTP_STATUS.BAD_REQUEST);
  }

  // ── Tenant: il cantiere dichiarato deve appartenere all'azienda del dipendente ──
  if (tipo === TIMBRATURE.ENTRATA && cantiereId) {
    const { data: cantiereRiga } = await supabaseAdmin
      .from("cantieri")
      .select("azienda_id")
      .eq("id", cantiereId)
      .maybeSingle();

    if (!cantiereRiga || cantiereRiga.azienda_id !== dipendente.azienda_id) {
      return jsonErrore(CORREZIONI_TIMBRATURE_TESTI.ERRORI.GENERICO, HTTP_STATUS.BAD_REQUEST);
    }
  }

  let timbraturaId: string;

  if (tipo === TIMBRATURE.ENTRATA) {
    const { data: idEntrata, error: erroreEntrata } = await supabaseAdmin.rpc("registra_entrata_dichiarata", {
      p_user_id: user.id,
      p_azienda_id: dipendente.azienda_id,
      p_dipendente_id: dipendente.id,
      p_cantiere_id: cantiereId,
      p_attivita_tipo: attivitaTipo,
      p_orario: dichiarato.toISOString(),
      p_dichiarazione_versione: dichiarazione.VERSIONE,
      p_dichiarazione_testo: dichiarazione.TESTO.replace("{ORARIO}", orario),
      p_user_agent: request.headers.get("user-agent")?.slice(0, 500) ?? null,
    });

    if (erroreEntrata || typeof idEntrata !== "string") {
      console.error("Errore registrazione entrata dichiarata", erroreEntrata);
      return jsonErrore(CORREZIONI_TIMBRATURE_TESTI.ERRORI.GENERICO, HTTP_STATUS.INTERNAL_SERVER_ERROR);
    }
    timbraturaId = idEntrata;
  } else {
    // Uscita: serve un codice email confermato per questo orario. Viene
    // "consumato" prima dell'inserimento, così non vale per due uscite.
    const confermatoDopo = new Date(
      Date.now() - CORREZIONI_TIMBRATURE.CODICE_USCITA_CONFERMA_VALIDA_MINUTI * 60_000
    ).toISOString();
    const { data: codiceConfermato } = await supabaseAdmin
      .from("codici_correzione_uscita")
      .select("id")
      .eq("dipendente_id", dipendente.id)
      .eq("orario_dichiarato", dichiarato.toISOString())
      .is("usato_il", null)
      .gte("confermato_il", confermatoDopo)
      .order("confermato_il", { ascending: false })
      .limit(1)
      .maybeSingle();

    const { data: codiceUsato } = codiceConfermato
      ? await supabaseAdmin
          .from("codici_correzione_uscita")
          .update({ usato_il: new Date().toISOString() })
          .eq("id", codiceConfermato.id)
          .is("usato_il", null)
          .select("id")
          .maybeSingle()
      : { data: null };

    if (!codiceUsato) {
      return jsonErrore(CORREZIONI_TIMBRATURE_TESTI.ERRORI.CODICE_NON_CONFERMATO, HTTP_STATUS.FORBIDDEN);
    }

    const { data: nuovaTimbratura, error: erroreInsert } = await supabaseAdmin
      .from("timbrature")
      .insert({
        user_id: user.id,
        cantiere_id: cantiereId,
        attivita_tipo: attivitaTipo,
        tipo,
        azienda_id: dipendente.azienda_id,
        created_at: dichiarato.toISOString(),
        è_correzione: true,
      })
      .select("id")
      .single();

    if (erroreInsert || !nuovaTimbratura) {
      console.error("Errore inserimento autocorrezione timbratura", erroreInsert);
      return jsonErrore(CORREZIONI_TIMBRATURE_TESTI.ERRORI.GENERICO, HTTP_STATUS.INTERNAL_SERVER_ERROR);
    }
    timbraturaId = nuovaTimbratura.id;

    await supabaseAdmin
      .from("codici_correzione_uscita")
      .update({ timbratura_id: timbraturaId })
      .eq("id", codiceUsato.id);

    await supabaseAdmin.from("timbrature_autocorrezioni").insert({
      azienda_id: dipendente.azienda_id,
      dipendente_id: dipendente.id,
      timbratura_id: timbraturaId,
      tipo,
      orario_dichiarato: dichiarato.toISOString(),
    });
  }

  if (lavorazioniInput.length > 0) {
    const lavorazioniUniche = Array.from(
      new Map(lavorazioniInput.map((l) => [l.lavorazioneId, l])).values()
    );

    const { error: erroreLavorazioni } = await supabaseAdmin
      .from("timbrature_lavorazioni")
      .upsert(
        lavorazioniUniche.map((lavorazione) => ({
          timbratura_id: timbraturaId,
          lavorazione_id: lavorazione.lavorazioneId,
          percentuale_avanzamento: lavorazione.percentualeAvanzamento,
          azienda_id: dipendente.azienda_id,
        })),
        { onConflict: "timbratura_id,lavorazione_id" }
      );

    if (erroreLavorazioni) {
      console.error("Errore salvataggio lavorazioni autocorrezione", erroreLavorazioni);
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

  await notificaAdminTimbratura({
    dipendenteId: dipendente.id,
    tipo,
    orario: dichiarato,
    cantiereId,
    attivitaTipo,
  });

  // ── Notifica admin: best-effort, non blocca la risposta al dipendente ──
  const apiKey = process.env.RESEND_API_KEY;
  if (apiKey) {
    try {
      const { data: admin } = await supabaseAdmin
        .from("dipendenti")
        .select("email")
        .eq("azienda_id", dipendente.azienda_id)
        .in("ruolo", ["ADMIN", "SUPERADMIN"])
        .eq("attivo", true);

      const destinatari = (admin || []).map((a) => a.email).filter(Boolean);
      if (destinatari.length > 0) {
        const resend = new Resend(apiKey);
        const nomeDipendente = `${dipendente.nome} ${dipendente.cognome}`.trim();
        const oraRomaDichiarazione = new Intl.DateTimeFormat("it-IT", {
          timeZone: "Europe/Rome",
          hour: "2-digit",
          minute: "2-digit",
        }).format(new Date());
        await resend.emails.send({
          from: MITTENTE,
          to: destinatari,
          subject:
            tipo === TIMBRATURE.ENTRATA
              ? `Entrata dichiarata da verificare — ${nomeDipendente}`
              : `Autocorrezione uscita — ${nomeDipendente}`,
          text: (tipo === TIMBRATURE.ENTRATA
            ? [
                `${nomeDipendente} non aveva timbrato l'entrata e ha dichiarato un orario di arrivo.`,
                "",
                `Orario dichiarato: ${orario} del ${dataRomaOggi()}`,
                `Dichiarazione resa alle: ${oraRomaDichiarazione}`,
                "",
                "Testo accettato dal dipendente:",
                dichiarazione.TESTO.replace("{ORARIO}", orario),
                "",
                "La giornata prosegue con l'orario dichiarato. Puoi confermarlo o modificarlo qui:",
                `${baseUrl(request)}${MODIFICHE_TIMBRATURE.PERCORSO_PRESENZE}`,
              ]
            : [
                `${nomeDipendente} ha corretto l'uscita mancante, confermandola con il codice ricevuto via email.`,
                "",
                `Orario dichiarato: ${orario} del ${dataRomaOggi()}`,
              ]
          )
            .concat(["", "Email generata automaticamente da Cantivo (cantivo.it)."])
            .join("\n"),
        });
      }
    } catch (errore) {
      console.error("Errore notifica admin autocorrezione", errore);
    }
  }

  return Response.json(
    { ok: true, id: timbraturaId, cantiereId },
    { headers: NO_STORE }
  );
}
