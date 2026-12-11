"use client";

import {
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Image from "next/image";
import Link from "next/link";
import {
  isAuthError,
  type AuthChangeEvent,
  type User,
} from "@supabase/supabase-js";
import {
  ArrowRight,
  Building2,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  FileText,
  History,
  Pause,
  Receipt,
  Sun,
  Users,
} from "lucide-react";

import {
  AUTH_ERROR_CODES,
  AUTH_HTTP_STATUS,
  AUTH_OTP,
  AUTH_TESTI,
} from "@/constants/auth";
import { ASSENZE_TESTI, LABEL_TIPO_ASSENZA_MINUSCOLO } from "@/constants/assenze";
import { NOTE_SPESE_TESTI } from "@/constants/noteSpese";
import { CHECKLIST_FOTOVOLTAICO_TESTI } from "@/constants/checklistFotovoltaico";
import { CHECKLIST_WALLBOX_TESTI } from "@/constants/checklistWallbox";
import { ORDINI_LAVORO_TESTI } from "@/constants/ordiniLavoro";
import { LAVORAZIONI_LIMITI } from "@/constants/lavorazioni";
import { PIANIFICAZIONI_TESTI } from "@/constants/pianificazioni";
import { RAPPORTI_INTERVENTO_TESTI } from "@/constants/rapportiIntervento";
import { APP_ROUTES } from "@/constants/routes";
import {
  STATI,
  TIMBRATURE,
  TIMBRATURE_TESTI,
} from "@/constants/stati";
import { ATTIVITA } from "@/constants/attivita";
import { TIMBRATURE_LAVORAZIONI_TESTI } from "@/constants/timbratureLavorazioni";
import { TipoAttivita } from "@/types/attivita";
import type { RichiestaAssenza, TipoAssenza } from "@/types/assenze";
import type { LavorazioneCantiere } from "@/types/lavorazioni";
import {
  type StatoLavoratore,
  TipoTimbratura,
} from "@/types/timbrature";
import type { TimbraturaLavorazioneInput } from "@/types/timbratureLavorazioni";

import { getMessaggioErrore } from "@/lib/errors";
import { ascoltaSessioneAuth } from "@/services/auth/ascoltaSessioneAuth";
import { esciAuth } from "@/services/auth/esciAuth";
import { inviaCodiceOtp } from "@/services/auth/inviaCodiceOtp";
import { loadUtenteAuth } from "@/services/auth/loadUtenteAuth";
import { verificaCodiceOtp } from "@/services/auth/verificaCodiceOtp";
import { loadCantieri } from "@/services/cantieri/loadCantieri";
import { isAdmin } from "@/services/dipendenti/isAdmin";
import { isDipendenteAttivo } from "@/services/dipendenti/isDipendenteAttivo";
import {
  loadDipendenteByUserId,
  type DipendenteBase,
} from "@/services/dipendenti/loadDipendenteByUserId";
import { loadLavorazioniAttiveCantiere } from "@/services/lavorazioni/loadLavorazioniAttiveCantiere";
import { loadCollaborazioni } from "@/services/collaborazioni/loadCollaborazioni";
import { proponiLavorazione } from "@/services/lavorazioni/proponiLavorazione";
import { creaCantiere } from "@/services/cantieri/creaCantiere";
import { assegnaCantiereTimbratura } from "@/services/timbrature/assegnaCantiereTimbratura";
import { creaRapportoIntervento } from "@/services/rapportiIntervento/creaRapportoIntervento";
import { loadMacchinariPubblici } from "@/services/macchinari/loadMacchinariPubblici";
import { creaCostoMacchinarioCommessa } from "@/services/costiMacchinari/creaCostoMacchinarioCommessa";
import { comprimiFoto } from "@/lib/compressioneFoto";
import { uploadFotoLavorazione } from "@/services/foto/uploadFotoLavorazione";
import type { MacchinarioPubblico } from "@/types/macchinari";

import { useTimbrature } from "@/hooks/useTimbrature";

import { SelectAttivita } from "@/components/attivita/SelectAttivita";
import { SelectCantiere } from "@/components/cantieri/SelectCantiere";
import { RichiestaAssenzaDialog } from "@/components/assenze/RichiestaAssenzaDialog";
import { fetchRichiesteAssenza } from "@/services/assenze/fetchRichiesteAssenza";
import { checkAccessoWallbox } from "@/services/checklistWallbox/checkAccessoWallbox";
import { checkAccessoFotovoltaico } from "@/services/checklistFotovoltaico/checkAccessoFotovoltaico";
import { checkRestrizioneWallboxA2C } from "@/services/checklistWallbox/checkSoloWallboxA2C";
import { fetchModuliAbilitati } from "@/services/moduliBackoffice/fetchModuliAbilitati";
import { MODULI_BACKOFFICE } from "@/constants/moduliBackoffice";
import { fetchBloccoGiornoPrecedente } from "@/services/timbrature/fetchBloccoGiornoPrecedente";
import { chiudiTurnoPrecedenteClient } from "@/services/timbrature/chiudiTurnoPrecedenteClient";
import { dichiaraFinePausaClient } from "@/services/timbrature/dichiaraFinePausaClient";
import { chiudiNotifichePromemoria } from "@/lib/notifichePromemoria";
import { SceltaFinePausa } from "@/components/timbrature/SceltaFinePausa";
import { correggiTimbratura } from "@/services/timbrature/correggiTimbratura";
import { BLOCCO_GIORNO_PRECEDENTE_TESTI } from "@/constants/bloccoGiornoPrecedente";
import { BloccoGiornoPrecedente, type ChiusuraTurnoInput } from "@/components/timbrature/BloccoGiornoPrecedente";
import { BloccoDurantaGiornata } from "@/components/timbrature/BloccoDurantaGiornata";
import type { BloccoGiornoPrecedente as BloccoGiornoPrecedenteInfo } from "@/types/bloccoGiornoPrecedente";
import { CostiCommessaHome } from "@/components/commessa/CostiCommessaHome";
import { CalendarioLavoriHome } from "@/components/pianificazioni/CalendarioLavoriHome";
import { PushOptIn } from "@/components/notifichePush/PushOptIn";
import { CorrezioneTimbraturaBanner } from "@/components/timbrature/CorrezioneTimbraturaBanner";
import { CORREZIONI_TIMBRATURE, CORREZIONI_TIMBRATURE_TESTI } from "@/constants/correzioniTimbrature";
import { dataRomaDi, dataRomaOggi, giornoLavorativoRoma, oraRomaAttuale } from "@/lib/timezoneRoma";
import { notificaAdminSeAbilitato } from "@/services/timbrature/notificaAdminSeAbilitato";
import { fetchNoteChilometri } from "@/services/noteSpese/fetchNoteChilometri";
import { salvaNotaChilometriClient } from "@/services/noteSpese/salvaNotaChilometriClient";
import { AppHeader } from "@/components/ui/AppHeader";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/utils";

// ─── Types ───────────────────────────────────────────────────────────────────

type Cantiere = {
  id: string;
  nome: string;
};

type PercentualiLavorazioniUscita = Record<string, string>;

type TipoDialogLavorazioni =
  | typeof TIMBRATURE.USCITA
  | typeof TIMBRATURE.CAMBIO_CANTIERE
  | "CHIUDI_TURNO_PRECEDENTE"
  | "CORREZIONE_USCITA_OGGI";

// ─── Local constants ──────────────────────────────────────────────────────────

const STATO_DOT: Record<StatoLavoratore, string> = {
  [STATI.FUORI]: "bg-text-subtle",
  [STATI.DENTRO]: "bg-success-500",
  [STATI.IN_PAUSA]: "bg-warning-500",
};

const STATO_LABEL_COLOR: Record<StatoLavoratore, string> = {
  [STATI.FUORI]: "text-text-muted",
  [STATI.DENTRO]: "text-success-500",
  [STATI.IN_PAUSA]: "text-warning-500",
};

// ─── Auth helpers ─────────────────────────────────────────────────────────────

function isErroreRateLimitAuth(error: unknown): boolean {
  return (
    isAuthError(error) &&
    (error.status === AUTH_HTTP_STATUS.TROPPE_RICHIESTE ||
      error.code === AUTH_ERROR_CODES.OVER_REQUEST_RATE_LIMIT ||
      error.code === AUTH_ERROR_CODES.OVER_EMAIL_SEND_RATE_LIMIT)
  );
}

function getMessaggioErroreAuth(error: unknown) {
  if (isErroreRateLimitAuth(error)) {
    return AUTH_TESTI.ERRORI.RATE_LIMIT;
  }

  if (isAuthError(error)) {
    if (
      error.code === AUTH_ERROR_CODES.OTP_EXPIRED ||
      error.code === AUTH_ERROR_CODES.INVALID_CREDENTIALS
    ) {
      return AUTH_TESTI.ERRORI.CODICE_NON_VALIDO;
    }

    if (
      error.code === AUTH_ERROR_CODES.USER_NOT_FOUND ||
      error.code === AUTH_ERROR_CODES.EMAIL_ADDRESS_INVALID ||
      error.code === AUTH_ERROR_CODES.EMAIL_ADDRESS_NOT_AUTHORIZED
    ) {
      return AUTH_TESTI.ERRORI.EMAIL_NON_AUTORIZZATA;
    }
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return AUTH_TESTI.ERRORI.GENERICO;
}

function formattaCooldownAuth(secondi: number) {
  return `${AUTH_TESTI.COOLDOWN_PREFIX} ${secondi}${AUTH_TESTI.COOLDOWN_SUFFIX}`;
}

// ─── Timbratura helpers ───────────────────────────────────────────────────────

function formattaOra(data: string): string {
  if (!data) return "—";
  return new Intl.DateTimeFormat("it-IT", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(data));
}

function getUltimaTimbraturaLabel(
  ultimaTimbratura: { tipo: string; created_at: string } | null
): string {
  if (!ultimaTimbratura) {
    return TIMBRATURE_TESTI.STATO.NESSUNA_TIMBRATURA;
  }

  const tipo =
    ultimaTimbratura.tipo === TIMBRATURE.CAMBIO_CANTIERE
      ? TIMBRATURE_TESTI.STATO.CAMBIO_CANTIERE_LABEL
      : ultimaTimbratura.tipo;

  return `${tipo} ${TIMBRATURE_TESTI.STATO.ULTIMA_TIMBRATURA_ORA} ${formattaOra(ultimaTimbratura.created_at)}`;
}

function getStatoDescrizione(
  stato: StatoLavoratore,
  cantiereName: string | null
): string {
  if (stato === STATI.DENTRO) {
    const desc = TIMBRATURE_TESTI.STATO.DENTRO_DESCRIZIONE;
    return cantiereName ? `${desc} · ${cantiereName}` : desc;
  }
  if (stato === STATI.IN_PAUSA) {
    return TIMBRATURE_TESTI.STATO.IN_PAUSA_DESCRIZIONE;
  }
  return TIMBRATURE_TESTI.STATO.FUORI_DESCRIZIONE;
}

// ─── Local components ─────────────────────────────────────────────────────────

function TimbratureButton({
  label,
  sub,
  loading,
  onClick,
  variant = "primary",
  icon,
}: {
  label: string;
  sub: string;
  loading: boolean;
  onClick: () => void;
  variant?: "primary" | "secondary";
  icon?: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      className={cn(
        "flex items-center justify-between gap-4 w-full px-4 py-4 rounded-md",
        "transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50",
        variant === "primary"
          ? "bg-brand-500 text-white hover:bg-brand-600"
          : "border border-border bg-bg-card text-text-primary hover:bg-bg-subtle"
      )}
    >
      <span className="min-w-0 text-left">
        <span className="block text-sm font-medium">
          {loading ? TIMBRATURE_TESTI.AZIONI.SALVATAGGIO : label}
        </span>
        <span className="mt-0.5 block text-xs opacity-70">{sub}</span>
      </span>
      <span
        className={cn(
          "shrink-0 flex h-8 w-8 items-center justify-center rounded-full",
          variant === "primary" ? "bg-white/15" : "bg-bg-subtle"
        )}
      >
        {loading ? (
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
        ) : (
          icon ?? <ArrowRight className="h-4 w-4" />
        )}
      </span>
    </button>
  );
}

function KpiCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-bg-subtle rounded-md p-3">
      <p className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
        {label}
      </p>
      <p className="mt-1 text-sm font-medium text-text-primary truncate">{value}</p>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function HomePage() {
  // ── Toast ─────────────────────────────────────────────────────────────────

  const toast = useToast();

  // ── State ────────────────────────────────────────────────────────────────

  const [user, setUser] = useState<User | null>(null);

  const [dipendente, setDipendente] = useState<DipendenteBase | null>(null);

  const [cantieri, setCantieri] = useState<Cantiere[]>([]);

  const [cantiereId, setCantiereId] = useState("");

  const [attivitaTipo, setAttivitaTipo] = useState<TipoAttivita | "">("");

  const [lavorazioniUscita, setLavorazioniUscita] = useState<
    LavorazioneCantiere[]
  >([]);

  const [lavorazioniUscitaSelezionate, setLavorazioniUscitaSelezionate] =
    useState<string[]>([]);

  // Filtro per macro-area in uscita ("" = tutte)
  const [categoriaFiltroUscita, setCategoriaFiltroUscita] = useState("");

  const [
    percentualiLavorazioniUscita,
    setPercentualiLavorazioniUscita,
  ] = useState<PercentualiLavorazioniUscita>({});

  const [cantiereIdUscita, setCantiereIdUscita] = useState<string | null>(null);

  const [cantiereIdNuovoCambio, setCantiereIdNuovoCambio] = useState<
    string | null
  >(null);

  const [tipoDialogLavorazioni, setTipoDialogLavorazioni] =
    useState<TipoDialogLavorazioni | null>(null);

  const [mostraLavorazioniUscita, setMostraLavorazioniUscita] = useState(false);

  // ── Popup km percorsi, dopo timbratura uscita (solo auto propria) ──
  const [mostraPopupKmUscita, setMostraPopupKmUscita] = useState(false);
  const [kmUscitaInput, setKmUscitaInput] = useState("");
  const [kmUscitaData, setKmUscitaData] = useState(dataRomaOggi());
  const [salvataggioKmUscitaInCorso, setSalvataggioKmUscitaInCorso] = useState(false);

  // ── Wizard uscita: lavorazioni → macchinari → foto ──
  type StepUscita = "CANTIERE" | "LAVORAZIONI" | "MACCHINARI" | "FOTO";
  type MacchinarioUsato = { localId: string; macchinarioId: string; ore: string };
  type FotoUscita = {
    localId: string;
    file: File;
    anteprima: string;
    lavorazioneId: string;
    nota: string;
    stato: "in_attesa" | "caricamento" | "ok" | "errore";
  };
  const [stepUscita, setStepUscita] = useState<StepUscita>("LAVORAZIONI");
  const [macchinariDisponibili, setMacchinariDisponibili] = useState<
    MacchinarioPubblico[]
  >([]);
  const [macchinariUsati, setMacchinariUsati] = useState<MacchinarioUsato[]>([]);
  const [fotoUscita, setFotoUscita] = useState<FotoUscita[]>([]);
  const [salvataggioUscita, setSalvataggioUscita] = useState(false);
  const [timbraturaUscitaId, setTimbraturaUscitaId] = useState<string | null>(null);
  const [nuovaLavorazioneNome, setNuovaLavorazioneNome] = useState("");
  const [propostaInCorso, setPropostaInCorso] = useState(false);
  const [nomeCantiereNuovo, setNomeCantiereNuovo] = useState("");
  const [indirizzoCantiereNuovo, setIndirizzoCantiereNuovo] = useState("");
  // true quando la creazione cantiere nuovo avviene all'ingresso (non all'uscita)
  const [cantiereNuovoEntrata, setCantiereNuovoEntrata] = useState(false);
  // true quando la creazione cantiere nuovo avviene per un cambio cantiere in pausa
  const [cantiereNuovoCambio, setCantiereNuovoCambio] = useState(false);
  const [creazioneCantiereInCorso, setCreazioneCantiereInCorso] = useState(false);
  const [creaBozzaRapporto, setCreaBozzaRapporto] = useState(false);

  const [erroreLavorazioniUscita, setErroreLavorazioniUscita] = useState<
    string | null
  >(null);

  const [inizializzato, setInizializzato] = useState(false);

  const [mostraBackoffice, setMostraBackoffice] = useState(false);
  const [wallboxVisibile, setWallboxVisibile] = useState(false);
  const [noteSpeseVisibile, setNoteSpeseVisibile] = useState(false);
  const [checklistFotovoltaicoVisibile, setChecklistFotovoltaicoVisibile] = useState(false);
  const [adminFuniVisibile, setAdminFuniVisibile] = useState(false);
  const [richiestaAssenzaTipo, setRichiestaAssenzaTipo] =
    useState<TipoAssenza | null>(null);
  const [assenzaOggi, setAssenzaOggi] = useState<RichiestaAssenza | null>(null);
  const [bloccoGiorno, setBloccoGiorno] = useState<BloccoGiornoPrecedenteInfo | null>(
    null
  );
  const [bloccoSequenza, setBloccoSequenza] = useState<string | null>(null);
  // Data/ora scelte per chiudere un turno aperto da giorni fa: servono per
  // compilare la wizard lavorazioni (stessi passaggi obbligatori di
  // un'uscita normale) e per datare correttamente km/macchinari.
  const [correzioneTurnoOrario, setCorrezioneTurnoOrario] = useState<ChiusuraTurnoInput | null>(null);
  const [chiusuraTurnoInCorso, setChiusuraTurnoInCorso] = useState(false);
  const [sceltaFinePausaAperta, setSceltaFinePausaAperta] = useState(false);
  // Orario scelto correggendo un'uscita di oggi (banner "non risulta
  // ancora un'uscita oggi"): stessa idea di correzioneTurnoOrario ma per
  // il giorno corrente, serve solo l'ora.
  const [correzioneUscitaOrario, setCorrezioneUscitaOrario] = useState<
    string | null
  >(null);
  const [correzioneUscitaInCorso, setCorrezioneUscitaInCorso] = useState(false);
  const [invitiCollabInAttesa, setInvitiCollabInAttesa] = useState(0);
  const [novitaLavorazioniCantiereId, setNovitaLavorazioniCantiereId] = useState<
    string | null
  >(null);
  const [novitaAvanzamentiCollab, setNovitaAvanzamentiCollab] = useState(false);

  const [emailLogin, setEmailLogin] = useState("");

  const [codiceOtp, setCodiceOtp] = useState("");

  const [codiceInviato, setCodiceInviato] = useState(false);

  const [loadingInvioCodice, setLoadingInvioCodice] = useState(false);

  const [loadingVerificaCodice, setLoadingVerificaCodice] = useState(false);

  const [erroreAuth, setErroreAuth] = useState<string | null>(null);

  const [messaggioAuth, setMessaggioAuth] = useState<string | null>(null);

  const [cooldownOtp, setCooldownOtp] = useState(0);

  const authUserIdRef = useRef<string | null>(null);
  const authSyncInCorsoRef = useRef(false);

  const loadingAuth = loadingInvioCodice || loadingVerificaCodice;

  // ── Timbrature ───────────────────────────────────────────────────────────

  const {
    ultimaTimbratura,
    statoAttuale,
    loadingTimbratura,
    refreshUltimaTimbratura,
    handleTimbratura,
  } = useTimbrature({
    userId: user?.id || null,
  });

  // ── Derived ──────────────────────────────────────────────────────────────

  const cantiereCorrentiNome =
    cantieri.find((c) => c.id === ultimaTimbratura?.cantiere_id)?.nome ?? null;

  // Cambiando stato (es. fine pausa, uscita) si chiude la notifica che
  // insisteva su quello precedente. Solo sui cambi visti in questa sessione:
  // al primo caricamento lo stato "passa" da FUORI a quello vero.
  const statoPrecedenteRef = useRef(statoAttuale);
  useEffect(() => {
    const precedente = statoPrecedenteRef.current;
    statoPrecedenteRef.current = statoAttuale;
    if (precedente !== statoAttuale && ultimaTimbratura) {
      void chiudiNotifichePromemoria(precedente);
    }
  }, [statoAttuale, ultimaTimbratura]);

  // "Riprendo su un altro cantiere" (cambio cantiere): solo se il turno è su
  // un cantiere; la destinazione è quella scelta nell'elenco della card.
  const destinazioneCambio =
    attivitaTipo === ATTIVITA.CANTIERE_NUOVO
      ? CORREZIONI_TIMBRATURE_TESTI.FINE_PAUSA.ALTRO_CANTIERE_NUOVO
      : cantiereId && cantiereId !== ultimaTimbratura?.cantiere_id
        ? cantieri.find((c) => c.id === cantiereId)?.nome ?? null
        : null;
  const cambioCantiereFinePausa =
    ultimaTimbratura?.cantiere_id && !ultimaTimbratura.attivita_tipo
      ? { destinazione: destinazioneCambio }
      : null;

  // Promemoria/correzione: entrata mancante dopo le 8, uscita mancante dopo
  // le 17 (guardrail rivalidati comunque lato server, vedi /api/timbrature/correzione)
  // Niente promemoria sabato, domenica e festivi: nessuno lavora quei giorni.
  const promemoriaTimbraturaTipo = useMemo(() => {
    if (!giornoLavorativoRoma()) {
      return null;
    }

    const oraRoma = oraRomaAttuale();
    const ultimaOggi = ultimaTimbratura
      ? dataRomaDi(ultimaTimbratura.created_at) === dataRomaOggi()
      : false;

    if (
      oraRoma >= CORREZIONI_TIMBRATURE.SOGLIA_ORA_ENTRATA &&
      statoAttuale === STATI.FUORI &&
      !ultimaOggi
    ) {
      return "ENTRATA" as const;
    }

    if (
      oraRoma >= CORREZIONI_TIMBRATURE.SOGLIA_ORA_USCITA &&
      statoAttuale === STATI.DENTRO &&
      ultimaOggi
    ) {
      return "USCITA" as const;
    }

    return null;
  }, [statoAttuale, ultimaTimbratura]);

  const displayName = dipendente
    ? `${dipendente.nome} ${dipendente.cognome}`
    : user?.email?.split("@")[0] ?? "";

  const ruoloDisplay = dipendente
    ? dipendente.ruolo.charAt(0).toUpperCase() +
      dipendente.ruolo.slice(1).toLowerCase()
    : mostraBackoffice
      ? "Admin"
      : "Dipendente";

  // ── Init ─────────────────────────────────────────────────────────────────

  useEffect(() => {
    const refreshMostraBackoffice = async (currentUser: User | null) => {
      if (!currentUser?.email) {
        setMostraBackoffice(false);
        return;
      }

      try {
        const utenteAdmin = await isAdmin(currentUser.email);
        setMostraBackoffice(utenteAdmin);
      } catch (error) {
        console.error("Errore controllo admin", {
          email: currentUser.email,
          error,
        });
        setMostraBackoffice(false);
      }
    };

    const refreshWallboxVisibile = async (currentUser: User | null) => {
      if (!currentUser?.id) {
        setWallboxVisibile(false);
        return;
      }

      try {
        setWallboxVisibile(await checkAccessoWallbox(currentUser.id));
      } catch (error) {
        console.error("Errore controllo accesso wallbox", error);
        setWallboxVisibile(false);
      }
    };

    const refreshNoteSpeseVisibile = async (currentUser: User | null) => {
      if (!currentUser?.id) {
        setNoteSpeseVisibile(false);
        return;
      }

      try {
        const moduli = await fetchModuliAbilitati();
        setNoteSpeseVisibile(moduli.has(MODULI_BACKOFFICE.NOTE_SPESE));
      } catch (error) {
        console.error("Errore controllo modulo note spese", error);
        setNoteSpeseVisibile(true);
      }
    };

    const refreshChecklistFotovoltaicoVisibile = async (currentUser: User | null) => {
      if (!currentUser?.id) {
        setChecklistFotovoltaicoVisibile(false);
        return;
      }

      try {
        setChecklistFotovoltaicoVisibile(await checkAccessoFotovoltaico(currentUser.id));
      } catch (error) {
        console.error("Errore controllo accesso fotovoltaico", error);
        setChecklistFotovoltaicoVisibile(false);
      }
    };

    const refreshAdminFuniVisibile = async (currentUser: User | null) => {
      if (!currentUser?.id) {
        setAdminFuniVisibile(false);
        return;
      }

      try {
        const { ristretto, isAdmin } = await checkRestrizioneWallboxA2C(currentUser.id);
        setAdminFuniVisibile(ristretto && isAdmin);
      } catch (error) {
        console.error("Errore controllo admin azienda ristretta wallbox", error);
        setAdminFuniVisibile(false);
      }
    };

    const refreshAssenzaOggi = async (currentUser: User | null) => {
      if (!currentUser?.id) {
        setAssenzaOggi(null);
        return;
      }

      try {
        const oggi = dataRomaOggi();
        const risposta = await fetchRichiesteAssenza({
          dataInizio: oggi,
          dataFine: oggi,
          stato: "APPROVATA",
          soloMie: true,
        });
        setAssenzaOggi(
          risposta.richieste.find((r) => r.giornataIntera) || null
        );
      } catch (error) {
        console.error("Errore controllo assenza oggi", error);
        setAssenzaOggi(null);
      }
    };

    const refreshBloccoGiorno = async (currentUser: User | null) => {
      if (!currentUser?.id) {
        setBloccoGiorno(null);
        return;
      }

      try {
        setBloccoGiorno(await fetchBloccoGiornoPrecedente());
      } catch (error) {
        console.error("Errore controllo blocco giorno precedente", error);
        setBloccoGiorno(null);
      }
    };

    const refreshDipendente = async (currentUser: User | null) => {
      if (!currentUser?.id) {
        setDipendente(null);
        return;
      }

      try {
        const data = await loadDipendenteByUserId(currentUser.id);
        setDipendente(data);
      } catch (error) {
        console.error("Errore caricamento dipendente", error);
        setDipendente(null);
      }
    };

    const disconnettiUtenteNonAttivo = async () => {
      setUser(null);
      setDipendente(null);
      setMostraBackoffice(false);
      setAssenzaOggi(null);
      setBloccoGiorno(null);
      setWallboxVisibile(false);
      setNoteSpeseVisibile(false);
      setAdminFuniVisibile(false);
      await refreshUltimaTimbratura(null);
      setErroreAuth(AUTH_TESTI.ERRORI.DIPENDENTE_NON_ATTIVO);
      await esciAuth();
    };

    const sincronizzaUtenteAutenticato = async (
      currentUser: User | null
    ): Promise<User | null> => {
      if (authSyncInCorsoRef.current) {
        return currentUser;
      }

      const nextUserId = currentUser?.id || null;

      if (authUserIdRef.current === nextUserId) {
        return currentUser;
      }

      authSyncInCorsoRef.current = true;
      authUserIdRef.current = nextUserId;

      try {
        if (!currentUser) {
          setUser(null);
          setDipendente(null);
          setMostraBackoffice(false);
          setAssenzaOggi(null);
          setBloccoGiorno(null);
          setWallboxVisibile(false);
          setNoteSpeseVisibile(false);
          setAdminFuniVisibile(false);
          setCantieri([]);
          setInvitiCollabInAttesa(0);
          setNovitaLavorazioniCantiereId(null);
          setNovitaAvanzamentiCollab(false);
          await refreshUltimaTimbratura(null);
          return null;
        }

        if (!currentUser.email) {
          await disconnettiUtenteNonAttivo();
          return null;
        }

        const dipendenteAttivo = await isDipendenteAttivo(currentUser.email);

        if (!dipendenteAttivo) {
          await disconnettiUtenteNonAttivo();
          return null;
        }

        setUser(currentUser);
        const emailCorrente = (currentUser.email || "").toLowerCase();
        await Promise.all([
          refreshMostraBackoffice(currentUser),
          refreshDipendente(currentUser),
          refreshAssenzaOggi(currentUser),
          refreshBloccoGiorno(currentUser),
          refreshWallboxVisibile(currentUser),
          refreshNoteSpeseVisibile(currentUser),
          refreshChecklistFotovoltaicoVisibile(currentUser),
          refreshAdminFuniVisibile(currentUser),
          refreshUltimaTimbratura(currentUser.id),
          // Ricarica i cantieri a ogni cambio utente: lo stato in memoria
          // della PWA non deve sopravvivere a login/logout/switch account
          loadCantieri().then(setCantieri),
          // Inviti + novità di collaborazione
          loadCollaborazioni()
            .then((collab) => {
              setInvitiCollabInAttesa(
                collab.filter(
                  (c) =>
                    c.stato === "invitata" &&
                    c.email_invito === emailCorrente
                ).length
              );
              // Avviso lato subappaltatore: l'appaltatore ha aggiornato le lavorazioni
              // (porta al cantiere del subappaltatore in pagina Lavorazioni)
              setNovitaLavorazioniCantiereId(
                collab.find((c) => c.novita_per_collaboratore)
                  ?.cantiere_collaboratore_id ?? null
              );
              // Avviso lato appaltatore: il subappaltatore ha aggiornato gli avanzamenti
              setNovitaAvanzamentiCollab(
                collab.some((c) => c.novita_per_committente)
              );
            })
            .catch(() => {
              setInvitiCollabInAttesa(0);
              setNovitaLavorazioniCantiereId(null);
              setNovitaAvanzamentiCollab(false);
            }),
        ]);

        return currentUser;
      } finally {
        authSyncInCorsoRef.current = false;
      }
    };

    const init = async () => {
      try {
        const user = await loadUtenteAuth();
        await sincronizzaUtenteAutenticato(user);

        const cantieriData = await loadCantieri();
        setCantieri(cantieriData);
      } catch (error) {
        console.error(error);
      } finally {
        setInizializzato(true);
      }
    };

    init();

    const subscription = ascoltaSessioneAuth(
      async (event: AuthChangeEvent, session) => {
        const currentUser = session?.user || null;

        if (
          event === "TOKEN_REFRESHED" &&
          currentUser?.id &&
          currentUser.id === authUserIdRef.current
        ) {
          return;
        }

        if (
          event === "INITIAL_SESSION" &&
          currentUser?.id &&
          currentUser.id === authUserIdRef.current
        ) {
          return;
        }

        await sincronizzaUtenteAutenticato(currentUser);
      }
    );

    return () => {
      subscription.unsubscribe();
    };
  }, [refreshUltimaTimbratura]);

  useEffect(() => {
    if (cooldownOtp <= 0) {
      return;
    }

    const timer = window.setTimeout(() => {
      setCooldownOtp((secondi) => Math.max(secondi - 1, 0));
    }, AUTH_OTP.COOLDOWN_INTERVAL_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [cooldownOtp]);

  // ── Auth handlers ─────────────────────────────────────────────────────────

  const handleEmailLoginChange = (event: ChangeEvent<HTMLInputElement>) => {
    setEmailLogin(event.target.value);
    setCodiceOtp("");
    setCodiceInviato(false);
    setCooldownOtp(0);
    setErroreAuth(null);
    setMessaggioAuth(null);
  };

  const handleCodiceOtpChange = (event: ChangeEvent<HTMLInputElement>) => {
    const codiceSoloNumeri = event.target.value
      .replace(/\D/g, "")
      .slice(0, AUTH_OTP.CODICE_LENGTH);

    setCodiceOtp(codiceSoloNumeri);
    setErroreAuth(null);
  };

  const handleInviaCodiceOtp = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const emailNormalizzata = emailLogin.trim().toLowerCase();

    if (!emailNormalizzata) {
      setErroreAuth(AUTH_TESTI.ERRORI.EMAIL_OBBLIGATORIA);
      return;
    }

    try {
      setLoadingInvioCodice(true);
      setErroreAuth(null);
      setMessaggioAuth(null);

      const dipendenteAttivo = await isDipendenteAttivo(emailNormalizzata);

      if (!dipendenteAttivo) {
        setErroreAuth(AUTH_TESTI.ERRORI.DIPENDENTE_NON_ATTIVO);
        return;
      }

      await inviaCodiceOtp(emailNormalizzata);

      setEmailLogin(emailNormalizzata);
      setCodiceOtp("");
      setCodiceInviato(true);
      setCooldownOtp(AUTH_OTP.RESEND_COOLDOWN_SECONDS);
      setMessaggioAuth(AUTH_TESTI.CODICE_INVIATO);
    } catch (error: unknown) {
      if (isErroreRateLimitAuth(error)) {
        setCooldownOtp(AUTH_OTP.RESEND_COOLDOWN_SECONDS);
      }

      setErroreAuth(getMessaggioErroreAuth(error));
    } finally {
      setLoadingInvioCodice(false);
    }
  };

  const handleVerificaCodiceOtp = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const emailNormalizzata = emailLogin.trim().toLowerCase();
    const token = codiceOtp.trim();

    if (!emailNormalizzata) {
      setErroreAuth(AUTH_TESTI.ERRORI.EMAIL_OBBLIGATORIA);
      return;
    }

    if (token.length !== AUTH_OTP.CODICE_LENGTH) {
      setErroreAuth(AUTH_TESTI.ERRORI.CODICE_OBBLIGATORIO);
      return;
    }

    try {
      setLoadingVerificaCodice(true);
      setErroreAuth(null);
      setMessaggioAuth(null);

      await verificaCodiceOtp({
        email: emailNormalizzata,
        token,
      });
    } catch (error: unknown) {
      setErroreAuth(getMessaggioErroreAuth(error));
    } finally {
      setLoadingVerificaCodice(false);
    }
  };

  // ── Timbratura handlers ───────────────────────────────────────────────────

  const puoRegistrareMacchinari = ["ADMIN", "SUPERADMIN", "RESPONSABILE"].includes(
    dipendente?.ruolo ?? ""
  );

  // Dopo una timbratura di uscita (anche una chiusura in ritardo di un
  // turno precedente, sulla data corretta invece di oggi): se il
  // dipendente usa l'auto propria e non ha ancora inserito i km di quel
  // giorno, propone il popup per farlo. Best-effort: un errore qui non
  // deve mai bloccare un'uscita già registrata, quindi viene semplicemente
  // ignorato.
  const verificaEApriPopupKmUscita = async (data: string = dataRomaOggi()) => {
    try {
      const { usaAutoPropria, note } = await fetchNoteChilometri({
        dataInizio: data,
        dataFine: data,
      });
      if (usaAutoPropria && note.length === 0) {
        setKmUscitaInput("");
        setKmUscitaData(data);
        setMostraPopupKmUscita(true);
      }
    } catch {
      // ignorato: vedi commento sopra
    }
  };

  const resetLavorazioniUscita = () => {
    setMostraLavorazioniUscita(false);
    setLavorazioniUscita([]);
    setLavorazioniUscitaSelezionate([]);
    setCategoriaFiltroUscita("");
    setPercentualiLavorazioniUscita({});
    setCantiereIdUscita(null);
    setCantiereIdNuovoCambio(null);
    setTipoDialogLavorazioni(null);
    setErroreLavorazioniUscita(null);
    setStepUscita("LAVORAZIONI");
    setMacchinariUsati([]);
    fotoUscita.forEach((foto) => URL.revokeObjectURL(foto.anteprima));
    setFotoUscita([]);
    setSalvataggioUscita(false);
    setTimbraturaUscitaId(null);
    setNuovaLavorazioneNome("");
    setPropostaInCorso(false);
    setNomeCantiereNuovo("");
    setIndirizzoCantiereNuovo("");
    setCantiereNuovoEntrata(false);
    setCantiereNuovoCambio(false);
    setCreazioneCantiereInCorso(false);
    setCreaBozzaRapporto(false);
    setCorrezioneTurnoOrario(null);
    setCorrezioneUscitaOrario(null);
  };

  // "+ Proponi lavorazione": crea subito la proposta a DB e la
  // seleziona nel wizard (badge "In attesa di verifica")
  const handleProponiLavorazione = async () => {
    const nome = nuovaLavorazioneNome.trim();
    if (!nome || !cantiereIdUscita || propostaInCorso) return;

    try {
      setPropostaInCorso(true);
      const nuova = await proponiLavorazione({
        cantiereId: cantiereIdUscita,
        nome,
      });

      setLavorazioniUscita((correnti) => [...correnti, nuova]);
      setLavorazioniUscitaSelezionate((ids) => [...ids, nuova.id]);
      setPercentualiLavorazioniUscita((percentuali) => ({
        ...percentuali,
        [nuova.id]: "0",
      }));
      setNuovaLavorazioneNome("");
      setErroreLavorazioniUscita(null);
    } catch (error: unknown) {
      console.error(error);
      setErroreLavorazioniUscita(
        error instanceof Error
          ? error.message
          : TIMBRATURE_LAVORAZIONI_TESTI.ERRORI.GENERICO
      );
    } finally {
      setPropostaInCorso(false);
    }
  };

  const toggleLavorazioneUscita = (lavorazione: LavorazioneCantiere) => {
    setLavorazioniUscitaSelezionate((lavorazioneIds) =>
      lavorazioneIds.includes(lavorazione.id)
        ? lavorazioneIds.filter(
            (currentLavorazioneId) => currentLavorazioneId !== lavorazione.id
          )
        : [...lavorazioneIds, lavorazione.id]
    );

    setPercentualiLavorazioniUscita((percentuali) => {
      if (percentuali[lavorazione.id] !== undefined) {
        return percentuali;
      }

      return {
        ...percentuali,
        [lavorazione.id]: String(lavorazione.percentuale_completamento),
      };
    });
    setErroreLavorazioniUscita(null);
  };

  const selezionaLavorazioneUscita = (lavorazioneId: string) => {
    setLavorazioniUscitaSelezionate((lavorazioneIds) =>
      lavorazioneIds.includes(lavorazioneId)
        ? lavorazioneIds
        : [...lavorazioneIds, lavorazioneId]
    );
  };

  const normalizzaPercentualeLavorazioneUscita = (percentuale: string) => {
    if (percentuale.trim() === "") {
      return "";
    }

    const percentualeNumber = Number(percentuale);

    if (!Number.isFinite(percentualeNumber)) {
      return "";
    }

    const percentualeIntera = Math.trunc(percentualeNumber);

    return String(
      Math.min(
        LAVORAZIONI_LIMITI.PERCENTUALE_MAX,
        Math.max(LAVORAZIONI_LIMITI.PERCENTUALE_MIN, percentualeIntera)
      )
    );
  };

  const handlePercentualeLavorazioneUscitaChange = (
    lavorazioneId: string,
    percentuale: string
  ) => {
    selezionaLavorazioneUscita(lavorazioneId);
    setPercentualiLavorazioniUscita((percentuali) => ({
      ...percentuali,
      [lavorazioneId]:
        normalizzaPercentualeLavorazioneUscita(percentuale),
    }));
    setErroreLavorazioniUscita(null);
  };

  const getPercentualeLavorazioneUscitaValue = (
    lavorazione: LavorazioneCantiere
  ) =>
    percentualiLavorazioniUscita[lavorazione.id] ??
    String(lavorazione.percentuale_completamento);

  const getSliderLavorazioneUscitaValue = (
    lavorazione: LavorazioneCantiere
  ) => {
    const percentualeRaw = getPercentualeLavorazioneUscitaValue(lavorazione);
    const percentuale = Number(percentualeRaw);

    if (
      percentualeRaw.trim() !== "" &&
      Number.isInteger(percentuale) &&
      percentuale >= LAVORAZIONI_LIMITI.PERCENTUALE_MIN &&
      percentuale <= LAVORAZIONI_LIMITI.PERCENTUALE_MAX
    ) {
      return percentualeRaw;
    }

    return String(LAVORAZIONI_LIMITI.PERCENTUALE_MIN);
  };

  const getLavorazioniUscitaPayload =
    (): TimbraturaLavorazioneInput[] | null => {
      const payload = lavorazioniUscitaSelezionate.map((lavorazioneId) => {
        const percentualeRaw =
          percentualiLavorazioniUscita[lavorazioneId] ?? "";
        const percentuale = Number(percentualeRaw);

        if (
          percentualeRaw.trim() === "" ||
          !Number.isInteger(percentuale) ||
          percentuale < LAVORAZIONI_LIMITI.PERCENTUALE_MIN ||
          percentuale > LAVORAZIONI_LIMITI.PERCENTUALE_MAX
        ) {
          return null;
        }

        return {
          lavorazioneId,
          percentualeAvanzamento: percentuale,
        };
      });

      if (payload.some((lavorazione) => lavorazione === null)) {
        return null;
      }

      return payload as TimbraturaLavorazioneInput[];
    };

  const mostraDialogLavorazioni = ({
    tipo,
    cantiereIdLavorazioni,
    cantiereIdNuovo = null,
    lavorazioni,
  }: {
    tipo: TipoDialogLavorazioni;
    cantiereIdLavorazioni: string;
    cantiereIdNuovo?: string | null;
    lavorazioni: LavorazioneCantiere[];
  }) => {
    setTipoDialogLavorazioni(tipo);
    setCantiereIdUscita(cantiereIdLavorazioni);
    setCantiereIdNuovoCambio(cantiereIdNuovo);
    setLavorazioniUscita(lavorazioni);
    setLavorazioniUscitaSelezionate([]);
    setPercentualiLavorazioniUscita(
      Object.fromEntries(
        lavorazioni.map((lavorazione) => [
          lavorazione.id,
          String(lavorazione.percentuale_completamento),
        ])
      )
    );
    setErroreLavorazioniUscita(null);
    setStepUscita("LAVORAZIONI");
    setMacchinariUsati([]);
    setFotoUscita([]);
    setTimbraturaUscitaId(null);
    setMostraLavorazioniUscita(true);

    // Macchinari disponibili per lo step dedicato (solo ruoli abilitati)
    if (
      (tipo === TIMBRATURE.USCITA ||
        tipo === "CHIUDI_TURNO_PRECEDENTE" ||
        tipo === "CORREZIONE_USCITA_OGGI") &&
      puoRegistrareMacchinari
    ) {
      loadMacchinariPubblici()
        .then((macchinari) =>
          setMacchinariDisponibili(macchinari.filter((m) => m.attivo))
        )
        .catch(() => setMacchinariDisponibili([]));
    }
  };

  const registraTimbraturaPage = async ({
    tipo,
    cantiereIdTimbratura = cantiereId || null,
    attivitaTipoTimbratura = attivitaTipo || null,
    lavorazioni = [],
  }: {
    tipo: TipoTimbratura;
    cantiereIdTimbratura?: string | null;
    attivitaTipoTimbratura?: TipoAttivita | null;
    lavorazioni?: TimbraturaLavorazioneInput[];
  }) => {
    try {
      await handleTimbratura({
        cantiereId: cantiereIdTimbratura,
        attivitaTipo: attivitaTipoTimbratura,
        tipo,
        lavorazioni,
      });

      if (tipo === TIMBRATURE.CAMBIO_CANTIERE) {
        setCantiereId(cantiereIdTimbratura || "");
        setAttivitaTipo("");
      }

      if (tipo === TIMBRATURE.ENTRATA || tipo === TIMBRATURE.USCITA) {
        void notificaAdminSeAbilitato(tipo);
      }

      if (tipo === TIMBRATURE.USCITA) {
        void verificaEApriPopupKmUscita();
      }

      resetLavorazioniUscita();

      toast.success(
        `${TIMBRATURE_TESTI.MESSAGGI.REGISTRATA_PREFIX} ${tipo} ${TIMBRATURE_TESTI.MESSAGGI.REGISTRATA_SUFFIX}`
      );
    } catch (error: unknown) {
      console.error("Errore registrazione timbratura", {
        tipo,
        dettaglio: JSON.stringify(error),
        error,
      });

      const messaggioErrore = getMessaggioErrore(
        error,
        TIMBRATURE_TESTI.ERRORI.GENERICO
      );

      // Rileva blocchi di sequenza e mostra come popup
      const stringaErrore = String(error);
      const esBloccoSequenza =
        stringaErrore.includes("Hai già timbrato entrata") ||
        stringaErrore.includes("Nessuna entrata registrata") ||
        stringaErrore.includes("Hai già timbrato pausa") ||
        stringaErrore.includes("Non sei in pausa") ||
        stringaErrore.includes("Sequenza non valida");

      if (esBloccoSequenza) {
        setBloccoSequenza(messaggioErrore);
        return;
      }

      if (
        tipo === TIMBRATURE.USCITA ||
        tipo === TIMBRATURE.CAMBIO_CANTIERE
      ) {
        setErroreLavorazioniUscita(messaggioErrore);
      }

      toast.error(messaggioErrore);
    }
  };

  // Chiusura di un turno aperto da giorni fa (tasto di correzione in
  // home): stessi passaggi obbligatori di un'uscita normale (lavorazioni,
  // macchinari, foto, km) quando il turno era su un cantiere. Se era su
  // una semplice attività (niente lavorazioni possibili) chiude subito,
  // ma propone comunque il popup km sulla data corretta.
  // Fine pausa dimenticata: orario dichiarato con la dichiarazione di
  // sicurezza (gli errori li mostra SceltaFinePausa).
  const handleFinePausaDichiarata = async (ora: string) => {
    await dichiaraFinePausaClient(ora);
    toast.success(CORREZIONI_TIMBRATURE_TESTI.FINE_PAUSA.REGISTRATA);
    setSceltaFinePausaAperta(false);
    await refreshUltimaTimbratura(user?.id || null);
  };

  const handleChiudiTurnoPrecedente = async (chiusura: ChiusuraTurnoInput) => {
    const { data } = chiusura;
    const cantiereTurno = ultimaTimbratura?.cantiere_id || null;

    if (!cantiereTurno) {
      try {
        setChiusuraTurnoInCorso(true);
        await chiudiTurnoPrecedenteClient(chiusura);
        toast.success(BLOCCO_GIORNO_PRECEDENTE_TESTI.TURNO_APERTO.CHIUSO);
        setBloccoGiorno(null);
        void refreshUltimaTimbratura(user?.id || null);
        void verificaEApriPopupKmUscita(data);
      } catch (error: unknown) {
        toast.error(
          getMessaggioErrore(error, BLOCCO_GIORNO_PRECEDENTE_TESTI.ERRORI.GENERICO)
        );
      } finally {
        setChiusuraTurnoInCorso(false);
      }
      return;
    }

    try {
      setChiusuraTurnoInCorso(true);
      const lavorazioni = await loadLavorazioniAttiveCantiere(cantiereTurno);
      setCorrezioneTurnoOrario(chiusura);
      mostraDialogLavorazioni({
        tipo: "CHIUDI_TURNO_PRECEDENTE",
        cantiereIdLavorazioni: cantiereTurno,
        lavorazioni,
      });
    } catch (error: unknown) {
      console.error(error);
      toast.error(TIMBRATURE_LAVORAZIONI_TESTI.ERRORI.CARICAMENTO);
    } finally {
      setChiusuraTurnoInCorso(false);
    }
  };

  // Correzione dell'uscita di oggi (banner "non risulta ancora un'uscita
  // oggi"): stessi passaggi obbligatori di un'uscita normale quando si è
  // dentro su un cantiere. Su una semplice attività chiude subito, ma
  // propone comunque il popup km.
  const handleCorreggiUscitaOggi = async (orario: string) => {
    const cantiereTurno = ultimaTimbratura?.cantiere_id || null;

    if (!cantiereTurno) {
      try {
        setCorrezioneUscitaInCorso(true);
        await correggiTimbratura({ tipo: "USCITA", orario });
        toast.success(CORREZIONI_TIMBRATURE_TESTI.MESSAGGI.REGISTRATA);
        void refreshUltimaTimbratura(user?.id || null);
        void verificaEApriPopupKmUscita();
      } catch (error: unknown) {
        toast.error(
          getMessaggioErrore(error, CORREZIONI_TIMBRATURE_TESTI.ERRORI.GENERICO)
        );
      } finally {
        setCorrezioneUscitaInCorso(false);
      }
      return;
    }

    try {
      setCorrezioneUscitaInCorso(true);
      const lavorazioni = await loadLavorazioniAttiveCantiere(cantiereTurno);
      setCorrezioneUscitaOrario(orario);
      mostraDialogLavorazioni({
        tipo: "CORREZIONE_USCITA_OGGI",
        cantiereIdLavorazioni: cantiereTurno,
        lavorazioni,
      });
    } catch (error: unknown) {
      console.error(error);
      toast.error(TIMBRATURE_LAVORAZIONI_TESTI.ERRORI.CARICAMENTO);
    } finally {
      setCorrezioneUscitaInCorso(false);
    }
  };

  const handleTimbraturaPage = async (tipo: TipoTimbratura) => {
    if (tipo === TIMBRATURE.ENTRATA) {
      if (!cantiereId && !attivitaTipo) {
        toast.error(TIMBRATURE_TESTI.ERRORI.DESTINAZIONE_OBBLIGATORIA);
        return;
      }

      if (cantiereId && attivitaTipo) {
        toast.error(TIMBRATURE_TESTI.ERRORI.DESTINAZIONE_ESCLUSIVA);
        return;
      }

      // "Nuovo cantiere": si compila e crea SUBITO all'ingresso, poi si
      // timbra entrata su quel cantiere (niente attesa fino all'uscita).
      if (attivitaTipo === ATTIVITA.CANTIERE_NUOVO) {
        setCantiereNuovoEntrata(true);
        setNomeCantiereNuovo("");
        setIndirizzoCantiereNuovo("");
        setErroreLavorazioniUscita(null);
        setTipoDialogLavorazioni(null);
        setStepUscita("CANTIERE");
        setMostraLavorazioniUscita(true);
        return;
      }
    }

    if (tipo === TIMBRATURE.USCITA) {
      const destinazioneCantiereId = ultimaTimbratura?.cantiere_id || null;

      // Entrata su attività "Cantiere nuovo": il wizard parte dalla
      // creazione del cantiere
      if (
        !destinazioneCantiereId &&
        ultimaTimbratura?.attivita_tipo === ATTIVITA.CANTIERE_NUOVO
      ) {
        setTipoDialogLavorazioni(tipo);
        setCantiereIdUscita(null);
        setCantiereIdNuovoCambio(null);
        setLavorazioniUscita([]);
        setLavorazioniUscitaSelezionate([]);
        setPercentualiLavorazioniUscita({});
        setErroreLavorazioniUscita(null);
        setStepUscita("CANTIERE");
        setMacchinariUsati([]);
        setFotoUscita([]);
        setTimbraturaUscitaId(null);
        setMostraLavorazioniUscita(true);

        if (puoRegistrareMacchinari) {
          loadMacchinariPubblici()
            .then((macchinari) =>
              setMacchinariDisponibili(macchinari.filter((m) => m.attivo))
            )
            .catch(() => setMacchinariDisponibili([]));
        }
        return;
      }

      if (destinazioneCantiereId) {
        try {
          const lavorazioni = await loadLavorazioniAttiveCantiere(
            destinazioneCantiereId
          );

          // Il wizard si apre anche senza lavorazioni: da lì si possono
          // proporre lavorazioni nuove, registrare macchinari e foto
          mostraDialogLavorazioni({
            tipo,
            cantiereIdLavorazioni: destinazioneCantiereId,
            lavorazioni,
          });
          return;
        } catch (error: unknown) {
          console.error(error);
          toast.error(TIMBRATURE_LAVORAZIONI_TESTI.ERRORI.CARICAMENTO);
          return;
        }
      }

      await registraTimbraturaPage({
        tipo,
        cantiereIdTimbratura: null,
        attivitaTipoTimbratura:
          ultimaTimbratura?.attivita_tipo || null,
      });

      return;
    }

    if (tipo === TIMBRATURE.CAMBIO_CANTIERE) {
      const cantiereIdPrecedente = ultimaTimbratura?.cantiere_id || null;

      if (!cantiereIdPrecedente || ultimaTimbratura?.attivita_tipo) {
        toast.error(
          TIMBRATURE_TESTI.ERRORI
            .CAMBIO_CANTIERE_ATTIVITA_NON_CONSENTITA
        );
        return;
      }

      // "Nuovo cantiere" come destinazione del cambio: si crea prima il
      // cantiere (come all'ingresso), poi si prosegue il cambio come per
      // uno già esistente (vedi handleCreaCantiereNuovo).
      if (attivitaTipo === ATTIVITA.CANTIERE_NUOVO) {
        setCantiereNuovoCambio(true);
        setNomeCantiereNuovo("");
        setIndirizzoCantiereNuovo("");
        setErroreLavorazioniUscita(null);
        setTipoDialogLavorazioni(null);
        setStepUscita("CANTIERE");
        setMostraLavorazioniUscita(true);
        return;
      }

      const nuovoCantiereId = cantiereId || null;

      if (!nuovoCantiereId) {
        toast.error(TIMBRATURE_TESTI.ERRORI.CAMBIO_CANTIERE_OBBLIGATORIO);
        return;
      }

      if (nuovoCantiereId === cantiereIdPrecedente) {
        toast.error(TIMBRATURE_TESTI.ERRORI.CAMBIO_CANTIERE_STESSO);
        return;
      }

      try {
        const lavorazioni = await loadLavorazioniAttiveCantiere(
          cantiereIdPrecedente
        );

        // Il dialogo si apre sempre, anche senza lavorazioni attive
        // registrate: chiede comunque cosa è stato fatto nel cantiere
        // che si lascia, come il wizard di uscita.
        mostraDialogLavorazioni({
          tipo,
          cantiereIdLavorazioni: cantiereIdPrecedente,
          cantiereIdNuovo: nuovoCantiereId,
          lavorazioni,
        });
        return;
      } catch (error: unknown) {
        console.error(error);
        toast.error(TIMBRATURE_LAVORAZIONI_TESTI.ERRORI.CARICAMENTO);
        return;
      }
    }

    await registraTimbraturaPage({ tipo });
  };

  const handleConfermaLavorazioniUscita = async () => {
    if (!cantiereIdUscita || !tipoDialogLavorazioni) {
      setErroreLavorazioniUscita(TIMBRATURE_LAVORAZIONI_TESTI.ERRORI.GENERICO);
      return;
    }

    const lavorazioniPayload = getLavorazioniUscitaPayload();

    if (!lavorazioniPayload) {
      setErroreLavorazioniUscita(
        TIMBRATURE_LAVORAZIONI_TESTI.ERRORI.PERCENTUALE_NON_VALIDA
      );
      return;
    }

    const isCambioCantiere =
      tipoDialogLavorazioni === TIMBRATURE.CAMBIO_CANTIERE;

    // Cambio cantiere: flusso diretto come prima (niente foto/macchinari)
    if (isCambioCantiere) {
      if (!cantiereIdNuovoCambio) {
        setErroreLavorazioniUscita(TIMBRATURE_LAVORAZIONI_TESTI.ERRORI.GENERICO);
        return;
      }

      await registraTimbraturaPage({
        tipo: tipoDialogLavorazioni,
        cantiereIdTimbratura: cantiereIdNuovoCambio,
        attivitaTipoTimbratura: null,
        lavorazioni: lavorazioniPayload,
      });
      return;
    }

    // Uscita: prosegui col wizard
    setErroreLavorazioniUscita(null);
    setStepUscita(
      puoRegistrareMacchinari && macchinariDisponibili.length > 0
        ? "MACCHINARI"
        : "FOTO"
    );
  };

  // ── Step cantiere nuovo ──

  const handleCreaCantiereNuovo = async () => {
    const nome = nomeCantiereNuovo.trim();
    if (!nome) {
      setErroreLavorazioniUscita(
        TIMBRATURE_LAVORAZIONI_TESTI.ERRORI.NOME_CANTIERE_OBBLIGATORIO
      );
      return;
    }

    try {
      setCreazioneCantiereInCorso(true);
      setErroreLavorazioniUscita(null);

      const nuovoCantiere = await creaCantiere({
        nome,
        indirizzo: indirizzoCantiereNuovo.trim(),
        lavorazioni: "",
        attivo: true,
        cliente_id: null,
      });

      // Creazione all'INGRESSO: timbra entrata direttamente sul nuovo cantiere
      if (cantiereNuovoEntrata) {
        setCantieri((correnti) =>
          [
            ...correnti,
            { id: nuovoCantiere.id, nome: nuovoCantiere.nome },
          ].sort((a, b) => a.nome.localeCompare(b.nome))
        );
        setCantiereNuovoEntrata(false);
        setAttivitaTipo("");
        await registraTimbraturaPage({
          tipo: TIMBRATURE.ENTRATA,
          cantiereIdTimbratura: nuovoCantiere.id,
          attivitaTipoTimbratura: null,
        });
        return;
      }

      // Creazione durante un CAMBIO_CANTIERE (in pausa): prosegue come per
      // un cambio verso un cantiere già esistente (vedi handleTimbraturaPage)
      if (cantiereNuovoCambio) {
        const cantiereIdPrecedente = ultimaTimbratura?.cantiere_id || null;

        setCantieri((correnti) =>
          [
            ...correnti,
            { id: nuovoCantiere.id, nome: nuovoCantiere.nome },
          ].sort((a, b) => a.nome.localeCompare(b.nome))
        );
        setCantiereNuovoCambio(false);
        setAttivitaTipo("");

        if (!cantiereIdPrecedente) {
          setErroreLavorazioniUscita(TIMBRATURE_TESTI.ERRORI.GENERICO);
          return;
        }

        try {
          const lavorazioni = await loadLavorazioniAttiveCantiere(
            cantiereIdPrecedente
          );

          if (lavorazioni.length > 0) {
            mostraDialogLavorazioni({
              tipo: TIMBRATURE.CAMBIO_CANTIERE,
              cantiereIdLavorazioni: cantiereIdPrecedente,
              cantiereIdNuovo: nuovoCantiere.id,
              lavorazioni,
            });
            return;
          }
        } catch (error: unknown) {
          console.error(error);
          setErroreLavorazioniUscita(
            TIMBRATURE_LAVORAZIONI_TESTI.ERRORI.CARICAMENTO
          );
          return;
        }

        await registraTimbraturaPage({
          tipo: TIMBRATURE.CAMBIO_CANTIERE,
          cantiereIdTimbratura: nuovoCantiere.id,
          attivitaTipoTimbratura: null,
        });
        return;
      }

      // Le ore della giornata finiscono sul cantiere appena creato
      if (ultimaTimbratura?.id) {
        await assegnaCantiereTimbratura({
          timbraturaId: ultimaTimbratura.id,
          cantiereId: nuovoCantiere.id,
        });
        await refreshUltimaTimbratura(user?.id || null);
      }

      setCantieri((correnti) =>
        [...correnti, { id: nuovoCantiere.id, nome: nuovoCantiere.nome }].sort(
          (a, b) => a.nome.localeCompare(b.nome)
        )
      );
      setCantiereIdUscita(nuovoCantiere.id);
      setStepUscita("LAVORAZIONI");
    } catch (error: unknown) {
      console.error(error);
      setErroreLavorazioniUscita(
        error instanceof Error
          ? error.message
          : TIMBRATURE_TESTI.ERRORI.GENERICO
      );
    } finally {
      setCreazioneCantiereInCorso(false);
    }
  };

  // ── Step macchinari ──

  const aggiungiMacchinarioUsato = () => {
    setMacchinariUsati((correnti) => [
      ...correnti,
      { localId: `${Date.now()}-${correnti.length}`, macchinarioId: "", ore: "" },
    ]);
  };

  const aggiornaMacchinarioUsato = (
    localId: string,
    patch: Partial<Pick<MacchinarioUsato, "macchinarioId" | "ore">>
  ) => {
    setMacchinariUsati((correnti) =>
      correnti.map((m) => (m.localId === localId ? { ...m, ...patch } : m))
    );
    setErroreLavorazioniUscita(null);
  };

  const rimuoviMacchinarioUsato = (localId: string) => {
    setMacchinariUsati((correnti) =>
      correnti.filter((m) => m.localId !== localId)
    );
  };

  const handleConfermaMacchinariUscita = () => {
    const righeValide = macchinariUsati.filter(
      (m) => m.macchinarioId || m.ore.trim()
    );

    for (const riga of righeValide) {
      const ore = Number(riga.ore.replace(",", "."));
      if (!riga.macchinarioId || !Number.isFinite(ore) || ore <= 0) {
        setErroreLavorazioniUscita(
          TIMBRATURE_LAVORAZIONI_TESTI.ERRORI.ORE_MACCHINARIO_NON_VALIDE
        );
        return;
      }
    }

    setMacchinariUsati(righeValide);
    setErroreLavorazioniUscita(null);
    setStepUscita("FOTO");
  };

  // ── Step foto ──

  const aggiungiFotoUscita = (files: FileList | null) => {
    if (!files || files.length === 0) return;

    const lavorazioneDefault =
      lavorazioniUscitaSelezionate[0] || lavorazioniUscita[0]?.id || "";

    const nuove: FotoUscita[] = Array.from(files).map((file, indice) => ({
      localId: `${Date.now()}-${indice}`,
      file,
      anteprima: URL.createObjectURL(file),
      lavorazioneId: lavorazioneDefault,
      nota: "",
      stato: "in_attesa",
    }));

    setFotoUscita((correnti) => [...correnti, ...nuove]);
    setErroreLavorazioniUscita(null);
  };

  const aggiornaFotoUscita = (
    localId: string,
    patch: Partial<Pick<FotoUscita, "lavorazioneId" | "nota">>
  ) => {
    setFotoUscita((correnti) =>
      correnti.map((f) => (f.localId === localId ? { ...f, ...patch } : f))
    );
  };

  const rimuoviFotoUscita = (localId: string) => {
    setFotoUscita((correnti) => {
      const foto = correnti.find((f) => f.localId === localId);
      if (foto) URL.revokeObjectURL(foto.anteprima);
      return correnti.filter((f) => f.localId !== localId);
    });
  };

  // ── Conferma finale: timbratura → macchinari → upload foto ──

  const caricaFotoUscita = async (
    timbraturaId: string | null
  ): Promise<boolean> => {
    let tutteOk = true;

    for (const foto of fotoUscita) {
      if (foto.stato === "ok" || !foto.lavorazioneId || !cantiereIdUscita) {
        continue;
      }

      setFotoUscita((correnti) =>
        correnti.map((f) =>
          f.localId === foto.localId ? { ...f, stato: "caricamento" } : f
        )
      );

      try {
        const blob = await comprimiFoto(foto.file);
        await uploadFotoLavorazione({
          blob,
          cantiereId: cantiereIdUscita,
          lavorazioneId: foto.lavorazioneId,
          timbraturaId,
          nota: foto.nota,
        });
        setFotoUscita((correnti) =>
          correnti.map((f) =>
            f.localId === foto.localId ? { ...f, stato: "ok" } : f
          )
        );
      } catch (error: unknown) {
        console.error(error);
        tutteOk = false;
        setFotoUscita((correnti) =>
          correnti.map((f) =>
            f.localId === foto.localId ? { ...f, stato: "errore" } : f
          )
        );
      }
    }

    return tutteOk;
  };

  const handleConfermaUscitaFinale = async () => {
    if (!cantiereIdUscita || !tipoDialogLavorazioni) {
      setErroreLavorazioniUscita(TIMBRATURE_LAVORAZIONI_TESTI.ERRORI.GENERICO);
      return;
    }

    // Letti prima del reset finale, che azzera tipoDialogLavorazioni,
    // correzioneTurnoOrario e correzioneUscitaOrario.
    const eraUscita = tipoDialogLavorazioni === TIMBRATURE.USCITA;
    const eraChiusuraTurno = tipoDialogLavorazioni === "CHIUDI_TURNO_PRECEDENTE";
    const eraCorrezioneUscitaOggi = tipoDialogLavorazioni === "CORREZIONE_USCITA_OGGI";
    const orarioCorrezione = correzioneTurnoOrario;
    const orarioCorrezioneUscita = correzioneUscitaOrario;

    if (eraChiusuraTurno && !orarioCorrezione) {
      setErroreLavorazioniUscita(TIMBRATURE_LAVORAZIONI_TESTI.ERRORI.GENERICO);
      return;
    }
    if (eraCorrezioneUscitaOggi && !orarioCorrezioneUscita) {
      setErroreLavorazioniUscita(TIMBRATURE_LAVORAZIONI_TESTI.ERRORI.GENERICO);
      return;
    }

    const lavorazioniPayload = getLavorazioniUscitaPayload();
    if (!lavorazioniPayload) {
      setErroreLavorazioniUscita(
        TIMBRATURE_LAVORAZIONI_TESTI.ERRORI.PERCENTUALE_NON_VALIDA
      );
      return;
    }

    try {
      setSalvataggioUscita(true);
      setErroreLavorazioniUscita(null);

      // 1. Timbratura (una sola volta: nei retry foto si riusa l'id)
      let timbraturaId = timbraturaUscitaId;
      if (!timbraturaId) {
        if (eraChiusuraTurno && orarioCorrezione) {
          const chiusura = await chiudiTurnoPrecedenteClient({
            ...orarioCorrezione,
            lavorazioni: lavorazioniPayload,
          });
          timbraturaId = chiusura.id;
        } else if (eraCorrezioneUscitaOggi && orarioCorrezioneUscita) {
          const correzione = await correggiTimbratura({
            tipo: "USCITA",
            orario: orarioCorrezioneUscita,
            lavorazioni: lavorazioniPayload,
          });
          timbraturaId = correzione.id;
        } else {
          // Mai "CHIUDI_TURNO_PRECEDENTE"/"CORREZIONE_USCITA_OGGI" qui:
          // gestiti nei rami sopra.
          const timbratura = await handleTimbratura({
            cantiereId: cantiereIdUscita,
            attivitaTipo: null,
            tipo: tipoDialogLavorazioni as
              | typeof TIMBRATURE.USCITA
              | typeof TIMBRATURE.CAMBIO_CANTIERE,
            lavorazioni: lavorazioniPayload,
          });
          timbraturaId = timbratura.id;
        }
        setTimbraturaUscitaId(timbraturaId);

        // 2. Macchinari usati (best effort, una sola volta). Data
        // dell'utilizzo: quella del turno corretto se è una chiusura in
        // ritardo, altrimenti oggi (vale anche per la correzione uscita
        // di oggi, che è già sul giorno corrente).
        const dataUtilizzoMacchinari =
          eraChiusuraTurno && orarioCorrezione
            ? orarioCorrezione.data
            : new Date().toISOString().slice(0, 10);

        for (const usato of macchinariUsati) {
          const macchinario = macchinariDisponibili.find(
            (m) => m.id === usato.macchinarioId
          );
          if (!macchinario) continue;

          await creaCostoMacchinarioCommessa({
            costo: {
              cantiere_id: cantiereIdUscita,
              rapporto_intervento_id: null,
              macchinario_id: macchinario.id,
              tipo_macchinario:
                macchinario.tipo_nome || macchinario.tipo,
              descrizione: macchinario.descrizione || "",
              data_utilizzo: dataUtilizzoMacchinari,
              ore_utilizzo: Number(usato.ore.replace(",", ".")),
              tariffa_oraria: null,
              costo_totale: null,
              note: "",
            },
            includeCosti: false,
          });
        }
      }

      // 2b. Bozza rapporto di lavoro (facoltativa, una sola volta)
      if (creaBozzaRapporto && timbraturaId === timbraturaUscitaId) {
        // già creata in un tentativo precedente: salta
      } else if (creaBozzaRapporto) {
        const cantiereDelGiorno = cantieri.find((c) => c.id === cantiereIdUscita);
        const nomeOperatore = dipendente
          ? `${dipendente.nome} ${dipendente.cognome}`.trim()
          : user?.email || "";

        await creaRapportoIntervento({
          cantiere_id: cantiereIdUscita,
          data_intervento: new Date().toISOString().slice(0, 10),
          ora_arrivo: null,
          ora_partenza: null,
          cliente_committente: cantiereDelGiorno?.nome || "",
          cliente_id: null,
          responsabile_nome: nomeOperatore,
          viaggio_minuti: 0,
          diritto_uscita: false,
          note: "",
          firma_responsabile_data_url: null,
          firma_responsabile_nome: null,
          firma_cliente_data_url: null,
          firma_cliente_nome: null,
          lavorazioni: lavorazioniUscitaSelezionate.map((lavorazioneId, indice) => {
            const lavorazione = lavorazioniUscita.find((l) => l.id === lavorazioneId);
            return {
              lavorazione_id: lavorazioneId,
              descrizione_snapshot: lavorazione?.nome || "",
              ore_uomo_minuti: 0,
              ordine: indice + 1,
            };
          }),
          operatori: [
            {
              dipendente_id: null,
              nome_snapshot: nomeOperatore,
              email_snapshot: user?.email || null,
              ore_minuti: 0,
              ordine: 1,
            },
          ],
          foto: [],
          materiali: [],
          extra: [],
        });
      }

      // 3. Upload foto (con stato per foto; i retry ripartono da qui)
      const fotoOk = await caricaFotoUscita(timbraturaId);

      if (!fotoOk) {
        setErroreLavorazioniUscita(
          TIMBRATURE_LAVORAZIONI_TESTI.ERRORI.FOTO_NON_CARICATE
        );
        return;
      }

      resetLavorazioniUscita();

      if (eraChiusuraTurno) {
        toast.success(BLOCCO_GIORNO_PRECEDENTE_TESTI.TURNO_APERTO.CHIUSO);
        setBloccoGiorno(null);
        void refreshUltimaTimbratura(user?.id || null);
        if (orarioCorrezione) {
          void verificaEApriPopupKmUscita(orarioCorrezione.data);
        }
      } else if (eraCorrezioneUscitaOggi) {
        toast.success(CORREZIONI_TIMBRATURE_TESTI.MESSAGGI.REGISTRATA);
        void refreshUltimaTimbratura(user?.id || null);
        void verificaEApriPopupKmUscita();
      } else {
        toast.success(
          `${TIMBRATURE_TESTI.MESSAGGI.REGISTRATA_PREFIX} ${tipoDialogLavorazioni} ${TIMBRATURE_TESTI.MESSAGGI.REGISTRATA_SUFFIX}`
        );

        if (eraUscita) {
          void verificaEApriPopupKmUscita();
        }
      }
    } catch (error: unknown) {
      console.error("Errore conferma uscita", {
        dettaglio: JSON.stringify(error),
        error,
      });
      setErroreLavorazioniUscita(
        getMessaggioErrore(error, TIMBRATURE_TESTI.ERRORI.GENERICO)
      );
    } finally {
      setSalvataggioUscita(false);
    }
  };

  const handleSalvaKmUscita = async () => {
    const kmNumero = Number(kmUscitaInput.replace(",", "."));
    if (!Number.isFinite(kmNumero) || kmNumero < 0) {
      toast.error(NOTE_SPESE_TESTI.ERRORI.KM_NON_VALIDI);
      return;
    }

    try {
      setSalvataggioKmUscitaInCorso(true);
      await salvaNotaChilometriClient({ data: kmUscitaData, km: kmNumero });
      toast.success(NOTE_SPESE_TESTI.SEZIONE_KM.SALVATI);
      setMostraPopupKmUscita(false);
    } catch (error: unknown) {
      toast.error(getMessaggioErrore(error, NOTE_SPESE_TESTI.ERRORI.SALVATAGGIO));
    } finally {
      setSalvataggioKmUscitaInCorso(false);
    }
  };

  const handleCantiereChange = (nextCantiereId: string) => {
    if (nextCantiereId === cantiereId) {
      return;
    }

    setCantiereId(nextCantiereId);

    if (nextCantiereId) {
      setAttivitaTipo("");
    }
  };

  const handleAttivitaChange = (nextAttivitaTipo: TipoAttivita | "") => {
    if (nextAttivitaTipo === attivitaTipo) {
      return;
    }

    setAttivitaTipo(nextAttivitaTipo);

    if (nextAttivitaTipo) {
      setCantiereId("");
    }
  };

  // ── Computed ──────────────────────────────────────────────────────────────

  const testoInvioCodice = loadingInvioCodice
    ? AUTH_TESTI.INVIO_CODICE
    : cooldownOtp > 0
      ? formattaCooldownAuth(cooldownOtp)
      : codiceInviato
        ? AUTH_TESTI.REINVIA_CODICE
        : AUTH_TESTI.INVIA_CODICE;

  const dialogCambioCantiere =
    tipoDialogLavorazioni === TIMBRATURE.CAMBIO_CANTIERE;

  // ── Loading ───────────────────────────────────────────────────────────────

  if (!inizializzato) {
    return (
      <main className="min-h-dvh bg-bg-base flex items-center justify-center px-4">
        <div className="flex items-center gap-3 px-4 py-3 bg-bg-subtle rounded-md text-xs font-medium uppercase tracking-wider text-text-muted">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
          {TIMBRATURE_TESTI.UI.CARICAMENTO}
        </div>
      </main>
    );
  }

  // ── Login ─────────────────────────────────────────────────────────────────

  if (!user) {
    return (
      <main className="min-h-dvh bg-bg-base flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-[440px]">
          <div className="flex flex-col items-center text-center mb-8">
            <Image
              src="/a2c-logo-arancio.png"
              alt={TIMBRATURE_TESTI.UI.LOGO_ALT}
              width={160}
              height={48}
              style={{ height: "48px", width: "auto" }}
              priority
            />
            <h1 className="mt-6 font-heading text-2xl font-medium text-text-primary">
              {TIMBRATURE_TESTI.UI.APP_TITOLO}
            </h1>
            <p className="mt-1.5 text-sm text-text-muted">
              {TIMBRATURE_TESTI.UI.APP_SOTTOTITOLO}
            </p>
          </div>

          <Card className="p-6">
            <form onSubmit={handleInviaCodiceOtp} noValidate className="space-y-4">
              <Input
                label={AUTH_TESTI.EMAIL_LABEL}
                type="email"
                value={emailLogin}
                onChange={handleEmailLoginChange}
                placeholder={AUTH_TESTI.EMAIL_PLACEHOLDER}
                autoComplete="email"
                disabled={loadingAuth}
              />
              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={loadingAuth || cooldownOtp > 0}
                loading={loadingInvioCodice}
                icon={!loadingInvioCodice ? <ArrowRight className="h-4 w-4" /> : undefined}
              >
                {testoInvioCodice}
              </Button>
            </form>

            {codiceInviato && (
              <form
                onSubmit={handleVerificaCodiceOtp}
                noValidate
                className="mt-4 space-y-4"
              >
                <Input
                  label={AUTH_TESTI.CODICE_LABEL}
                  type="text"
                  inputMode="numeric"
                  pattern={AUTH_OTP.CODICE_PATTERN}
                  maxLength={AUTH_OTP.CODICE_LENGTH}
                  value={codiceOtp}
                  onChange={handleCodiceOtpChange}
                  placeholder={AUTH_TESTI.CODICE_PLACEHOLDER}
                  autoComplete="one-time-code"
                  disabled={loadingAuth}
                  className="text-center text-2xl tracking-[0.35em] font-medium"
                />
                <Button
                  type="submit"
                  size="lg"
                  className="w-full"
                  disabled={
                    loadingAuth || codiceOtp.length !== AUTH_OTP.CODICE_LENGTH
                  }
                  loading={loadingVerificaCodice}
                >
                  {AUTH_TESTI.VERIFICA_CODICE}
                </Button>
              </form>
            )}

            <div aria-live="polite" className="mt-4 space-y-2 min-h-6">
              {messaggioAuth && (
                <p className="bg-success-50 text-success-500 rounded-md p-3 text-sm">
                  {messaggioAuth}
                </p>
              )}
              {erroreAuth && (
                <p className="bg-error-50 text-error-500 rounded-md p-3 text-sm">
                  {erroreAuth}
                </p>
              )}
            </div>
          </Card>
        </div>
      </main>
    );
  }

  // ── App ───────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-dvh bg-bg-base">
      <AppHeader />

      <main className="mx-auto max-w-[640px] px-5 py-5 md:px-6 flex flex-col gap-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">

        <PushOptIn />

        {/* Alert collaborazioni in attesa */}
        {invitiCollabInAttesa > 0 && (
          <Link href={APP_ROUTES.BACKOFFICE_COLLABORAZIONI}>
            <Card className="border-warning-500/50 bg-warning-50 p-4 transition-colors hover:bg-warning-100">
              <p className="text-sm font-medium text-text-primary">
                {invitiCollabInAttesa === 1
                  ? "Hai un cantiere condiviso in attesa di accettazione"
                  : `Hai ${invitiCollabInAttesa} cantieri condivisi in attesa di accettazione`}
              </p>
              <p className="mt-0.5 text-xs text-text-muted">
                Tocca per gestire gli inviti di collaborazione →
              </p>
            </Card>
          </Link>
        )}

        {/* Avviso: l'appaltatore ha aggiornato le lavorazioni (lato subappaltatore) */}
        {novitaLavorazioniCantiereId && (
          <Link
            href={`${APP_ROUTES.BACKOFFICE_LAVORAZIONI}?cantiere=${novitaLavorazioniCantiereId}`}
          >
            <Card className="border-info-500/50 bg-info-50 p-4 transition-colors hover:bg-info-50/70">
              <p className="text-sm font-medium text-text-primary">
                Un committente ha aggiornato le lavorazioni di un cantiere condiviso
              </p>
              <p className="mt-0.5 text-xs text-text-muted">
                Tocca per aprire le lavorazioni del cantiere →
              </p>
            </Card>
          </Link>
        )}

        {/* Avviso: il subappaltatore ha aggiornato gli avanzamenti (lato appaltatore) */}
        {novitaAvanzamentiCollab && (
          <Link href={APP_ROUTES.BACKOFFICE_COLLABORAZIONI}>
            <Card className="border-info-500/50 bg-info-50 p-4 transition-colors hover:bg-info-50/70">
              <p className="text-sm font-medium text-text-primary">
                Un subappaltatore ha aggiornato gli avanzamenti di un cantiere condiviso
              </p>
              <p className="mt-0.5 text-xs text-text-muted">
                Tocca per vedere le collaborazioni →
              </p>
            </Card>
          </Link>
        )}

        {/* ── Card 1: Profilo ── */}
        <Card className="p-5">
          <div className="flex items-start gap-4">
            <Avatar name={displayName || "?"} size="lg" />
            <div className="min-w-0">
              <p className="text-sm text-text-muted">Ciao,</p>
              <h1 className="font-heading text-2xl font-medium text-text-primary truncate">
                {displayName}
              </h1>
              <p className="text-sm text-text-muted truncate">
                {user.email}
                {ruoloDisplay ? ` · ${ruoloDisplay}` : ""}
              </p>
            </div>
          </div>

          <div className="my-4 border-t border-border" />

          <div className="flex flex-wrap gap-2">
            {!adminFuniVisibile && (
              <Link href={APP_ROUTES.STORICO}>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<History className="h-4 w-4" />}
                >
                  {TIMBRATURE_TESTI.UI.STORICO}
                </Button>
              </Link>
            )}

            {!adminFuniVisibile && (
              <Link href={APP_ROUTES.BACKOFFICE_RAPPORTI_INTERVENTO}>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<ClipboardList className="h-4 w-4" />}
                >
                  {RAPPORTI_INTERVENTO_TESTI.TITOLO}
                </Button>
              </Link>
            )}

            {noteSpeseVisibile && !adminFuniVisibile && (
              <Link href={APP_ROUTES.NOTE_SPESE}>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Receipt className="h-4 w-4" />}
                >
                  {NOTE_SPESE_TESTI.TITOLO}
                </Button>
              </Link>
            )}

            {wallboxVisibile && (
              <Link href={APP_ROUTES.BACKOFFICE_CHECKLIST_WALLBOX}>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<FileText className="h-4 w-4" />}
                >
                  {CHECKLIST_WALLBOX_TESTI.TITOLO}
                </Button>
              </Link>
            )}

            {checklistFotovoltaicoVisibile && (
              <Link href={APP_ROUTES.BACKOFFICE_CHECKLIST_FOTOVOLTAICO}>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Sun className="h-4 w-4" />}
                >
                  {CHECKLIST_FOTOVOLTAICO_TESTI.TITOLO}
                </Button>
              </Link>
            )}

            {adminFuniVisibile && (
              <Link href={APP_ROUTES.BACKOFFICE_DIPENDENTI}>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Users className="h-4 w-4" />}
                >
                  Dipendenti
                </Button>
              </Link>
            )}

            {wallboxVisibile && !adminFuniVisibile && (
              <Link href={APP_ROUTES.BACKOFFICE_ORDINI_LAVORO}>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<ClipboardCheck className="h-4 w-4" />}
                >
                  {ORDINI_LAVORO_TESTI.TITOLO}
                </Button>
              </Link>
            )}

            {!adminFuniVisibile && (
              <Link href={APP_ROUTES.BACKOFFICE_CALENDARIO}>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<CalendarDays className="h-4 w-4" />}
                >
                  {PIANIFICAZIONI_TESTI.TITOLO}
                </Button>
              </Link>
            )}

            {mostraBackoffice && !adminFuniVisibile && (
              <Link href={APP_ROUTES.BACKOFFICE}>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Building2 className="h-4 w-4" />}
                >
                  {TIMBRATURE_TESTI.UI.BACKOFFICE}
                </Button>
              </Link>
            )}
          </div>
        </Card>

        {/* ── Calendario lavori: oggi e domani (non per l'admin di
             un'azienda ristretta: niente accesso al backoffice calendario) ── */}
        {!adminFuniVisibile && <CalendarioLavoriHome />}

        {/* ── Card 2 e 3: timbrature (non per l'admin di un'azienda
             ristretta: lì Home serve solo per Checklist Wallbox/Dipendenti) ── */}
        {!adminFuniVisibile && (
          <>
        {/* ── Card 2: Stato attuale ── */}
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-text-muted">
              {TIMBRATURE_TESTI.STATO.TITOLO}
            </span>
            <div className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-success-500 animate-pulse" />
              <Badge variant="success" size="sm">
                {TIMBRATURE_TESTI.STATO.LIVE}
              </Badge>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-3">
            <span
              className={cn(
                "h-2.5 w-2.5 rounded-full shrink-0",
                STATO_DOT[statoAttuale]
              )}
            />
            <h2 className={cn("font-heading text-4xl font-medium", STATO_LABEL_COLOR[statoAttuale])}>
              {statoAttuale}
            </h2>
          </div>

          <p className="mt-1 text-sm text-text-muted">
            {getStatoDescrizione(statoAttuale, cantiereCorrentiNome)}
          </p>

          <div className="mt-4 bg-bg-subtle rounded-md px-3 py-3">
            <p className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
              {TIMBRATURE_TESTI.STATO.ULTIMA_TIMBRATURA}
            </p>
            <p className="mt-1 text-sm text-text-primary">
              {getUltimaTimbraturaLabel(ultimaTimbratura)}
            </p>
            {cantiereCorrentiNome && (
              <p className="text-xs text-text-muted mt-0.5">{cantiereCorrentiNome}</p>
            )}
          </div>

          {(statoAttuale === STATI.DENTRO ||
            statoAttuale === STATI.IN_PAUSA) && (
            <div className="mt-3 grid grid-cols-3 gap-2">
              <KpiCard
                label="Oggi"
                value={formattaOra(ultimaTimbratura?.created_at ?? "")}
              />
              <KpiCard
                label="Cantiere"
                value={cantiereCorrentiNome ?? "—"}
              />
              <KpiCard
                label="Attività"
                value={ultimaTimbratura?.attivita_tipo ?? "—"}
              />
            </div>
          )}
        </Card>

        {/* ── Card 3: Blocco sequenza timbrature ── */}
        {bloccoSequenza && (
          <BloccoDurantaGiornata
            messaggio={bloccoSequenza}
            onChiudi={() => setBloccoSequenza(null)}
          />
        )}

        {/* ── Card 4: Destinazione lavoro ── */}
        {bloccoGiorno ? (
          <BloccoGiornoPrecedente
            blocco={bloccoGiorno}
            loadingChiusuraTurno={chiusuraTurnoInCorso}
            onChiudiTurno={(chiusura) => void handleChiudiTurnoPrecedente(chiusura)}
            onRisolto={() => {
              setBloccoGiorno(null);
              void refreshUltimaTimbratura(user?.id || null);
            }}
          />
        ) : (
        <Card className="p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-text-muted mb-4">
            {TIMBRATURE_TESTI.UI.DESTINAZIONE_TITOLO}
          </p>

          <div className="grid gap-4">
            <SelectCantiere
              cantieri={cantieri}
              cantiereId={cantiereId}
              onChange={handleCantiereChange}
              onNuovoCantiere={() => handleAttivitaChange(ATTIVITA.CANTIERE_NUOVO)}
              nuovoCantiereAttivo={attivitaTipo === ATTIVITA.CANTIERE_NUOVO}
            />
            <SelectAttivita
              attivitaTipo={attivitaTipo}
              onChange={handleAttivitaChange}
            />
          </div>

          <div className="mt-4 flex flex-col gap-2">
            {statoAttuale === STATI.FUORI && assenzaOggi && (
              <div className="rounded-md border border-warning-500/40 bg-warning-50 px-3 py-2.5 text-sm text-warning-500">
                Oggi sei in {LABEL_TIPO_ASSENZA_MINUSCOLO[assenzaOggi.tipo] || "assenza"}
              </div>
            )}
            {statoAttuale === STATI.FUORI && !assenzaOggi && (
              <>
                <TimbratureButton
                  label={TIMBRATURE_TESTI.AZIONI.ENTRATA}
                  sub={TIMBRATURE_TESTI.AZIONI_DESCRIZIONI.ENTRATA}
                  loading={loadingTimbratura}
                  onClick={() => handleTimbraturaPage(TIMBRATURE.ENTRATA)}
                />
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    className="flex-1"
                    onClick={() => setRichiestaAssenzaTipo("FERIE")}
                  >
                    {ASSENZE_TESTI.FERIE}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="flex-1"
                    onClick={() => setRichiestaAssenzaTipo("PERMESSO")}
                  >
                    {ASSENZE_TESTI.PERMESSO}
                  </Button>
                </div>
              </>
            )}

            {statoAttuale === STATI.DENTRO && (
              <>
                <TimbratureButton
                  label={TIMBRATURE_TESTI.AZIONI.PAUSA}
                  sub={TIMBRATURE_TESTI.AZIONI_DESCRIZIONI.PAUSA}
                  icon={<Pause className="h-4 w-4" />}
                  loading={loadingTimbratura}
                  onClick={() => handleTimbraturaPage(TIMBRATURE.PAUSA)}
                />
                <TimbratureButton
                  label={TIMBRATURE_TESTI.AZIONI.USCITA}
                  sub={TIMBRATURE_TESTI.AZIONI_DESCRIZIONI.USCITA}
                  variant="secondary"
                  loading={loadingTimbratura}
                  onClick={() => handleTimbraturaPage(TIMBRATURE.USCITA)}
                />
              </>
            )}

            {/* In pausa: un solo bottone, "Fine pausa", con tre scelte */}
            {statoAttuale === STATI.IN_PAUSA && (
              <>
                <TimbratureButton
                  label={TIMBRATURE_TESTI.AZIONI.RIENTRO}
                  sub={TIMBRATURE_TESTI.AZIONI_DESCRIZIONI.RIENTRO}
                  loading={loadingTimbratura}
                  onClick={() => setSceltaFinePausaAperta((aperta) => !aperta)}
                />
                {sceltaFinePausaAperta && ultimaTimbratura && (
                  <SceltaFinePausa
                    pausaDalle={ultimaTimbratura.created_at}
                    loading={loadingTimbratura}
                    cambioCantiere={cambioCantiereFinePausa}
                    onRiprendoAdesso={() => {
                      setSceltaFinePausaAperta(false);
                      void handleTimbraturaPage(TIMBRATURE.RIENTRO);
                    }}
                    onCambioCantiere={() => {
                      setSceltaFinePausaAperta(false);
                      void handleTimbraturaPage(TIMBRATURE.CAMBIO_CANTIERE);
                    }}
                    onDichiarata={handleFinePausaDichiarata}
                  />
                )}
              </>
            )}
          </div>
        </Card>
        )}
          </>
        )}

        {/* ── Costi commessa (solo responsabili commessa) ── */}
        {!adminFuniVisibile && <CostiCommessaHome />}

        {/* ── Correzione timbrature (in basso per evitare usi accidentali) ── */}
        {promemoriaTimbraturaTipo && !assenzaOggi && !bloccoGiorno && !adminFuniVisibile && (
          <CorrezioneTimbraturaBanner
            tipo={promemoriaTimbraturaTipo}
            cantiereId={cantiereId || null}
            attivitaTipo={attivitaTipo}
            onCorretto={() => void refreshUltimaTimbratura(user?.id || null)}
            loadingCorrezioneUscita={correzioneUscitaInCorso}
            onCorreggiUscita={(orario) => void handleCorreggiUscitaOggi(orario)}
          />
        )}
      </main>

      {richiestaAssenzaTipo && (
        <RichiestaAssenzaDialog
          tipo={richiestaAssenzaTipo}
          onClose={() => setRichiestaAssenzaTipo(null)}
          onInviata={() => setRichiestaAssenzaTipo(null)}
        />
      )}

      {/* ── Dialog lavorazioni uscita ── */}
      {mostraLavorazioniUscita && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="lavorazioni-uscita-titolo"
          className="fixed inset-0 z-50 flex items-end justify-center bg-text-primary/60 p-3 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <Card className="max-h-[calc(100dvh-1.5rem)] w-full max-w-[640px] overflow-hidden">
            <div className="border-b border-border p-4">
              <h2
                id="lavorazioni-uscita-titolo"
                className="font-heading text-xl font-medium text-text-primary"
              >
                {dialogCambioCantiere
                  ? TIMBRATURE_LAVORAZIONI_TESTI.TITOLO_CAMBIO_CANTIERE
                  : stepUscita === "CANTIERE"
                    ? TIMBRATURE_LAVORAZIONI_TESTI.TITOLO_CANTIERE_NUOVO
                    : stepUscita === "MACCHINARI"
                      ? TIMBRATURE_LAVORAZIONI_TESTI.TITOLO_MACCHINARI
                      : stepUscita === "FOTO"
                        ? TIMBRATURE_LAVORAZIONI_TESTI.TITOLO_FOTO
                        : tipoDialogLavorazioni === "CHIUDI_TURNO_PRECEDENTE"
                          ? TIMBRATURE_LAVORAZIONI_TESTI.TITOLO_CHIUDI_TURNO
                          : tipoDialogLavorazioni === "CORREZIONE_USCITA_OGGI"
                            ? TIMBRATURE_LAVORAZIONI_TESTI.TITOLO_CORREZIONE_USCITA
                            : TIMBRATURE_LAVORAZIONI_TESTI.TITOLO_USCITA}
              </h2>
              <p className="mt-2 text-sm text-text-muted">
                {dialogCambioCantiere
                  ? TIMBRATURE_LAVORAZIONI_TESTI.DESCRIZIONE_CAMBIO_CANTIERE
                  : stepUscita === "CANTIERE"
                    ? TIMBRATURE_LAVORAZIONI_TESTI.DESCRIZIONE_CANTIERE_NUOVO
                    : stepUscita === "MACCHINARI"
                      ? TIMBRATURE_LAVORAZIONI_TESTI.DESCRIZIONE_MACCHINARI
                      : stepUscita === "FOTO"
                        ? TIMBRATURE_LAVORAZIONI_TESTI.DESCRIZIONE_FOTO
                        : tipoDialogLavorazioni === "CHIUDI_TURNO_PRECEDENTE"
                          ? TIMBRATURE_LAVORAZIONI_TESTI.DESCRIZIONE_CHIUDI_TURNO
                          : tipoDialogLavorazioni === "CORREZIONE_USCITA_OGGI"
                            ? TIMBRATURE_LAVORAZIONI_TESTI.DESCRIZIONE_CORREZIONE_USCITA
                            : TIMBRATURE_LAVORAZIONI_TESTI.DESCRIZIONE_USCITA}
              </p>
            </div>

            <div className="flex max-h-[52dvh] flex-col gap-3 overflow-y-auto p-4">
              {stepUscita === "CANTIERE" && !dialogCambioCantiere ? (
                <>
                  <label className="flex flex-col gap-1">
                    <span className="text-sm font-medium text-text-primary">
                      {TIMBRATURE_LAVORAZIONI_TESTI.NOME_CANTIERE}
                    </span>
                    <input
                      type="text"
                      value={nomeCantiereNuovo}
                      onChange={(e) => setNomeCantiereNuovo(e.target.value)}
                      disabled={creazioneCantiereInCorso}
                      className="h-11 rounded-md border border-border bg-bg-card px-3 text-sm text-text-primary outline-none focus:border-brand-500"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-sm font-medium text-text-primary">
                      {TIMBRATURE_LAVORAZIONI_TESTI.INDIRIZZO_CANTIERE}
                    </span>
                    <input
                      type="text"
                      value={indirizzoCantiereNuovo}
                      onChange={(e) => setIndirizzoCantiereNuovo(e.target.value)}
                      disabled={creazioneCantiereInCorso}
                      className="h-11 rounded-md border border-border bg-bg-card px-3 text-sm text-text-primary outline-none focus:border-brand-500"
                    />
                  </label>
                </>
              ) : stepUscita === "MACCHINARI" && !dialogCambioCantiere ? (
                <>
                  {macchinariUsati.map((usato) => (
                    <div
                      key={usato.localId}
                      className="flex items-center gap-2 rounded-md bg-bg-subtle p-3"
                    >
                      <select
                        value={usato.macchinarioId}
                        onChange={(e) =>
                          aggiornaMacchinarioUsato(usato.localId, {
                            macchinarioId: e.target.value,
                          })
                        }
                        disabled={salvataggioUscita}
                        className="h-10 min-w-0 flex-1 rounded-md border border-border bg-bg-card px-2 text-sm text-text-primary outline-none focus:border-brand-500"
                      >
                        <option value="">
                          {TIMBRATURE_LAVORAZIONI_TESTI.SELEZIONA_MACCHINARIO}
                        </option>
                        {macchinariDisponibili.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.nome}
                            {m.tipo_nome ? ` - ${m.tipo_nome}` : ""}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        inputMode="decimal"
                        placeholder={TIMBRATURE_LAVORAZIONI_TESTI.ORE_MACCHINARIO}
                        value={usato.ore}
                        onChange={(e) =>
                          aggiornaMacchinarioUsato(usato.localId, {
                            ore: e.target.value,
                          })
                        }
                        disabled={salvataggioUscita}
                        aria-label={TIMBRATURE_LAVORAZIONI_TESTI.ORE_MACCHINARIO}
                        className="h-10 w-20 rounded-md border border-border bg-bg-card px-2 text-right text-sm text-text-primary outline-none focus:border-brand-500"
                      />
                      <button
                        type="button"
                        onClick={() => rimuoviMacchinarioUsato(usato.localId)}
                        disabled={salvataggioUscita}
                        aria-label={TIMBRATURE_LAVORAZIONI_TESTI.RIMUOVI}
                        className="text-text-muted hover:text-error-500 transition-colors text-xl leading-none px-1"
                      >
                        ×
                      </button>
                    </div>
                  ))}

                  <Button
                    variant="secondary"
                    onClick={aggiungiMacchinarioUsato}
                    disabled={salvataggioUscita}
                  >
                    {TIMBRATURE_LAVORAZIONI_TESTI.AGGIUNGI_MACCHINARIO}
                  </Button>
                </>
              ) : stepUscita === "FOTO" && !dialogCambioCantiere ? (
                <>
                  {puoRegistrareMacchinari &&
                    tipoDialogLavorazioni !== "CHIUDI_TURNO_PRECEDENTE" && (
                      <label className="flex items-center gap-3 rounded-md bg-bg-subtle p-3 text-sm font-medium text-text-primary">
                        <input
                          type="checkbox"
                          checked={creaBozzaRapporto}
                          onChange={(e) => setCreaBozzaRapporto(e.target.checked)}
                          disabled={salvataggioUscita || timbraturaUscitaId !== null}
                          className="h-5 w-5 accent-brand-500"
                        />
                        {TIMBRATURE_LAVORAZIONI_TESTI.CREA_BOZZA_RAPPORTO}
                      </label>
                    )}

                  <label className="flex h-12 cursor-pointer items-center justify-center rounded-md border border-dashed border-border bg-bg-subtle text-sm font-medium text-text-primary transition-colors hover:border-brand-500">
                    {TIMBRATURE_LAVORAZIONI_TESTI.AGGIUNGI_FOTO}
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      multiple
                      className="hidden"
                      disabled={salvataggioUscita}
                      onChange={(e) => {
                        aggiungiFotoUscita(e.target.files);
                        e.target.value = "";
                      }}
                    />
                  </label>

                  {fotoUscita.length > 0 && (
                    <p className="text-xs text-text-muted">
                      {TIMBRATURE_LAVORAZIONI_TESTI.NON_CHIUDERE}
                    </p>
                  )}

                  {fotoUscita.map((foto) => (
                    <div
                      key={foto.localId}
                      className="flex gap-3 rounded-md bg-bg-subtle p-3"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={foto.anteprima}
                        alt=""
                        className="h-16 w-16 shrink-0 rounded-md object-cover"
                      />
                      <div className="flex min-w-0 flex-1 flex-col gap-2">
                        <select
                          value={foto.lavorazioneId}
                          onChange={(e) =>
                            aggiornaFotoUscita(foto.localId, {
                              lavorazioneId: e.target.value,
                            })
                          }
                          disabled={salvataggioUscita || foto.stato === "ok"}
                          aria-label={TIMBRATURE_LAVORAZIONI_TESTI.LAVORAZIONE_FOTO}
                          className="h-9 w-full rounded-md border border-border bg-bg-card px-2 text-sm text-text-primary outline-none focus:border-brand-500"
                        >
                          {lavorazioniUscita.map((lavorazione) => (
                            <option key={lavorazione.id} value={lavorazione.id}>
                              {lavorazione.nome}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          placeholder={TIMBRATURE_LAVORAZIONI_TESTI.NOTA_FOTO}
                          value={foto.nota}
                          onChange={(e) =>
                            aggiornaFotoUscita(foto.localId, {
                              nota: e.target.value,
                            })
                          }
                          disabled={salvataggioUscita || foto.stato === "ok"}
                          className="h-9 w-full rounded-md border border-border bg-bg-card px-2 text-sm text-text-primary outline-none focus:border-brand-500"
                        />
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={
                              foto.stato === "errore"
                                ? "text-xs font-medium text-error-500"
                                : foto.stato === "ok"
                                  ? "text-xs font-medium text-success-500"
                                  : "text-xs text-text-muted"
                            }
                          >
                            {foto.stato === "in_attesa"
                              ? TIMBRATURE_LAVORAZIONI_TESTI.FOTO_IN_ATTESA
                              : foto.stato === "caricamento"
                                ? TIMBRATURE_LAVORAZIONI_TESTI.FOTO_CARICAMENTO
                                : foto.stato === "ok"
                                  ? TIMBRATURE_LAVORAZIONI_TESTI.FOTO_OK
                                  : TIMBRATURE_LAVORAZIONI_TESTI.FOTO_ERRORE}
                          </span>
                          {foto.stato !== "ok" && (
                            <button
                              type="button"
                              onClick={() => rimuoviFotoUscita(foto.localId)}
                              disabled={salvataggioUscita}
                              className="text-xs text-text-muted hover:text-error-500 transition-colors"
                            >
                              {TIMBRATURE_LAVORAZIONI_TESTI.RIMUOVI}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </>
              ) : (
                <>
                {lavorazioniUscita.length === 0 && (
                  <p className="rounded-md bg-bg-subtle p-4 text-sm text-text-muted">
                    {TIMBRATURE_LAVORAZIONI_TESTI.NESSUNA_LAVORAZIONE}
                  </p>
                )}
                {(() => {
                  const categorie = Array.from(
                    new Set(
                      lavorazioniUscita
                        .map((l) => l.categoria)
                        .filter((c): c is string => !!c)
                    )
                  ).sort();
                  if (categorie.length === 0) return null;
                  const chip = (attivo: boolean) =>
                    `rounded-full px-3 py-1.5 text-xs font-medium border transition-colors ${
                      attivo
                        ? "bg-brand-500 text-white border-brand-500"
                        : "bg-bg-card text-text-muted border-border"
                    }`;
                  return (
                    <div className="flex flex-wrap gap-2 mb-1">
                      <button
                        type="button"
                        className={chip(categoriaFiltroUscita === "")}
                        onClick={() => setCategoriaFiltroUscita("")}
                      >
                        Tutte
                      </button>
                      {categorie.map((c) => (
                        <button
                          key={c}
                          type="button"
                          className={chip(categoriaFiltroUscita === c)}
                          onClick={() => setCategoriaFiltroUscita(c)}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  );
                })()}
                {lavorazioniUscita
                  .filter(
                    (l) =>
                      !categoriaFiltroUscita ||
                      (l.categoria ?? "") === categoriaFiltroUscita
                  )
                  .map((lavorazione) => (
                <div
                  key={lavorazione.id}
                  className="flex flex-col gap-4 p-4 bg-bg-subtle rounded-md"
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={lavorazioniUscitaSelezionate.includes(
                        lavorazione.id
                      )}
                      onChange={() => toggleLavorazioneUscita(lavorazione)}
                      disabled={loadingTimbratura}
                      id={`lavorazione-uscita-${lavorazione.id}`}
                      className="h-5 w-5 accent-brand-500"
                    />
                    <label
                      htmlFor={`lavorazione-uscita-${lavorazione.id}`}
                      className="min-w-0 flex-1 text-sm font-medium text-text-primary"
                    >
                      {lavorazione.nome}
                      {lavorazione.stato === "proposta" && (
                        <span className="ml-2 rounded-full bg-warning-50 px-2 py-0.5 text-[11px] font-medium text-warning-500">
                          {TIMBRATURE_LAVORAZIONI_TESTI.IN_ATTESA_VERIFICA}
                        </span>
                      )}
                    </label>
                  </div>

                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={LAVORAZIONI_LIMITI.PERCENTUALE_MIN}
                      max={LAVORAZIONI_LIMITI.PERCENTUALE_MAX}
                      step="1"
                      value={getSliderLavorazioneUscitaValue(lavorazione)}
                      onChange={(event) =>
                        handlePercentualeLavorazioneUscitaChange(
                          lavorazione.id,
                          event.target.value
                        )
                      }
                      aria-label={`${TIMBRATURE_LAVORAZIONI_TESTI.PERCENTUALE_LABEL} ${lavorazione.nome}`}
                      disabled={loadingTimbratura}
                      className="min-w-0 flex-1 accent-brand-500"
                    />
                    <input
                      type="number"
                      min={LAVORAZIONI_LIMITI.PERCENTUALE_MIN}
                      max={LAVORAZIONI_LIMITI.PERCENTUALE_MAX}
                      step="1"
                      value={getPercentualeLavorazioneUscitaValue(lavorazione)}
                      onChange={(event) =>
                        handlePercentualeLavorazioneUscitaChange(
                          lavorazione.id,
                          event.target.value
                        )
                      }
                      aria-label={`${TIMBRATURE_LAVORAZIONI_TESTI.PERCENTUALE_LABEL} ${lavorazione.nome}`}
                      disabled={loadingTimbratura}
                      className="h-10 w-20 px-2 text-right text-sm font-medium rounded-md border border-border bg-bg-card text-text-primary outline-none focus:border-brand-500 disabled:cursor-not-allowed disabled:bg-bg-subtle disabled:text-text-muted"
                    />
                  </div>
                </div>
                ))}

                {/* + Proponi lavorazione (anche a cantiere vuoto) */}
                {!dialogCambioCantiere && (
                  <div className="flex items-center gap-2 rounded-md border border-dashed border-border p-3">
                    <input
                      type="text"
                      value={nuovaLavorazioneNome}
                      onChange={(e) => setNuovaLavorazioneNome(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void handleProponiLavorazione();
                        }
                      }}
                      placeholder={
                        TIMBRATURE_LAVORAZIONI_TESTI.PROPONI_PLACEHOLDER
                      }
                      disabled={propostaInCorso || loadingTimbratura}
                      className="h-10 min-w-0 flex-1 rounded-md border border-border bg-bg-card px-3 text-sm text-text-primary outline-none focus:border-brand-500"
                    />
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void handleProponiLavorazione()}
                      loading={propostaInCorso}
                      disabled={!nuovaLavorazioneNome.trim()}
                    >
                      {TIMBRATURE_LAVORAZIONI_TESTI.PROPONI}
                    </Button>
                  </div>
                )}
                </>
              )}
            </div>

            {erroreLavorazioniUscita && (
              <p className="mx-4 mb-2 bg-error-50 text-error-500 rounded-md p-3 text-sm font-medium">
                {erroreLavorazioniUscita}
              </p>
            )}

            <div className="flex gap-3 border-t border-border p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
              {stepUscita === "CANTIERE" && !dialogCambioCantiere ? (
                <>
                  <Button
                    variant="secondary"
                    className="flex-1"
                    onClick={resetLavorazioniUscita}
                    disabled={creazioneCantiereInCorso}
                  >
                    {TIMBRATURE_LAVORAZIONI_TESTI.ANNULLA}
                  </Button>
                  <Button
                    variant="primary"
                    className="flex-1"
                    onClick={() => void handleCreaCantiereNuovo()}
                    loading={creazioneCantiereInCorso}
                    disabled={!nomeCantiereNuovo.trim()}
                  >
                    {TIMBRATURE_LAVORAZIONI_TESTI.CREA_CANTIERE_E_CONTINUA}
                  </Button>
                </>
              ) : stepUscita === "LAVORAZIONI" || dialogCambioCantiere ? (
                <>
                  <Button
                    variant="secondary"
                    className="flex-1"
                    onClick={resetLavorazioniUscita}
                    disabled={loadingTimbratura}
                  >
                    {TIMBRATURE_LAVORAZIONI_TESTI.ANNULLA}
                  </Button>
                  <Button
                    variant="primary"
                    className="flex-1"
                    onClick={handleConfermaLavorazioniUscita}
                    loading={loadingTimbratura}
                  >
                    {loadingTimbratura
                      ? TIMBRATURE_LAVORAZIONI_TESTI.SALVATAGGIO
                      : dialogCambioCantiere
                        ? TIMBRATURE_LAVORAZIONI_TESTI.SALVA_CAMBIO_CANTIERE
                        : TIMBRATURE_LAVORAZIONI_TESTI.AVANTI}
                  </Button>
                </>
              ) : stepUscita === "MACCHINARI" ? (
                <>
                  <Button
                    variant="secondary"
                    className="flex-1"
                    onClick={() => {
                      setErroreLavorazioniUscita(null);
                      setStepUscita("LAVORAZIONI");
                    }}
                    disabled={salvataggioUscita}
                  >
                    {TIMBRATURE_LAVORAZIONI_TESTI.INDIETRO}
                  </Button>
                  <Button
                    variant="primary"
                    className="flex-1"
                    onClick={handleConfermaMacchinariUscita}
                    disabled={salvataggioUscita}
                  >
                    {macchinariUsati.length === 0
                      ? TIMBRATURE_LAVORAZIONI_TESTI.SALTA
                      : TIMBRATURE_LAVORAZIONI_TESTI.AVANTI}
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="secondary"
                    className="flex-1"
                    onClick={() => {
                      setErroreLavorazioniUscita(null);
                      setStepUscita(
                        puoRegistrareMacchinari && macchinariDisponibili.length > 0
                          ? "MACCHINARI"
                          : "LAVORAZIONI"
                      );
                    }}
                    disabled={salvataggioUscita || timbraturaUscitaId !== null}
                  >
                    {TIMBRATURE_LAVORAZIONI_TESTI.INDIETRO}
                  </Button>
                  <Button
                    variant="primary"
                    className="flex-1"
                    onClick={() => void handleConfermaUscitaFinale()}
                    loading={salvataggioUscita}
                  >
                    {salvataggioUscita
                      ? TIMBRATURE_LAVORAZIONI_TESTI.SALVATAGGIO
                      : fotoUscita.some((f) => f.stato === "errore")
                        ? TIMBRATURE_LAVORAZIONI_TESTI.RIPROVA_FOTO
                        : TIMBRATURE_LAVORAZIONI_TESTI.CONFERMA_USCITA}
                  </Button>
                </>
              )}
            </div>
          </Card>
        </div>
      )}

      {/* ── Popup km percorsi dopo uscita (solo auto propria) ── */}
      {mostraPopupKmUscita && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="popup-km-uscita-titolo"
          className="fixed inset-0 z-50 flex items-end justify-center bg-text-primary/60 p-3 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <Card className="w-full max-w-[420px] p-5">
            <h2
              id="popup-km-uscita-titolo"
              className="font-heading text-xl font-medium text-text-primary"
            >
              {NOTE_SPESE_TESTI.SEZIONE_KM.TITOLO}
            </h2>
            <p className="mt-2 text-sm text-text-muted">
              {NOTE_SPESE_TESTI.POPUP_KM_USCITA.DESCRIZIONE}
            </p>

            <label className="mt-4 flex flex-col gap-1">
              <span className="text-sm font-medium text-text-primary">
                {NOTE_SPESE_TESTI.SEZIONE_KM.ETICHETTA_KM}
              </span>
              <input
                type="number"
                min="0"
                step="0.1"
                autoFocus
                value={kmUscitaInput}
                onChange={(e) => setKmUscitaInput(e.target.value)}
                disabled={salvataggioKmUscitaInCorso}
                className="h-11 rounded-md border border-border bg-bg-card px-3 text-sm text-text-primary outline-none focus:border-brand-500"
              />
            </label>

            <div className="mt-4 flex gap-3">
              <Button
                variant="secondary"
                className="flex-1"
                disabled={salvataggioKmUscitaInCorso}
                onClick={() => setMostraPopupKmUscita(false)}
              >
                {NOTE_SPESE_TESTI.POPUP_KM_USCITA.PIU_TARDI}
              </Button>
              <Button
                className="flex-1"
                loading={salvataggioKmUscitaInCorso}
                onClick={() => void handleSalvaKmUscita()}
              >
                {NOTE_SPESE_TESTI.SEZIONE_KM.CONFERMA}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
