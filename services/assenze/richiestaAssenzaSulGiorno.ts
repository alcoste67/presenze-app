import type { SupabaseClient } from "@supabase/supabase-js";

import { LABEL_STATO_RICHIESTA_ASSENZA, LABEL_TIPO_ASSENZA } from "@/constants/assenze";

export type RichiestaSulGiorno = {
  tipo: string;
  stato: string;
  data_inizio: string;
  data_fine: string;
  giornata_intera: boolean;
  ore: number | null;
};

/** Richiesta di ferie/permesso/malattia (in attesa o approvata) che copre il giorno, se esiste. */
export async function trovaRichiestaAssenzaSulGiorno(
  supabaseAdmin: SupabaseClient,
  params: { aziendaId: string; dipendenteId: string; data: string }
): Promise<RichiestaSulGiorno | null> {
  const { data } = await supabaseAdmin
    .from("richieste_assenza")
    .select("tipo, stato, data_inizio, data_fine, giornata_intera, ore")
    .eq("azienda_id", params.aziendaId)
    .eq("dipendente_id", params.dipendenteId)
    .in("stato", ["IN_ATTESA", "APPROVATA"])
    .lte("data_inizio", params.data)
    .gte("data_fine", params.data)
    .order("data_inizio", { ascending: true })
    .limit(1)
    .maybeSingle();

  return (data as RichiestaSulGiorno | null) ?? null;
}

function formattaData(dataYYYYMMDD: string): string {
  const [, mese, giorno] = dataYYYYMMDD.split("-");
  return `${giorno}/${mese}`;
}

/** "Il 04/11 c'è una richiesta di ferie in attesa: vuoi registrare comunque il lavoro?" */
export function messaggioConfermaRichiesta(data: string, richiesta: RichiestaSulGiorno): string {
  const tipo = (LABEL_TIPO_ASSENZA[richiesta.tipo] ?? richiesta.tipo).toLowerCase();
  const stato = (LABEL_STATO_RICHIESTA_ASSENZA[richiesta.stato] ?? richiesta.stato).toLowerCase();
  const durata = richiesta.giornata_intera ? "" : ` di ${richiesta.ore ?? "?"} ore`;
  const periodo =
    richiesta.data_inizio === richiesta.data_fine
      ? ""
      : ` (dal ${formattaData(richiesta.data_inizio)} al ${formattaData(richiesta.data_fine)})`;
  return `Il ${formattaData(data)} c'è una richiesta di ${tipo}${durata} ${stato}${periodo}: vuoi registrare comunque il lavoro?`;
}
