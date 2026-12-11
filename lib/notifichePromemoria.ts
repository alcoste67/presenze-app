import { CORREZIONI_TIMBRATURE } from "@/constants/correzioniTimbrature";
import { STATI } from "@/constants/stati";
import type { StatoLavoratore } from "@/types/timbrature";

/**
 * Chiude sul telefono le notifiche dei promemoria che insistono quando il
 * dipendente esce dallo stato a cui si riferivano: uscendo dalla pausa
 * quella della pausa lunga, uscendo da "dentro" quella dell'uscita serale.
 * Best-effort: senza service worker o permessi non fa niente.
 */
export async function chiudiNotifichePromemoria(statoPrecedente: StatoLavoratore): Promise<void> {
  const tag =
    statoPrecedente === STATI.IN_PAUSA
      ? CORREZIONI_TIMBRATURE.TAG_PUSH_PAUSA
      : statoPrecedente === STATI.DENTRO
        ? CORREZIONI_TIMBRATURE.TAG_PUSH_USCITA
        : null;
  if (!tag || typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;

  try {
    const registrazione = await navigator.serviceWorker.getRegistration();
    const notifiche = (await registrazione?.getNotifications({ tag })) ?? [];
    notifiche.forEach((notifica) => notifica.close());
  } catch {
    // niente da fare: la notifica resta finché l'utente non la tocca
  }
}
