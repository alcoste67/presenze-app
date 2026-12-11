export const BLOCCO_GIORNO_PRECEDENTE_TESTI = {
  TURNO_APERTO: {
    TITOLO: "Devi chiudere il turno di ieri",
    DESCRIZIONE_PREFIX: "Risulta ancora aperto dalle",
    DESCRIZIONE_SUFFIX:
      "indica l'orario reale in cui hai finito per poter timbrare di nuovo.",
    ETICHETTA_ORARIO: "Orario di uscita",
    CONFERMA: "Chiudi il turno",
    CHIUSO: "Turno chiuso, puoi timbrare",
    IN_PAUSA_PREFIX: "Eri in pausa dalle",
    IN_PAUSA_SUFFIX: "e non hai timbrato la fine della pausa: indica quando hai ripreso.",
    ETICHETTA_FINE_PAUSA: "Fine pausa",
    CONFERMA_DICHIARAZIONE: "Confermo la dichiarazione",
  },
  GIORNATA_VUOTA: {
    TITOLO: "Giustifica la giornata di ieri",
    DESCRIZIONE_PREFIX: "Non risultano timbrature per il",
    DESCRIZIONE_SUFFIX:
      "indica il motivo per poter timbrare di nuovo.",
    ETICHETTA_NOTA: "Nota (facoltativa)",
    CONFERMA: "Invia giustificazione",
    INVIATA: "Giustificazione inviata, puoi timbrare",
  },
  ERRORI: {
    GENERICO: "Errore imprevisto",
    NON_AUTORIZZATO: "Non sei autorizzato a questa operazione",
    ORARIO_OBBLIGATORIO: "Indica l'orario di uscita",
    ORARIO_FUTURO: "L'orario non può essere nel futuro",
    ORARIO_PRECEDENTE_ENTRATA:
      "L'orario di uscita deve essere dopo l'entrata del turno",
    TURNO_GIA_CHIUSO: "Il turno risulta già chiuso",
    TURNO_DI_OGGI: "Questo turno è di oggi, usa i pulsanti normali",
    FINE_PAUSA_OBBLIGATORIA: "Indica l'orario di fine pausa",
    DICHIARAZIONE_MANCANTE: "Per indicare la fine della pausa devi confermare la dichiarazione",
    ORARIO_FINE_PAUSA: "La fine della pausa deve essere dopo l'inizio della pausa e nello stesso giorno",
    ORARIO_USCITA_DOPO_PAUSA: "L'orario di uscita deve essere dopo la fine della pausa e nello stesso giorno",
    SEQUENZA: "Il turno non risulta più da chiudere: ricarica la pagina",
  },
} as const;
