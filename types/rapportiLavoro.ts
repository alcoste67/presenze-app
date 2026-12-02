export type StatoRapporto = "bozza" | "firmato" | "inviato";

export type RapportoLavoro = {
  id: string;
  azienda_id: string;
  user_id: string;
  cantiere_id: string;
  cliente_id: string | null;
  data_rapporto: string; // DATE
  firma_path: string | null;
  stato: StatoRapporto;
  firmato_il: string | null; // TIMESTAMPTZ
  inviato_il: string | null; // TIMESTAMPTZ
  creato_il: string;
  aggiornato_il: string;
};
