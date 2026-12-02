import type { SupabaseClient } from "@supabase/supabase-js";
import { TIMBRATURE } from "@/constants/stati";
import { dataRomaDi, romaLocalToUtc } from "@/lib/timezoneRoma";
import type { TipoTimbratura } from "@/types/timbrature";

export type RisultatoVerificaSequenza =
  | { valido: true }
  | {
      valido: false;
      motivo: "ENTRATA_DOPPIA" | "PAUSA_SENZA_ENTRATA" | "USCITA_SENZA_ENTRATA" | "RIENTRO_SENZA_ENTRATA" | "CAMBIO_CANTIERE_SENZA_ENTRATA" | "PAUSA_DOPPIA";
      messaggioUtente: string;
    };

type StatoSequenza = {
  entrathaAperta: boolean;
  pausaAperta: boolean;
};

function calcolaStatoAttuale(timbrature: Array<{ tipo: string }>): StatoSequenza {
  let entrathaAperta = false;
  let pausaAperta = false;

  for (const timbratura of timbrature) {
    if (timbratura.tipo === TIMBRATURE.ENTRATA || timbratura.tipo === TIMBRATURE.RIENTRO) {
      entrathaAperta = true;
      pausaAperta = false;
    } else if (timbratura.tipo === TIMBRATURE.PAUSA) {
      pausaAperta = true;
    } else if (timbratura.tipo === TIMBRATURE.USCITA) {
      entrathaAperta = false;
      pausaAperta = false;
    } else if (timbratura.tipo === TIMBRATURE.CAMBIO_CANTIERE) {
      // CAMBIO_CANTIERE deve essere preceduto da PAUSA, quindi pausa chiusa
      pausaAperta = false;
      entrathaAperta = true; // Rimane aperta
    }
  }

  return { entrathaAperta, pausaAperta };
}

/**
 * Verifica se una nuova timbratura può essere salvata senza creare anomalie di sequenza.
 * Legge le timbrature di OGGI e valida contro la sequenza prevista.
 */
export async function verificaSequenzaTimbratura({
  authUserId,
  tipoTimbratura,
  supabaseClient,
}: {
  authUserId: string;
  tipoTimbratura: TipoTimbratura;
  supabaseClient: SupabaseClient;
}): Promise<RisultatoVerificaSequenza> {
  // Carica timbrature di OGGI
  const oggi = dataRomaDi(new Date().toISOString());
  const inizioGiornoUtc = romaLocalToUtc(oggi, "00:00").toISOString();
  const finGiornoUtc = romaLocalToUtc(oggi, "23:59").toISOString();

  const { data: timbratureOggi, error } = await supabaseClient
    .from("timbrature")
    .select("tipo")
    .eq("user_id", authUserId)
    .gte("created_at", inizioGiornoUtc)
    .lt("created_at", finGiornoUtc)
    .order("created_at", { ascending: true });

  if (error) throw error;

  const timbratureList = (timbratureOggi || []) as Array<{ tipo: string }>;
  const stato = calcolaStatoAttuale(timbratureList);

  // Validazione per ogni tipo di timbratura
  if (tipoTimbratura === TIMBRATURE.ENTRATA) {
    if (stato.entrathaAperta) {
      return {
        valido: false,
        motivo: "ENTRATA_DOPPIA",
        messaggioUtente: "Hai già timbrato entrata. Timbra PAUSA o USCITA prima.",
      };
    }
    return { valido: true };
  }

  if (tipoTimbratura === TIMBRATURE.PAUSA) {
    if (!stato.entrathaAperta) {
      return {
        valido: false,
        motivo: "PAUSA_SENZA_ENTRATA",
        messaggioUtente: "Nessuna entrata registrata. Timbra ENTRATA prima.",
      };
    }
    if (stato.pausaAperta) {
      return {
        valido: false,
        motivo: "PAUSA_DOPPIA",
        messaggioUtente: "Hai già timbrato pausa. Timbra RIENTRO o USCITA prima.",
      };
    }
    return { valido: true };
  }

  if (tipoTimbratura === TIMBRATURE.RIENTRO) {
    if (!stato.pausaAperta) {
      return {
        valido: false,
        motivo: "RIENTRO_SENZA_ENTRATA",
        messaggioUtente: "Non sei in pausa. Timbra PAUSA prima di RIENTRO.",
      };
    }
    return { valido: true };
  }

  if (tipoTimbratura === TIMBRATURE.USCITA) {
    if (!stato.entrathaAperta) {
      return {
        valido: false,
        motivo: "USCITA_SENZA_ENTRATA",
        messaggioUtente: "Nessuna entrata registrata. Timbra ENTRATA prima.",
      };
    }
    return { valido: true };
  }

  if (tipoTimbratura === TIMBRATURE.CAMBIO_CANTIERE) {
    if (!stato.entrathaAperta || stato.pausaAperta) {
      return {
        valido: false,
        motivo: "CAMBIO_CANTIERE_SENZA_ENTRATA",
        messaggioUtente: "Sequenza non valida. Timbra PAUSA prima di CAMBIO CANTIERE.",
      };
    }
    return { valido: true };
  }

  return { valido: true };
}
