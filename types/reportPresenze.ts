import type { TipoAttivita } from "@/types/attivita";
import type { TipoTimbratura } from "@/types/timbrature";

export type PresenzeReportFiltri = {
  dipendenteId: string | null;
  cantiereId: string | null;
  dataInizio: string;
  dataFine: string;
};

export type PresenzeReportRiga = {
  id: string;
  created_at: string;
  data: string;
  ora: string;
  dipendente: string;
  email: string;
  tipo: TipoTimbratura;
  tipoLabel: string;
  destinazione: string;
  cantiere: string;
  attivita: string;
  attivitaTipo: TipoAttivita | null;
  // Entrata dichiarata dal dipendente non ancora verificata dall'admin.
  dichiarataDaVerificare: boolean;
  // Orario modificato almeno una volta dall'admin (vedi timbrature_modifiche).
  modificata: boolean;
};

export type PresenzeReportRisposta = {
  righe: PresenzeReportRiga[];
  limiteRighe: number;
  limiteRaggiunto: boolean;
};
