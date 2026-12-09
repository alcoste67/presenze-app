export const MODIFICHE_TIMBRATURE = {
  PERCORSO_PRESENZE: "/backoffice/presenze",
  MOTIVO_MIN_CARATTERI: 3,
  MOTIVO_MAX_CARATTERI: 500,
} as const;

export const MODIFICHE_TIMBRATURE_TESTI = {
  DICHIARATE: {
    TITOLO: "Entrate dichiarate da verificare",
    DESCRIZIONE:
      "Dipendenti che non avevano timbrato l'entrata e hanno dichiarato l'orario di arrivo. La giornata prosegue con l'orario dichiarato finché non lo confermi o lo modifichi.",
    ORARIO_DICHIARATO: "Arrivo dichiarato",
    DICHIARAZIONE_RESA: "Dichiarazione resa alle",
    MOSTRA_TESTO: "Testo accettato",
    CONFERMA: "Conferma orario",
    MODIFICA: "Modifica",
    CONFERMATA: "Orario confermato",
  },
  TABELLA: {
    AZIONI: "Azioni",
    MODIFICA: "Modifica",
    BADGE_DICHIARATA: "Dichiarata",
    BADGE_MODIFICATA: "Modificata",
    FUORI_PERIODO_TITLE: "Modificabili solo il mese in corso e quello precedente",
  },
  DIALOG: {
    TITOLO: "Modifica orario",
    ORARIO_ATTUALE: "Orario attuale",
    DATA: "Data",
    ORA: "Ora",
    MOTIVO: "Motivo (obbligatorio)",
    MOTIVO_PLACEHOLDER: "Es. arrivo confermato dal capocantiere",
    AVVISO_DIPENDENTE: "Il dipendente riceverà una email con la modifica e il motivo.",
    SALVA: "Salva modifica",
    ANNULLA: "Annulla",
    SALVATA: "Orario modificato",
  },
  ERRORI: {
    GENERICO: "Operazione non riuscita",
    NON_AUTORIZZATO: "Solo l'amministratore può modificare gli orari",
    DATI_NON_VALIDI: "Data, ora o motivo non validi",
    MOTIVO_OBBLIGATORIO: "Indica il motivo della modifica (almeno 3 caratteri)",
    TIMBRATURA_NON_TROVATA: "Timbratura non trovata",
    FUORI_PERIODO: "Si possono modificare solo le timbrature del mese in corso e di quello precedente",
    ORARIO_FUTURO: "L'orario non può essere nel futuro",
    ORDINE_TIMBRATURE:
      "Il nuovo orario deve restare tra la timbratura precedente e quella successiva del dipendente",
    CARICAMENTO: "Impossibile caricare le entrate da verificare",
  },
} as const;

// Codici sollevati da modifica_orario_timbratura() nel database.
export const ERRORI_MODIFICA_ORARIO_DB: Record<string, string> = {
  CANTIVO_TIMBRATURA_NON_TROVATA: MODIFICHE_TIMBRATURE_TESTI.ERRORI.TIMBRATURA_NON_TROVATA,
  CANTIVO_NON_AUTORIZZATO: MODIFICHE_TIMBRATURE_TESTI.ERRORI.NON_AUTORIZZATO,
  CANTIVO_MOTIVO_OBBLIGATORIO: MODIFICHE_TIMBRATURE_TESTI.ERRORI.MOTIVO_OBBLIGATORIO,
  CANTIVO_FUORI_PERIODO: MODIFICHE_TIMBRATURE_TESTI.ERRORI.FUORI_PERIODO,
  CANTIVO_ORARIO_FUTURO: MODIFICHE_TIMBRATURE_TESTI.ERRORI.ORARIO_FUTURO,
  CANTIVO_ORDINE_TIMBRATURE: MODIFICHE_TIMBRATURE_TESTI.ERRORI.ORDINE_TIMBRATURE,
};
