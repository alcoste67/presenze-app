import type { NextRequest } from "next/server";

import { HTTP_STATUS } from "@/constants/api";
import { CORREZIONI_TIMBRATURE, CORREZIONI_TIMBRATURE_TESTI } from "@/constants/correzioniTimbrature";
import { STATI } from "@/constants/stati";
import { inviaPush } from "@/lib/webPush";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { dataRomaOggi, giornoLavorativoRoma, minutiRomaAttuali } from "@/lib/timezoneRoma";
import { haAssenzaGiornataIntera } from "@/services/assenze/haAssenzaGiornataIntera";
import { caricaStatoGiornata } from "@/services/timbrature/statoGiornataDipendente";
import { valutaPromemoriaPush, type TipoPromemoriaPush } from "@/services/timbrature/valutaPromemoriaPush";
import {
  valutaPromemoriaInsistente,
  type TipoPromemoriaInsistente,
} from "@/services/timbrature/valutaPromemoriaInsistente";
import { rilevaAnomaliaTurnoAperto } from "@/services/timbrature/rilevaAnomaliaTurnoAperto";
import { notificaAnomaliaTurnoAperto } from "@/services/timbrature/notificaAnomaliaTurnoAperto";
import {
  inFinestraPromemoriaProposte,
  inviaPromemoriaProposteInAttesa,
} from "@/services/timbrature/promemoriaProposteCorrezione";
import {
  inFinestraPromemoriaGiornateVuote,
  trovaGiornateVuoteDaClassificare,
} from "@/services/timbrature/rilevaGiornateVuote";
import { notificaGiornateVuoteDaClassificare } from "@/services/timbrature/notificaGiornateVuote";
import {
  inFinestraPromemoriaNoteSpese,
  inviaPromemoriaNoteSpeseInAttesa,
} from "@/services/noteSpese/promemoriaNoteSpeseInAttesa";
import {
  inFinestraPromemoriaRichiesteAssenza,
  inviaPromemoriaRichiesteAssenzaInAttesa,
} from "@/services/assenze/notificaRichiesteAssenza";
import {
  inFinestraRiepilogoNoteSpese,
  inviaRiepilogoGiornalieroNoteSpese,
} from "@/services/noteSpese/riepilogoGiornalieroAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

function jsonErrore(errore: string, status: number) {
  return Response.json({ errore }, { status, headers: NO_STORE });
}

function baseUrl(request: NextRequest): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  const host = request.headers.get("host");
  return host ? `https://${host}` : "https://cantivo.it";
}

const TESTI_PER_TIPO: Record<TipoPromemoriaPush, { titolo: string; corpo: string }> = {
  ENTRATA: {
    titolo: CORREZIONI_TIMBRATURE_TESTI.PUSH.ENTRATA_TITOLO,
    corpo: CORREZIONI_TIMBRATURE_TESTI.PUSH.ENTRATA_CORPO,
  },
  PAUSA: {
    titolo: CORREZIONI_TIMBRATURE_TESTI.PUSH.PAUSA_TITOLO,
    corpo: CORREZIONI_TIMBRATURE_TESTI.PUSH.PAUSA_CORPO,
  },
  RIENTRO: {
    titolo: CORREZIONI_TIMBRATURE_TESTI.PUSH.RIENTRO_TITOLO,
    corpo: CORREZIONI_TIMBRATURE_TESTI.PUSH.RIENTRO_CORPO,
  },
  USCITA: {
    titolo: CORREZIONI_TIMBRATURE_TESTI.PUSH.USCITA_TITOLO,
    corpo: CORREZIONI_TIMBRATURE_TESTI.PUSH.USCITA_CORPO,
  },
};

const TESTI_INSISTENTI: Record<TipoPromemoriaInsistente, { titolo: string; corpo: string; tag: string }> = {
  PAUSA_LUNGA: {
    titolo: CORREZIONI_TIMBRATURE_TESTI.PUSH.PAUSA_LUNGA_TITOLO,
    corpo: CORREZIONI_TIMBRATURE_TESTI.PUSH.PAUSA_LUNGA_CORPO,
    tag: CORREZIONI_TIMBRATURE.TAG_PUSH_PAUSA,
  },
  USCITA_SERALE: {
    titolo: CORREZIONI_TIMBRATURE_TESTI.PUSH.USCITA_SERALE_TITOLO,
    corpo: CORREZIONI_TIMBRATURE_TESTI.PUSH.USCITA_SERALE_CORPO,
    tag: CORREZIONI_TIMBRATURE.TAG_PUSH_USCITA,
  },
};

// Chiamata da GitHub Actions ogni 15 minuti nella fascia utile: la route
// stessa decide, in base all'orario reale in Italia, se è il momento di
// mandare qualcosa — così l'ora legale/solare non serve gestirla nel cron.
export async function GET(request: NextRequest) {
  const secret = request.headers.get("x-cron-secret");
  if (!secret || secret !== process.env.CRON_SECRET) {
    return jsonErrore("Non autorizzato", HTTP_STATUS.UNAUTHORIZED);
  }

  if (!giornoLavorativoRoma()) {
    return Response.json({ ok: true, esito: "weekend-o-festivo" }, { headers: NO_STORE });
  }

  const minutiRoma = minutiRomaAttuali();

  const { data: dipendenti, error: erroreDipendenti } = await supabaseAdmin
    .from("dipendenti")
    .select("id, auth_user_id")
    .eq("attivo", true)
    .not("auth_user_id", "is", null);

  if (erroreDipendenti) {
    console.error("Errore caricamento dipendenti per promemoria", erroreDipendenti);
    return jsonErrore("Errore caricamento dipendenti", HTTP_STATUS.INTERNAL_SERVER_ERROR);
  }

  let notificheInviate = 0;
  let subscriptionScadute = 0;
  let anomalieRilevate = 0;
  const urlSito = baseUrl(request);

  let promemoriaProposteInviati = 0;
  if (inFinestraPromemoriaProposte(minutiRoma)) {
    promemoriaProposteInviati = await inviaPromemoriaProposteInAttesa(supabaseAdmin, urlSito);
  }

  let promemoriaGiornateVuoteInviati = 0;
  if (inFinestraPromemoriaGiornateVuote(minutiRoma)) {
    const giornateVuote = await trovaGiornateVuoteDaClassificare(supabaseAdmin);
    promemoriaGiornateVuoteInviati = await notificaGiornateVuoteDaClassificare(
      supabaseAdmin,
      giornateVuote,
      urlSito
    );
  }

  let promemoriaRichiesteAssenzaInviati = 0;
  if (inFinestraPromemoriaRichiesteAssenza(minutiRoma)) {
    promemoriaRichiesteAssenzaInviati = await inviaPromemoriaRichiesteAssenzaInAttesa(supabaseAdmin, urlSito);
  }

  let promemoriaNoteSpeseInviati = 0;
  if (inFinestraPromemoriaNoteSpese(minutiRoma)) {
    promemoriaNoteSpeseInviati = await inviaPromemoriaNoteSpeseInAttesa(supabaseAdmin, urlSito);
  }

  let riepilogoNoteSpeseInviati = 0;
  if (inFinestraRiepilogoNoteSpese(minutiRoma)) {
    riepilogoNoteSpeseInviati = await inviaRiepilogoGiornalieroNoteSpese(supabaseAdmin);
  }

  for (const dipendente of dipendenti || []) {
    if (!dipendente.auth_user_id) continue;

    const stato = await caricaStatoGiornata(supabaseAdmin, dipendente.auth_user_id);

    const inFerieOggi = await haAssenzaGiornataIntera({
      dipendenteId: dipendente.id,
      data: dataRomaOggi(),
      supabaseClient: supabaseAdmin,
    });
    if (inFerieOggi) continue;

    // Promemoria singolo a orario fisso (8:00, 12:45, 13:45, 17:00); se in
    // questo giro non ce n'è uno, quello che insiste (pausa oltre un'ora,
    // uscita tra le 18 e le 20), ripetuto a ogni giro finché non timbra.
    const promemoria = valutaPromemoriaPush(minutiRoma, stato);
    const insistente = promemoria ? null : valutaPromemoriaInsistente(minutiRoma, stato);
    const payload = promemoria
      ? { ...TESTI_PER_TIPO[promemoria], url: "/" }
      : insistente
        ? { ...TESTI_INSISTENTI[insistente], url: "/", insistente: true }
        : null;

    if (payload) {
      const { data: subscriptions } = await supabaseAdmin
        .from("push_subscriptions")
        .select("id, endpoint, p256dh, auth")
        .eq("dipendente_id", dipendente.id);

      for (const subscription of subscriptions || []) {
        const esito = await inviaPush(
          { endpoint: subscription.endpoint, p256dh: subscription.p256dh, auth: subscription.auth },
          payload
        );

        if (esito.ok) {
          notificheInviate += 1;
        } else if (esito.scaduta) {
          subscriptionScadute += 1;
          await supabaseAdmin.from("push_subscriptions").delete().eq("id", subscription.id);
        }
      }
    }

    // ── Turno aperto da troppe ore: indipendente dalle finestre sopra ──
    if (stato.statoAttuale === STATI.DENTRO || stato.statoAttuale === STATI.IN_PAUSA) {
      const anomalia = await rilevaAnomaliaTurnoAperto(
        supabaseAdmin,
        dipendente.id,
        dipendente.auth_user_id
      );
      if (anomalia) {
        anomalieRilevate += 1;
        await notificaAnomaliaTurnoAperto(supabaseAdmin, {
          dipendenteId: anomalia.dipendenteId,
          aziendaId: anomalia.azienda_id,
          oreNette: anomalia.oreNette,
          baseUrl: urlSito,
        });
      }
    }
  }

  return Response.json(
    {
      ok: true,
      minutiRoma,
      notificheInviate,
      subscriptionScadute,
      anomalieRilevate,
      promemoriaProposteInviati,
      promemoriaGiornateVuoteInviati,
      promemoriaRichiesteAssenzaInviati,
      promemoriaNoteSpeseInviati,
      riepilogoNoteSpeseInviati,
    },
    { headers: NO_STORE }
  );
}
