import { supabase } from "@/lib/supabase";
import { API_HEADERS, API_ROUTES } from "@/constants/api";
import { ConfermaRichiestaError, getMessaggioErroreApi, richiedeConferma } from "@/lib/errors";
import { isRecord } from "@/lib/typeGuards";
import { MODIFICHE_TIMBRATURE_TESTI } from "@/constants/modificheTimbrature";
import type { EntrataDichiarata, TipoTimbraturaAggiungibile } from "@/types/modificheTimbrature";

async function chiamaApi(url: string, init: { method: "GET" | "POST"; body?: unknown }, fallback: string) {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;

  const token = data.session?.access_token;
  if (!token) throw new Error("Sessione mancante");

  const risposta = await fetch(url, {
    method: init.method,
    headers: {
      [API_HEADERS.CONTENT_TYPE]: API_HEADERS.APPLICATION_JSON,
      [API_HEADERS.AUTHORIZATION]: `${API_HEADERS.BEARER_PREFIX}${token}`,
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  });

  const payload = await risposta.json().catch(() => null);
  if (!risposta.ok) {
    if (richiedeConferma(payload)) {
      throw new ConfermaRichiestaError(getMessaggioErroreApi(payload, fallback));
    }
    throw new Error(getMessaggioErroreApi(payload, fallback));
  }
  return payload;
}

export async function fetchEntrateDichiarate(): Promise<EntrataDichiarata[]> {
  const payload = await chiamaApi(
    API_ROUTES.TIMBRATURE_DICHIARATE,
    { method: "GET" },
    MODIFICHE_TIMBRATURE_TESTI.ERRORI.CARICAMENTO
  );
  return isRecord(payload) && Array.isArray(payload.entrate) ? (payload.entrate as EntrataDichiarata[]) : [];
}

export async function verificaEntrataDichiarata(autocorrezioneId: string): Promise<void> {
  await chiamaApi(
    API_ROUTES.TIMBRATURE_DICHIARATE_VERIFICA,
    { method: "POST", body: { autocorrezioneId } },
    MODIFICHE_TIMBRATURE_TESTI.ERRORI.GENERICO
  );
}

export async function modificaOrarioTimbratura(params: {
  timbraturaId: string;
  data: string;
  ora: string;
  motivo: string;
}): Promise<void> {
  await chiamaApi(
    API_ROUTES.TIMBRATURE_MODIFICA_ORARIO,
    { method: "POST", body: params },
    MODIFICHE_TIMBRATURE_TESTI.ERRORI.GENERICO
  );
}

export async function aggiungiTimbraturaAdmin(params: {
  dipendenteId: string;
  tipo: TipoTimbraturaAggiungibile;
  data: string;
  ora: string;
  motivo: string;
  // Giorno coperto da una richiesta di assenza: l'admin ha confermato.
  confermaRichiesta?: boolean;
}): Promise<void> {
  await chiamaApi(
    API_ROUTES.TIMBRATURE_AGGIUNGI,
    { method: "POST", body: params },
    MODIFICHE_TIMBRATURE_TESTI.ERRORI.GENERICO
  );
}
