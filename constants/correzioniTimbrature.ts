export const CORREZIONI_TIMBRATURE = {
  SOGLIA_ORA_ENTRATA: 8,
  SOGLIA_ORA_USCITA: 17,
  // In minuti dalla mezzanotte (ora Italia): 12:45 e 13:45
  SOGLIA_MINUTI_PAUSA: 12 * 60 + 45,
  SOGLIA_MINUTI_RIENTRO: 13 * 60 + 45,
  CODICE_USCITA_VALIDITA_MINUTI: 10,
  // Tempo per completare la procedura di uscita (lavorazioni, foto, km)
  // dopo aver confermato il codice.
  CODICE_USCITA_CONFERMA_VALIDA_MINUTI: 30,
  CODICE_USCITA_MAX_TENTATIVI: 5,
  CODICE_USCITA_MAX_RICHIESTE: 3,
  CODICE_USCITA_FINESTRA_RICHIESTE_MINUTI: 10,
  // Push che insistono (ogni 15 minuti, a ogni giro del cron) finché il
  // dipendente non timbra: pausa oltre un'ora, uscita non timbrata la sera.
  PAUSA_INSISTENTE_DOPO_MINUTI: 60,
  USCITA_INSISTENTE_DA_MINUTI: 18 * 60,
  USCITA_INSISTENTE_FINO_MINUTI: 20 * 60,
  // Stesso tag = la notifica nuova sostituisce la precedente, senza accumularsi.
  TAG_PUSH_PAUSA: "cantivo-pausa",
  TAG_PUSH_USCITA: "cantivo-uscita",
} as const;

export const CORREZIONI_TIMBRATURE_TESTI = {
  PUSH: {
    ENTRATA_TITOLO: "Ti sei ricordato di timbrare?",
    ENTRATA_CORPO: "Non risulta ancora un'entrata registrata oggi.",
    USCITA_TITOLO: "Ti sei ricordato di timbrare l'uscita?",
    USCITA_CORPO: "Non risulta ancora un'uscita registrata oggi.",
    PAUSA_TITOLO: "Ti sei ricordato di timbrare la pausa?",
    PAUSA_CORPO: "Non risulta ancora una pausa pranzo registrata oggi.",
    RIENTRO_TITOLO: "Ti sei ricordato di timbrare il rientro?",
    RIENTRO_CORPO: "Non risulta ancora un rientro dalla pausa registrato oggi.",
    PAUSA_LUNGA_TITOLO: "Sei ancora in pausa?",
    PAUSA_LUNGA_CORPO: "La pausa dura da più di un'ora. Se hai ripreso a lavorare, premi Fine pausa.",
    USCITA_SERALE_TITOLO: "Stai ancora lavorando?",
    USCITA_SERALE_CORPO: "Se hai finito, timbra l'uscita.",
  },
  BANNER: {
    ENTRATA_TITOLO: "Non risulta ancora un'entrata oggi",
    ENTRATA_DESCRIZIONE:
      "Se sei appena arrivato, timbra l'entrata dal pulsante in alto. Se sei arrivato prima e non hai timbrato, dichiara l'orario di arrivo.",
    ENTRATA_ETICHETTA_ORARIO: "Orario di arrivo",
    ENTRATA_CONTINUA: "Dichiara orario",
    ENTRATA_CONFERMA_DICHIARAZIONE: "Confermo la dichiarazione",
    ENTRATA_INVIA: "Invia dichiarazione",
    USCITA_TITOLO: "Non risulta ancora un'uscita oggi",
    USCITA_DESCRIZIONE:
      "Se te la sei dimenticata, indica l'orario reale: ti invieremo un codice via email per confermare.",
    ETICHETTA_ORARIO: "Orario effettivo",
    CONFERMA: "Registra",
    CODICE_INVIATO: "Ti abbiamo inviato un codice a",
    CODICE_ETICHETTA: "Codice di 6 cifre",
    CODICE_CONFERMA: "Conferma codice",
    CODICE_REINVIA: "Invia un nuovo codice",
    ANNULLA: "Annulla",
  },
  // Testo legale della dichiarazione: ogni modifica va fatta con una nuova
  // VERSIONE, perché la versione accettata viene salvata con la timbratura.
  DICHIARAZIONE_ENTRATA: {
    VERSIONE: "v1",
    TESTO:
      "Dichiaro di essere arrivato sul luogo di lavoro alle ore {ORARIO} di oggi e di aver dimenticato di registrare l'entrata. Dichiaro inoltre che dal mio arrivo fino a questo momento non mi è accaduto alcun incidente, infortunio o altro evento rilevante per la sicurezza sul lavoro. Sono consapevole che questa dichiarazione viene conservata e che l'azienda può verificare e modificare l'orario indicato.",
  },
  // Fine pausa dimenticata (stesse regole: nuova VERSIONE per ogni modifica).
  // v1 provvisoria, in attesa di validazione del consulente del lavoro.
  DICHIARAZIONE_RIENTRO: {
    VERSIONE: "v1",
    TESTO:
      "Dichiaro di aver ripreso il lavoro alle ore {ORARIO} di oggi e di aver dimenticato di registrare la fine della pausa. Dichiaro inoltre che dalla ripresa fino a questo momento non mi è accaduto alcun incidente, infortunio o altro evento rilevante per la sicurezza sul lavoro. Sono consapevole che questa dichiarazione viene conservata e che l'azienda può verificare e modificare l'orario indicato.",
  },
  FINE_PAUSA: {
    RIPRENDO_ADESSO: "Riprendo adesso",
    RIPRENDO_ADESSO_DESCRIZIONE: "Fine pausa con l'orario di adesso",
    ALTRO_CANTIERE: "Riprendo su un altro cantiere",
    ALTRO_CANTIERE_SU: "Su:",
    ALTRO_CANTIERE_NUOVO: "un nuovo cantiere",
    ALTRO_CANTIERE_SCEGLI: "Scegli prima il nuovo cantiere nell'elenco qui sopra",
    DICHIARATA: "Ho ripreso prima",
    DICHIARATA_DESCRIZIONE: "Hai dimenticato di timbrare: indica quando hai ripreso",
    ETICHETTA_ORARIO: "Orario in cui hai ripreso",
    CONTINUA: "Continua",
    CONFERMA_DICHIARAZIONE: "Confermo la dichiarazione",
    INVIA: "Registra fine pausa",
    ANNULLA: "Annulla",
    REGISTRATA: "Fine pausa registrata",
    ORARIO_NON_VALIDO: "L'orario deve essere dopo l'inizio della pausa e non nel futuro",
    DICHIARAZIONE_MANCANTE: "Per indicare la fine della pausa devi confermare la dichiarazione",
  },
  ERRORI: {
    GENERICO: "Correzione non riuscita",
    DICHIARAZIONE_MANCANTE: "Per correggere l'entrata devi confermare la dichiarazione",
    CANTIERE_O_ATTIVITA: "Seleziona prima il cantiere o l'attività",
    CODICE_NON_CONFERMATO: "Conferma prima il codice ricevuto via email",
    CODICE_FORMATO: "Il codice è composto da 6 cifre",
    CODICE_ERRATO: "Codice errato",
    CODICE_SCADUTO: "Codice scaduto: richiedine uno nuovo",
    CODICE_ASSENTE: "Nessun codice attivo: richiedine uno nuovo",
    CODICE_TROPPI_TENTATIVI: "Troppi tentativi: richiedi un nuovo codice",
    CODICE_TROPPE_RICHIESTE: "Hai richiesto troppi codici: riprova tra qualche minuto",
    CODICE_INVIO: "Invio del codice non riuscito: riprova",
    FUORI_FINESTRA: "Correzione non disponibile in questo momento",
    ORARIO_OBBLIGATORIO: "Inserisci l'orario",
    ORARIO_FUTURO: "L'orario indicato non può essere nel futuro",
    ORARIO_PRECEDENTE:
      "L'orario indicato deve essere successivo all'ultima timbratura di oggi",
    IN_FERIE_O_PERMESSO:
      "Oggi risulti in ferie/permesso: la timbratura non è disponibile",
  },
  MESSAGGI: {
    REGISTRATA: "Timbratura registrata",
    CODICE_CONFERMATO: "Codice confermato",
  },
} as const;
