export const MODIFICHE_TIMBRATURE = {
  PERCORSO_PRESENZE: "/backoffice/presenze",
  MOTIVO_MIN_CARATTERI: 3,
  MOTIVO_MAX_CARATTERI: 500,
} as const;

export const MODIFICHE_TIMBRATURE_TESTI = {
  DICHIARATE: {
    TITOLO: "Orari dichiarati da verificare",
    DESCRIZIONE:
      "Dipendenti che non avevano timbrato l'entrata o la fine della pausa e hanno dichiarato l'orario. La giornata prosegue con l'orario dichiarato finché non lo confermi o lo modifichi.",
    ORARIO_DICHIARATO: "Arrivo dichiarato",
    FINE_PAUSA_DICHIARATA: "Fine pausa dichiarata",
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
    DIPENDENTE_NON_TROVATO: "Dipendente non trovato",
    TIPO_NON_VALIDO: "Tipo di timbratura non valido",
    SEQUENZA_NON_VALIDA:
      "La timbratura non rispetta la sequenza entrata → pausa → fine pausa → uscita con le timbrature vicine",
    GIORNATA_NON_VUOTA: "Questa giornata ha già delle timbrature registrate",
    ORARI_GIORNATA:
      "Gli orari devono essere in ordine (entrata, inizio pausa, fine pausa, uscita) e nello stesso giorno",
  },
} as const;

export const AGGIUNTE_TIMBRATURE_TESTI = {
  BOTTONE: "Aggiungi timbratura",
  BOTTONE_CORREGGI: "Correggi giornate",
  CORREGGI_SCEGLI_DIPENDENTE: "Scegli prima un dipendente nel filtro",
  DIALOG: {
    TITOLO: "Aggiungi timbratura mancante",
    DIPENDENTE: "Dipendente",
    DIPENDENTE_PLACEHOLDER: "Seleziona dipendente",
    TIPO: "Tipo",
    DATA: "Data",
    ORA: "Ora",
    MOTIVO: "Motivo (obbligatorio)",
    MOTIVO_PLACEHOLDER: "Es. rientro dalla pausa non timbrato",
    AVVISO_SEQUENZA:
      "La sequenza deve restare entrata → pausa → fine pausa → uscita. Cantiere e attività vengono copiati dalla timbratura vicina dello stesso giorno.",
    AVVISO_DIPENDENTE: "Il dipendente riceverà una email con l'aggiunta e il motivo.",
    SALVA: "Aggiungi",
    ANNULLA: "Annulla",
    SALVATA: "Timbratura aggiunta",
    REGISTRA_COMUNQUE: "Registra comunque",
  },
  ERRORI: {
    DIPENDENTE_OBBLIGATORIO: "Seleziona il dipendente",
  },
} as const;

/** Motivo registrato quando l'admin segna come lavorata una giornata senza timbrature. */
export const MOTIVO_GIORNATA_LAVORATA = "Giornata lavorata registrata dall'amministratore";

// Codici CANTIVO_ sollevati dalle funzioni admin sulle timbrature nel database.
export const ERRORI_TIMBRATURE_ADMIN_DB: Record<string, string> = {
  CANTIVO_TIMBRATURA_NON_TROVATA: MODIFICHE_TIMBRATURE_TESTI.ERRORI.TIMBRATURA_NON_TROVATA,
  CANTIVO_NON_AUTORIZZATO: MODIFICHE_TIMBRATURE_TESTI.ERRORI.NON_AUTORIZZATO,
  CANTIVO_MOTIVO_OBBLIGATORIO: MODIFICHE_TIMBRATURE_TESTI.ERRORI.MOTIVO_OBBLIGATORIO,
  CANTIVO_FUORI_PERIODO: MODIFICHE_TIMBRATURE_TESTI.ERRORI.FUORI_PERIODO,
  CANTIVO_ORARIO_FUTURO: MODIFICHE_TIMBRATURE_TESTI.ERRORI.ORARIO_FUTURO,
  CANTIVO_ORDINE_TIMBRATURE: MODIFICHE_TIMBRATURE_TESTI.ERRORI.ORDINE_TIMBRATURE,
  CANTIVO_DIPENDENTE_NON_TROVATO: MODIFICHE_TIMBRATURE_TESTI.ERRORI.DIPENDENTE_NON_TROVATO,
  CANTIVO_TIPO_NON_VALIDO: MODIFICHE_TIMBRATURE_TESTI.ERRORI.TIPO_NON_VALIDO,
  CANTIVO_SEQUENZA_NON_VALIDA: MODIFICHE_TIMBRATURE_TESTI.ERRORI.SEQUENZA_NON_VALIDA,
  CANTIVO_GIORNATA_NON_VUOTA: MODIFICHE_TIMBRATURE_TESTI.ERRORI.GIORNATA_NON_VUOTA,
  CANTIVO_ORARI_GIORNATA: MODIFICHE_TIMBRATURE_TESTI.ERRORI.ORARI_GIORNATA,
};
