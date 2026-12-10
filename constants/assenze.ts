import { RUOLI_DIPENDENTE } from "@/constants/ruoliDipendente";

export const RUOLI_APPROVA_ASSENZE = [
  RUOLI_DIPENDENTE.ADMIN,
  RUOLI_DIPENDENTE.SUPERADMIN,
] as const;

export const TIPO_ASSENZA = {
  FERIE: "FERIE",
  PERMESSO: "PERMESSO",
  ALTRO: "ALTRO",
  MALATTIA: "MALATTIA",
} as const;

export const LABEL_TIPO_ASSENZA: Record<string, string> = {
  [TIPO_ASSENZA.FERIE]: "Ferie",
  [TIPO_ASSENZA.PERMESSO]: "Permesso",
  [TIPO_ASSENZA.ALTRO]: "Altro",
  [TIPO_ASSENZA.MALATTIA]: "Malattia",
};

// Forma minuscola per frasi tipo "Oggi sei in ferie/permesso/malattia".
export const LABEL_TIPO_ASSENZA_MINUSCOLO: Record<string, string> = {
  [TIPO_ASSENZA.FERIE]: "ferie",
  [TIPO_ASSENZA.PERMESSO]: "permesso",
  [TIPO_ASSENZA.ALTRO]: "altro",
  [TIPO_ASSENZA.MALATTIA]: "malattia",
};

export const STATO_RICHIESTA_ASSENZA = {
  IN_ATTESA: "IN_ATTESA",
  APPROVATA: "APPROVATA",
  RIFIUTATA: "RIFIUTATA",
  ANNULLATA: "ANNULLATA",
} as const;

export const LABEL_STATO_RICHIESTA_ASSENZA: Record<string, string> = {
  [STATO_RICHIESTA_ASSENZA.IN_ATTESA]: "In attesa",
  [STATO_RICHIESTA_ASSENZA.APPROVATA]: "Approvata",
  [STATO_RICHIESTA_ASSENZA.RIFIUTATA]: "Rifiutata",
  [STATO_RICHIESTA_ASSENZA.ANNULLATA]: "Annullata",
};

/** Chi può annullare una richiesta oltre al dipendente stesso (proprietario). */
export const RUOLI_ANNULLA_ASSENZE_ALTRUI = RUOLI_APPROVA_ASSENZE;

export const ASSENZE_TESTI = {
  FERIE: "Ferie",
  PERMESSO: "Permesso",
  RICHIEDI_FERIE: "Richiedi ferie",
  RICHIEDI_PERMESSO: "Richiedi permesso",
  DATA_INIZIO: "Dal",
  DATA_FINE: "Al",
  GIORNATA_INTERA: "Giornata intera",
  PARZIALE: "Parziale (ore)",
  ORE: "Ore",
  NOTA: "Nota (facoltativa)",
  NOTA_PLACEHOLDER: "Motivo o dettagli per l'admin...",
  INVIA_RICHIESTA: "Invia richiesta",
  ANNULLA: "Annulla",
  RICHIESTE_IN_ATTESA: "Richieste in attesa",
  APPROVAZIONI_TITOLO: "Approvazione ferie e permessi",
  APPROVAZIONI_DESCRIZIONE:
    "Finché una richiesta resta in attesa, nel report paghe quei giorni risultano vuoti e ogni mattina arriva un promemoria.",
  APPROVAZIONI_CARD_NESSUNA: "Nessuna richiesta da approvare",
  APPROVAZIONI_CARD_UNA: "1 richiesta da approvare",
  APPROVAZIONI_CARD_PIU: "richieste da approvare",
  APPROVAZIONI_SOLO_ADMIN: "Solo l'amministratore può approvare ferie e permessi",
  CARICAMENTO: "Caricamento...",
  NESSUNA_RICHIESTA_IN_ATTESA: "Nessuna richiesta in attesa",
  APPROVA: "Approva",
  RIFIUTA: "Rifiuta",
  ANNULLA_RICHIESTA: "Annulla richiesta",
  CONFERMA_ANNULLA_TITOLO: "Annullare la richiesta?",
  CONFERMA_ANNULLA_MESSAGGIO:
    "La richiesta non conterà più come ferie/permesso. Se era già approvata, sparirà dal calendario.",
  LE_MIE_RICHIESTE: "Le mie richieste",
  NESSUNA_MIA_RICHIESTA: "Nessuna richiesta ferie/permesso",
  MALATTIA: {
    TITOLO: "Malattia",
    DESCRIZIONE:
      "Registra un periodo di malattia documentato (es. da certificato medico): viene salvato subito come approvato.",
    ETICHETTA_DATA_INIZIO: "Malattia dal",
    ETICHETTA_DATA_FINE: "al",
    ETICHETTA_NOTA: "Nota (facoltativa)",
    CONFERMA: "Registra malattia",
    REGISTRATA: "Malattia registrata",
  },
  ERRORI: {
    SESSIONE_MANCANTE: "Sessione utente non valida",
    RISPOSTA_NON_VALIDA: "Risposta richieste assenza non valida",
    GENERICO: "Errore caricamento richieste",
    SALVATAGGIO: "Errore invio richiesta",
    AGGIORNAMENTO: "Errore aggiornamento richiesta",
    DATE_OBBLIGATORIE: "Data inizio e data fine sono obbligatorie",
    INTERVALLO_NON_VALIDO: "Data fine precedente alla data inizio",
    ORE_OBBLIGATORIE: "Indica il numero di ore",
    PARZIALE_UN_GIORNO: "Il permesso parziale può riguardare solo un giorno",
    NOTA_OBBLIGATORIA_ALTRO: "Indica il motivo per 'Altro'",
    TOKEN_MANCANTE: "Token autenticazione mancante",
    TOKEN_NON_VALIDO: "Token autenticazione non valido",
    ACCESSO_NEGATO: "Accesso non autorizzato",
    NON_TROVATA: "Richiesta non trovata",
    PERIODO_SOVRAPPOSTO: "Esiste già una richiesta ferie/permesso/malattia in questo periodo",
  },
  MESSAGGI: {
    INVIATA: "Richiesta inviata, in attesa di approvazione",
    APPROVATA: "Richiesta approvata",
    RIFIUTATA: "Richiesta rifiutata",
    ANNULLATA: "Richiesta annullata",
  },
} as const;
