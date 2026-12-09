import { HTTP_STATUS } from "@/constants/api";
import { CORREZIONI_TIMBRATURE_TESTI } from "@/constants/correzioniTimbrature";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { dataRomaOggi, giornoLavorativoRoma, oraRomaAttuale, romaLocalToUtc } from "@/lib/timezoneRoma";
import { haAssenzaGiornataIntera } from "@/services/assenze/haAssenzaGiornataIntera";
import { calcolaStatoDaUltimaTimbratura } from "@/services/timbrature/calcolaStato";
import { caricaStatoGiornata } from "@/services/timbrature/statoGiornataDipendente";
import { validaSequenzaTimbratura } from "@/services/timbrature/validaSequenzaTimbratura";
import { valutaPromemoria } from "@/services/timbrature/valutaPromemoria";

export type UltimaTimbratura = {
  id: string;
  tipo: string;
  cantiere_id: string | null;
  attivita_tipo: string | null;
  created_at: string;
};

export type EsitoFinestraCorrezione =
  | { ok: true; dichiarato: Date; ultimaTimbratura: UltimaTimbratura | null }
  | { ok: false; errore: string; status: number };

type Params = {
  userId: string;
  dipendenteId: string;
  tipo: "ENTRATA" | "USCITA";
  orario: string;
};

/**
 * Controlli lato server di un'autocorrezione (finestra del promemoria,
 * orario, sequenza): condivisi dalla correzione vera e dalla richiesta del
 * codice email, così non si inviano codici per correzioni impossibili.
 */
export async function validaFinestraCorrezione({
  userId,
  dipendenteId,
  tipo,
  orario,
}: Params): Promise<EsitoFinestraCorrezione> {
  const errori = CORREZIONI_TIMBRATURE_TESTI.ERRORI;

  const inFerieOggi = await haAssenzaGiornataIntera({
    dipendenteId,
    data: dataRomaOggi(),
    supabaseClient: supabaseAdmin,
  });
  if (inFerieOggi) {
    return { ok: false, errore: errori.IN_FERIE_O_PERMESSO, status: HTTP_STATUS.CONFLICT };
  }

  const statoGiornata = await caricaStatoGiornata(supabaseAdmin, userId);
  const promemoriaAttivo = valutaPromemoria(oraRomaAttuale(), statoGiornata, giornoLavorativoRoma());
  if (promemoriaAttivo !== tipo) {
    return { ok: false, errore: errori.FUORI_FINESTRA, status: HTTP_STATUS.CONFLICT };
  }

  const dichiarato = romaLocalToUtc(dataRomaOggi(), orario);
  if (dichiarato.getTime() > Date.now()) {
    return { ok: false, errore: errori.ORARIO_FUTURO, status: HTTP_STATUS.BAD_REQUEST };
  }

  const { data: ultimaTimbratura } = await supabaseAdmin
    .from("timbrature")
    .select("id, tipo, cantiere_id, attivita_tipo, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (ultimaTimbratura && new Date(ultimaTimbratura.created_at).getTime() >= dichiarato.getTime()) {
    return { ok: false, errore: errori.ORARIO_PRECEDENTE, status: HTTP_STATUS.BAD_REQUEST };
  }

  const statoVero = calcolaStatoDaUltimaTimbratura(ultimaTimbratura?.tipo);
  if (!validaSequenzaTimbratura(statoVero, tipo).valida) {
    return { ok: false, errore: errori.FUORI_FINESTRA, status: HTTP_STATUS.CONFLICT };
  }

  return { ok: true, dichiarato, ultimaTimbratura: (ultimaTimbratura as UltimaTimbratura | null) ?? null };
}
