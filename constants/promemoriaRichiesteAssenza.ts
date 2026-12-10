export const PROMEMORIA_RICHIESTE_ASSENZA = {
  // Orario (minuti dalla mezzanotte, ora Italia) del promemoria giornaliero
  // per le richieste di ferie/permesso ancora in attesa.
  SOGLIA_MINUTI: 9 * 60 + 15,
  TESTI: {
    NUOVA_TITOLO: "Nuova richiesta di assenza",
    PROMEMORIA_TITOLO_SINGOLARE: "Una richiesta di assenza da approvare",
    PROMEMORIA_TITOLO_PLURALE: "richieste di assenza da approvare",
    PROMEMORIA_INTRO_SINGOLARE:
      "Questa richiesta è ancora in attesa. Finché non la approvi o la rifiuti, nel report paghe quei giorni restano vuoti:",
    PROMEMORIA_INTRO_PLURALE:
      "Queste richieste sono ancora in attesa. Finché non le approvi o le rifiuti, nel report paghe quei giorni restano vuoti:",
    APPROVA_O_RIFIUTA_SINGOLARE: "Approvala o rifiutala dal Calendario",
    APPROVA_O_RIFIUTA_PLURALE: "Approvale o rifiutale dal Calendario",
    PROMEMORIA_FINCHE:
      "Riceverai un promemoria ogni giorno lavorativo finché la richiesta non viene approvata o rifiutata.",
  },
} as const;
