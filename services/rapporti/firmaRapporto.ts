import { supabase } from "@/lib/supabase";
import type { RapportoLavoro } from "@/types/rapportiLavoro";

type Params = {
  rapportoId: string;
  firmPath: string; // path nel Storage dove è salvata la firma
};

export async function firmaRapporto({
  rapportoId,
  firmPath,
}: Params): Promise<RapportoLavoro> {
  const { data, error } = await supabase
    .from("rapporti_lavoro")
    .update({
      stato: "firmato",
      firmato_il: new Date().toISOString(),
      firma_path: firmPath,
    })
    .eq("id", rapportoId)
    .select()
    .single();

  if (error) {
    throw new Error(
      `Errore nella firma del rapporto: ${error.message}`
    );
  }

  return data as RapportoLavoro;
}
