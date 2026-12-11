import { supabase } from "@/lib/supabase";
import { API_HEADERS, API_ROUTES } from "@/constants/api";
import { CORREZIONI_TIMBRATURE_TESTI } from "@/constants/correzioniTimbrature";
import { getMessaggioErroreApi } from "@/lib/errors";

/** Fine pausa dimenticata: registra l'orario dichiarato con la dichiarazione accettata. */
export async function dichiaraFinePausaClient(ora: string): Promise<void> {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;

  const token = data.session?.access_token;
  if (!token) throw new Error(CORREZIONI_TIMBRATURE_TESTI.ERRORI.GENERICO);

  const risposta = await fetch(API_ROUTES.TIMBRATURE_FINE_PAUSA_DICHIARATA, {
    method: "POST",
    headers: {
      [API_HEADERS.CONTENT_TYPE]: API_HEADERS.APPLICATION_JSON,
      [API_HEADERS.AUTHORIZATION]: `${API_HEADERS.BEARER_PREFIX}${token}`,
    },
    body: JSON.stringify({
      ora,
      dichiarazione: {
        versione: CORREZIONI_TIMBRATURE_TESTI.DICHIARAZIONE_RIENTRO.VERSIONE,
        accettata: true,
      },
    }),
    cache: "no-store",
  });

  if (!risposta.ok) {
    const payload = await risposta.json().catch(() => null);
    throw new Error(getMessaggioErroreApi(payload, CORREZIONI_TIMBRATURE_TESTI.ERRORI.GENERICO));
  }
}
