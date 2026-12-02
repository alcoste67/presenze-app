export const BLOCCO_SEQUENZA_TESTI = {
  TITOLO: "⚠️ Sequenza timbrature non valida",
  DESCRIZIONE_PREFIX: "Non puoi timbrare",
  BOTTONE_CHIUDI: "Chiudi",
  ERRORI: {
    ENTRATA_DOPPIA: "Hai già timbrato entrata. Timbra PAUSA o USCITA prima.",
    PAUSA_SENZA_ENTRATA: "Nessuna entrata registrata. Timbra ENTRATA prima.",
    PAUSA_DOPPIA: "Hai già timbrato pausa. Timbra RIENTRO o USCITA prima.",
    RIENTRO_SENZA_ENTRATA: "Non sei in pausa. Timbra PAUSA prima di RIENTRO.",
    USCITA_SENZA_ENTRATA: "Nessuna entrata registrata. Timbra ENTRATA prima.",
    CAMBIO_CANTIERE_SENZA_ENTRATA: "Sequenza non valida. Timbra PAUSA prima di CAMBIO CANTIERE.",
  },
} as const;
