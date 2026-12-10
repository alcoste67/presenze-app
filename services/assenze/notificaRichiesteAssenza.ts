import { Resend } from "resend";
import type { SupabaseClient } from "@supabase/supabase-js";

import { LABEL_TIPO_ASSENZA, RUOLI_APPROVA_ASSENZE } from "@/constants/assenze";
import { PROMEMORIA_RICHIESTE_ASSENZA } from "@/constants/promemoriaRichiesteAssenza";
import { APP_ROUTES } from "@/constants/routes";
import { inviaPush } from "@/lib/webPush";

const MITTENTE = "Cantivo <notifiche@cantivo.it>";
const FINESTRA_MINUTI_CRON = 15;
const MS_GIORNO = 24 * 60 * 60 * 1000;

type RichiestaInAttesa = {
  id: string;
  azienda_id: string;
  dipendente_id: string;
  tipo: string;
  data_inizio: string;
  data_fine: string;
  giornata_intera: boolean;
  ore: number | null;
  created_at: string;
};

const SELECT_RICHIESTA =
  "id, azienda_id, dipendente_id, tipo, data_inizio, data_fine, giornata_intera, ore, created_at";

// Stessa cadenza del cron (ogni 15 minuti).
export function inFinestraPromemoriaRichiesteAssenza(minutiRoma: number): boolean {
  const soglia = PROMEMORIA_RICHIESTE_ASSENZA.SOGLIA_MINUTI;
  return minutiRoma >= soglia && minutiRoma < soglia + FINESTRA_MINUTI_CRON;
}

function formattaData(dataYYYYMMDD: string): string {
  const [, mese, giorno] = dataYYYYMMDD.split("-");
  return `${giorno}/${mese}`;
}

function descriviRichiesta(richiesta: RichiestaInAttesa): string {
  const tipo = LABEL_TIPO_ASSENZA[richiesta.tipo] ?? richiesta.tipo;
  const periodo =
    richiesta.data_inizio === richiesta.data_fine
      ? formattaData(richiesta.data_inizio)
      : `dal ${formattaData(richiesta.data_inizio)} al ${formattaData(richiesta.data_fine)}`;
  const durata = richiesta.giornata_intera ? "" : `, ${richiesta.ore ?? "?"} ore`;
  return `${tipo} ${periodo}${durata}`;
}

function giorniDiAttesa(createdAt: string): number {
  return Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / MS_GIORNO));
}

async function nomiDipendenti(
  supabaseAdmin: SupabaseClient,
  ids: string[]
): Promise<Map<string, string>> {
  const { data } = await supabaseAdmin.from("dipendenti").select("id, nome, cognome").in("id", ids);
  return new Map((data || []).map((d) => [d.id as string, `${d.nome} ${d.cognome}`.trim()]));
}

/**
 * Push + email agli ADMIN/SUPERADMIN attivi di UNA azienda. Best-effort:
 * un errore di invio non deve mai bloccare chi chiama.
 */
async function notificaAdminAzienda(
  supabaseAdmin: SupabaseClient,
  params: {
    aziendaId: string;
    escludiDipendenteId?: string;
    titolo: string;
    corpoPush: string;
    oggettoMail: string;
    testoMail: string[];
  }
): Promise<number> {
  const { data: admin } = await supabaseAdmin
    .from("dipendenti")
    .select("id, email")
    .eq("azienda_id", params.aziendaId)
    .in("ruolo", [...RUOLI_APPROVA_ASSENZE])
    .eq("attivo", true);

  const destinatari = (admin || []).filter((a) => a.id !== params.escludiDipendenteId);
  if (destinatari.length === 0) return 0;

  let inviate = 0;

  const { data: subscriptions } = await supabaseAdmin
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .in(
      "dipendente_id",
      destinatari.map((a) => a.id)
    );

  for (const subscription of subscriptions || []) {
    const esito = await inviaPush(
      { endpoint: subscription.endpoint, p256dh: subscription.p256dh, auth: subscription.auth },
      { titolo: params.titolo, corpo: params.corpoPush, url: APP_ROUTES.BACKOFFICE_APPROVAZIONI_ASSENZE }
    );
    if (esito.ok) {
      inviate += 1;
    } else if (esito.scaduta) {
      await supabaseAdmin.from("push_subscriptions").delete().eq("id", subscription.id);
    }
  }

  const apiKey = process.env.RESEND_API_KEY;
  const email = destinatari.map((a) => a.email).filter(Boolean) as string[];
  if (apiKey && email.length > 0) {
    try {
      await new Resend(apiKey).emails.send({
        from: MITTENTE,
        to: email,
        subject: params.oggettoMail,
        text: [...params.testoMail, "", "Email generata automaticamente da Cantivo (cantivo.it)."].join("\n"),
      });
    } catch (errore) {
      console.error("Errore mail richieste di assenza agli admin", errore);
    }
  }

  return inviate;
}

/** Avviso immediato agli admin quando un dipendente crea una richiesta (in attesa). */
export async function avvisaAdminNuovaRichiestaAssenza(
  supabaseAdmin: SupabaseClient,
  richiestaId: string,
  baseUrl: string
): Promise<void> {
  try {
    const { data } = await supabaseAdmin
      .from("richieste_assenza")
      .select(SELECT_RICHIESTA)
      .eq("id", richiestaId)
      .maybeSingle();
    const richiesta = data as RichiestaInAttesa | null;
    if (!richiesta) return;

    const nome = (await nomiDipendenti(supabaseAdmin, [richiesta.dipendente_id])).get(richiesta.dipendente_id) || "Un dipendente";
    const descrizione = descriviRichiesta(richiesta);
    const testi = PROMEMORIA_RICHIESTE_ASSENZA.TESTI;

    await notificaAdminAzienda(supabaseAdmin, {
      aziendaId: richiesta.azienda_id,
      escludiDipendenteId: richiesta.dipendente_id,
      titolo: `${testi.NUOVA_TITOLO}: ${nome}`,
      corpoPush: descrizione,
      oggettoMail: `${testi.NUOVA_TITOLO}: ${nome} — ${descrizione}`,
      testoMail: [
        `${nome} ha chiesto: ${descrizione}.`,
        "",
        `${testi.APPROVA_O_RIFIUTA_SINGOLARE}: ${baseUrl}${APP_ROUTES.BACKOFFICE_APPROVAZIONI_ASSENZE}`,
        "",
        testi.PROMEMORIA_FINCHE,
      ],
    });
  } catch (errore) {
    console.error("Errore avviso nuova richiesta di assenza", errore);
  }
}

/**
 * Promemoria giornaliero cumulativo per azienda con TUTTE le richieste
 * ancora in attesa, anche per date già passate: continua finché ognuna
 * non viene approvata, rifiutata o annullata.
 */
export async function inviaPromemoriaRichiesteAssenzaInAttesa(
  supabaseAdmin: SupabaseClient,
  baseUrl: string
): Promise<number> {
  const { data, error } = await supabaseAdmin
    .from("richieste_assenza")
    .select(SELECT_RICHIESTA)
    .eq("stato", "IN_ATTESA")
    .order("data_inizio", { ascending: true });

  if (error) {
    console.error("Errore caricamento richieste di assenza in attesa", error);
    return 0;
  }

  const richieste = (data || []) as RichiestaInAttesa[];
  if (richieste.length === 0) return 0;

  const nomi = await nomiDipendenti(supabaseAdmin, [...new Set(richieste.map((r) => r.dipendente_id))]);

  const perAzienda = new Map<string, RichiestaInAttesa[]>();
  for (const richiesta of richieste) {
    const lista = perAzienda.get(richiesta.azienda_id) || [];
    lista.push(richiesta);
    perAzienda.set(richiesta.azienda_id, lista);
  }

  const testi = PROMEMORIA_RICHIESTE_ASSENZA.TESTI;
  let inviate = 0;

  for (const [aziendaId, lista] of perAzienda) {
    const righe = lista.map((r) => {
      const attesa = giorniDiAttesa(r.created_at);
      const attesaTesto = attesa === 0 ? "chiesta oggi" : `in attesa da ${attesa} ${attesa === 1 ? "giorno" : "giorni"}`;
      return `${nomi.get(r.dipendente_id) || "Dipendente"}: ${descriviRichiesta(r)} (${attesaTesto})`;
    });

    const una = lista.length === 1;
    const titolo = una ? testi.PROMEMORIA_TITOLO_SINGOLARE : `${lista.length} ${testi.PROMEMORIA_TITOLO_PLURALE}`;

    inviate += await notificaAdminAzienda(supabaseAdmin, {
      aziendaId,
      titolo,
      corpoPush: righe.join(" — "),
      oggettoMail: titolo,
      testoMail: [
        una ? testi.PROMEMORIA_INTRO_SINGOLARE : testi.PROMEMORIA_INTRO_PLURALE,
        "",
        ...righe.map((riga) => `- ${riga}`),
        "",
        `${una ? testi.APPROVA_O_RIFIUTA_SINGOLARE : testi.APPROVA_O_RIFIUTA_PLURALE}: ${baseUrl}${APP_ROUTES.BACKOFFICE_APPROVAZIONI_ASSENZE}`,
      ],
    });
  }

  return inviate;
}
