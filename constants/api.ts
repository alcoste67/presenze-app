export const API_ROUTES = {
  CREA_DIPENDENTE_CON_AUTH:
    "/api/dipendenti/crea-con-auth",
  ELIMINA_CANTIERE_SE_VUOTO:
    "/api/cantieri/elimina-se-vuoto",
  ELIMINA_DIPENDENTE_SE_VUOTO:
    "/api/dipendenti/elimina-se-vuoto",
  LAVORAZIONI_ESTRAI_DA_COMPUTO:
    "/api/lavorazioni/estrai-da-computo",
  MODULI_FOTOVOLTAICI_ESTRAI_DA_SCHEDA:
    "/api/moduli-fotovoltaici/estrai-da-scheda",
  REPORT_LIBRO_PRESENZE:
    "/api/report/libro-presenze",
  REPORT_PAGHE:
    "/api/report/paghe",
  REPORT_PRESENZE:
    "/api/report/presenze",
  REPORT_PRESENZE_PDF:
    "/api/report/presenze-pdf",
  REPORT_COMMESSA_PDF:
    "/api/report/commessa-pdf",
  REPORT_COMMESSA_EXCEL:
    "/api/report/commessa-excel",
  REPORT_SAL_FREEZE_PDF:
    "/api/report/sal-freeze-pdf",
  REPORT_SAL_FREEZE_EXCEL:
    "/api/report/sal-freeze-excel",
  REPORT_SAL_FREEZE_EXCEL_MULTIPLO:
    "/api/report/sal-freeze-excel-multiplo",
  SAL_FREEZE_MENSILI:
    "/api/sal-freeze/mensili",
  SAL_FREEZE_DETTAGLIO:
    "/api/sal-freeze/dettaglio",
  SAL_FREEZE_CONFERMA:
    "/api/sal-freeze/conferma",
  SAL_FREEZE_RIGENERA:
    "/api/sal-freeze/rigenera",
  SAL_FREEZE_LAVORAZIONE:
    "/api/sal-freeze/lavorazione",
  REPORT_RAPPORTO_INTERVENTO_PDF:
    "/api/report/rapporto-intervento-pdf",
  VERIFICA_DIPENDENTE_ATTIVO:
    "/api/dipendenti/verifica-attivo",
  CONTROLLO_COSTI_CONTRATTO:
    "/api/controllo-costi/contratto",
  CONTROLLO_COSTI_DASHBOARD:
    "/api/controllo-costi/dashboard",
  CONTROLLO_COSTI_MATERIALI:
    "/api/controllo-costi/materiali",
  COMMESSA_CANTIERI:
    "/api/commessa/cantieri",
  DIPENDENTI_IMPORTA_LUL:
    "/api/dipendenti/importa-lul",
  DIPENDENTI_AGGIORNA_EMAIL:
    "/api/dipendenti/aggiorna-email",
  PUSH_SUBSCRIBE:
    "/api/push/subscribe",
  PUSH_UNSUBSCRIBE:
    "/api/push/unsubscribe",
  TIMBRATURE_CORREZIONE:
    "/api/timbrature/correzione",
  TIMBRATURE_CORREZIONE_USCITA_RICHIEDI:
    "/api/timbrature/correzione-uscita/richiedi",
  TIMBRATURE_CORREZIONE_USCITA_CONFERMA:
    "/api/timbrature/correzione-uscita/conferma",
  TIMBRATURE_DICHIARATE:
    "/api/timbrature/dichiarate",
  TIMBRATURE_DICHIARATE_VERIFICA:
    "/api/timbrature/dichiarate/verifica",
  TIMBRATURE_MODIFICA_ORARIO:
    "/api/timbrature/modifica-orario",
  TIMBRATURE_AGGIUNGI:
    "/api/timbrature/aggiungi",
  TIMBRATURE_FINE_PAUSA_DICHIARATA:
    "/api/timbrature/fine-pausa-dichiarata",
  TIMBRATURE_NOTIFICA_ADMIN:
    "/api/timbrature/notifica-admin",
  PIANIFICAZIONI:
    "/api/pianificazioni",
  ASSENZE:
    "/api/assenze",
  ASSENZE_COMPILA_GIORNATA:
    "/api/assenze/compila-giornata",
  ASSENZE_MALATTIA:
    "/api/assenze/malattia",
  TIMBRATURE_CORREZIONE_ADMIN:
    "/api/timbrature/correzione-admin",
  TIMBRATURE_CORREZIONE_ADMIN_RISPONDI:
    "/api/timbrature/correzione-admin/rispondi",
  PLATFORM_ADMIN_CHECK:
    "/api/platform-admin/check",
  MODULI_ABILITATI:
    "/api/moduli-abilitati",
  TIMBRATURE_BLOCCO_GIORNO_PRECEDENTE:
    "/api/timbrature/blocco-giorno-precedente",
  TIMBRATURE_CHIUDI_TURNO_PRECEDENTE:
    "/api/timbrature/chiudi-turno-precedente",
  NOTE_SPESE:
    "/api/note-spese",
  NOTE_CHILOMETRI:
    "/api/note-chilometri",
  NOTE_CHILOMETRI_RIMBORSI_MENSILI:
    "/api/note-chilometri/rimborsi-mensili",
  TIMBRATURE_CORREZIONE_ADMIN_GIORNATA_LAVORATA:
    "/api/timbrature/correzione-admin/giornata-lavorata",
  REPORT_SPESE_RIMBORSI_PDF:
    "/api/report/spese-rimborsi-pdf",
} as const;

export const API_HEADERS = {
  AUTHORIZATION: "Authorization",
  CONTENT_TYPE: "Content-Type",
  APPLICATION_JSON: "application/json",
  BEARER_PREFIX: "Bearer ",
} as const;

export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  TROPPE_RICHIESTE: 429,
  INTERNAL_SERVER_ERROR: 500,
} as const;
