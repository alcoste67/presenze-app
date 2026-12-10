import type { SupabaseClient } from "@supabase/supabase-js";

import {
  LABEL_TIPO_SPESA,
  NOTE_SPESE_CRON,
  PROMEMORIA_NOTE_SPESE_TESTI,
  RUOLI_APPROVA_NOTE_SPESE,
} from "@/constants/noteSpese";
import { APP_ROUTES } from "@/constants/routes";
import { notificaAdminAzienda } from "@/services/notifiche/notificaAdminAzienda";

const FINESTRA_MINUTI_CRON = 15;
const MS_GIORNO = 24 * 60 * 60 * 1000;

type SpesaInAttesa = {
  id: string;
  azienda_id: string;
  dipendente_id: string;
  data: string;
  tipo: string;
  importo: number | string;
  created_at: string;
};

const formattaEuro = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" });

// Stessa cadenza del cron (ogni 15 minuti).
export function inFinestraPromemoriaNoteSpese(minutiRoma: number): boolean {
  const soglia = NOTE_SPESE_CRON.SOGLIA_MINUTI_PROMEMORIA_IN_ATTESA;
  return minutiRoma >= soglia && minutiRoma < soglia + FINESTRA_MINUTI_CRON;
}

function formattaData(dataYYYYMMDD: string): string {
  const [, mese, giorno] = dataYYYYMMDD.split("-");
  return `${giorno}/${mese}`;
}

function testoAttesa(createdAt: string): string {
  const giorni = Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / MS_GIORNO));
  if (giorni === 0) return "inviata oggi";
  return `in attesa da ${giorni} ${giorni === 1 ? "giorno" : "giorni"}`;
}

/**
 * Promemoria giornaliero cumulativo per azienda con TUTTE le spese ancora
 * in attesa: continua finché ognuna non viene approvata o rifiutata.
 */
export async function inviaPromemoriaNoteSpeseInAttesa(
  supabaseAdmin: SupabaseClient,
  baseUrl: string
): Promise<number> {
  const { data, error } = await supabaseAdmin
    .from("note_spese")
    .select("id, azienda_id, dipendente_id, data, tipo, importo, created_at")
    .eq("stato", "IN_ATTESA")
    .order("data", { ascending: true });

  if (error) {
    console.error("Errore caricamento note spese in attesa", error);
    return 0;
  }

  const spese = (data || []) as SpesaInAttesa[];
  if (spese.length === 0) return 0;

  const { data: dipendenti } = await supabaseAdmin
    .from("dipendenti")
    .select("id, nome, cognome")
    .in("id", [...new Set(spese.map((s) => s.dipendente_id))]);
  const nomi = new Map((dipendenti || []).map((d) => [d.id as string, `${d.nome} ${d.cognome}`.trim()]));

  const perAzienda = new Map<string, SpesaInAttesa[]>();
  for (const spesa of spese) {
    const lista = perAzienda.get(spesa.azienda_id) || [];
    lista.push(spesa);
    perAzienda.set(spesa.azienda_id, lista);
  }

  const testi = PROMEMORIA_NOTE_SPESE_TESTI;
  let inviate = 0;

  for (const [aziendaId, lista] of perAzienda) {
    const una = lista.length === 1;
    const totale = lista.reduce((somma, s) => somma + Number(s.importo), 0);
    const righe = lista.map(
      (s) =>
        `${nomi.get(s.dipendente_id) || "Dipendente"}: ${LABEL_TIPO_SPESA[s.tipo] ?? s.tipo} del ${formattaData(s.data)}, ${formattaEuro.format(Number(s.importo))} (${testoAttesa(s.created_at)})`
    );
    const titolo = una ? testi.TITOLO_SINGOLARE : `${lista.length} ${testi.TITOLO_PLURALE}`;

    inviate += await notificaAdminAzienda(supabaseAdmin, {
      aziendaId,
      ruoli: RUOLI_APPROVA_NOTE_SPESE,
      titolo,
      corpoPush: una ? righe[0] : `${testi.TOTALE} ${formattaEuro.format(totale)}`,
      urlPush: APP_ROUTES.BACKOFFICE_NOTE_SPESE,
      oggettoMail: `${titolo} (${formattaEuro.format(totale)})`,
      testoMail: [
        una ? testi.INTRO_SINGOLARE : testi.INTRO_PLURALE,
        "",
        ...righe.map((riga) => `- ${riga}`),
        "",
        `${testi.TOTALE}: ${formattaEuro.format(totale)}`,
        "",
        `${una ? testi.LINK_SINGOLARE : testi.LINK_PLURALE}: ${baseUrl}${APP_ROUTES.BACKOFFICE_NOTE_SPESE}`,
      ],
    });
  }

  return inviate;
}
