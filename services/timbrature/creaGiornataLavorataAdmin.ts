import { supabase } from "@/lib/supabase";
import { API_HEADERS, API_ROUTES } from "@/constants/api";
import { ASSENZE_TESTI } from "@/constants/assenze";
import { ConfermaRichiestaError, getMessaggioErroreApi, richiedeConferma } from "@/lib/errors";

export async function creaGiornataLavorataAdmin({
  dipendenteId,
  data,
  oraIngresso,
  oraInizioPausa,
  oraFinePausa,
  oraUscita,
  cantiereId,
  attivitaTipo,
  confermaRichiesta,
}: {
  dipendenteId: string;
  data: string;
  oraIngresso: string;
  /** null = giornata senza pausa (insieme a oraFinePausa). */
  oraInizioPausa: string | null;
  oraFinePausa: string | null;
  oraUscita: string;
  cantiereId: string | null;
  attivitaTipo: string | null;
  // Giorno coperto da una richiesta di assenza: l'admin ha confermato.
  confermaRichiesta?: boolean;
}): Promise<void> {
  const { data: sessione, error } = await supabase.auth.getSession();
  if (error) throw error;

  const token = sessione.session?.access_token;
  if (!token) throw new Error(ASSENZE_TESTI.ERRORI.SESSIONE_MANCANTE);

  const risposta = await fetch(API_ROUTES.TIMBRATURE_CORREZIONE_ADMIN_GIORNATA_LAVORATA, {
    method: "POST",
    headers: {
      [API_HEADERS.CONTENT_TYPE]: API_HEADERS.APPLICATION_JSON,
      [API_HEADERS.AUTHORIZATION]: `${API_HEADERS.BEARER_PREFIX}${token}`,
    },
    body: JSON.stringify({
      dipendenteId,
      data,
      oraIngresso,
      oraInizioPausa,
      oraFinePausa,
      oraUscita,
      cantiereId,
      attivitaTipo,
      confermaRichiesta,
    }),
  });

  const payload = await risposta.json().catch(() => null);

  if (!risposta.ok) {
    if (richiedeConferma(payload)) {
      throw new ConfermaRichiestaError(getMessaggioErroreApi(payload, ASSENZE_TESTI.ERRORI.SALVATAGGIO));
    }
    throw new Error(getMessaggioErroreApi(payload, ASSENZE_TESTI.ERRORI.SALVATAGGIO));
  }
}
