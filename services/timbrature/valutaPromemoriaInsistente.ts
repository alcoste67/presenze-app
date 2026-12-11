import { CORREZIONI_TIMBRATURE } from "@/constants/correzioniTimbrature";
import { STATI } from "@/constants/stati";
import { dataRomaDi, dataRomaOggi } from "@/lib/timezoneRoma";
import type { StatoGiornataDipendente } from "@/services/timbrature/statoGiornataDipendente";

export type TipoPromemoriaInsistente = "PAUSA_LUNGA" | "USCITA_SERALE";

/**
 * Push che si ripete a ogni giro del cron (ogni 15 minuti) finché il
 * dipendente non timbra: a differenza di valutaPromemoriaPush non ha una
 * finestra di un solo giro.
 * - PAUSA_LUNGA: in pausa da oggi, da almeno 60 minuti.
 * - USCITA_SERALE: entrato oggi e ancora dentro tra le 18:00 e le 20:00.
 */
export function valutaPromemoriaInsistente(
  minutiRoma: number,
  stato: StatoGiornataDipendente,
  adesso: number = Date.now()
): TipoPromemoriaInsistente | null {
  if (
    stato.statoAttuale === STATI.IN_PAUSA &&
    stato.ultimaTimbraturaIl &&
    dataRomaDi(stato.ultimaTimbraturaIl) === dataRomaOggi() &&
    adesso - new Date(stato.ultimaTimbraturaIl).getTime() >=
      CORREZIONI_TIMBRATURE.PAUSA_INSISTENTE_DOPO_MINUTI * 60_000
  ) {
    return "PAUSA_LUNGA";
  }

  if (
    stato.statoAttuale === STATI.DENTRO &&
    stato.haEntrataOggi &&
    minutiRoma >= CORREZIONI_TIMBRATURE.USCITA_INSISTENTE_DA_MINUTI &&
    minutiRoma < CORREZIONI_TIMBRATURE.USCITA_INSISTENTE_FINO_MINUTI
  ) {
    return "USCITA_SERALE";
  }

  return null;
}
