import { supabase } from "@/lib/supabase";
import { API_HEADERS, API_ROUTES } from "@/constants/api";
import { getMessaggioErroreApi } from "@/lib/errors";
import { CORREZIONI_TIMBRATURE_TESTI } from "@/constants/correzioniTimbrature";

async function chiamaApi(url: string, body: Record<string, string>, fallback: string) {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;

  const token = data.session?.access_token;
  if (!token) throw new Error("Sessione mancante");

  const risposta = await fetch(url, {
    method: "POST",
    headers: {
      [API_HEADERS.CONTENT_TYPE]: API_HEADERS.APPLICATION_JSON,
      [API_HEADERS.AUTHORIZATION]: `${API_HEADERS.BEARER_PREFIX}${token}`,
    },
    body: JSON.stringify(body),
  });

  const payload = await risposta.json().catch(() => null);
  if (!risposta.ok) {
    throw new Error(getMessaggioErroreApi(payload, fallback));
  }
  return payload as Record<string, unknown>;
}

/** Invia via email il codice per correggere l'uscita; restituisce la mail mascherata. */
export async function richiediCodiceCorrezioneUscita(orario: string): Promise<string> {
  const payload = await chiamaApi(
    API_ROUTES.TIMBRATURE_CORREZIONE_USCITA_RICHIEDI,
    { orario },
    CORREZIONI_TIMBRATURE_TESTI.ERRORI.CODICE_INVIO
  );
  return typeof payload.email === "string" ? payload.email : "";
}

export async function confermaCodiceCorrezioneUscita(orario: string, codice: string): Promise<void> {
  await chiamaApi(
    API_ROUTES.TIMBRATURE_CORREZIONE_USCITA_CONFERMA,
    { orario, codice },
    CORREZIONI_TIMBRATURE_TESTI.ERRORI.CODICE_ERRATO
  );
}
