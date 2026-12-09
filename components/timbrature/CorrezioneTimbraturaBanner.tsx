"use client";

import { useState } from "react";
import { AlarmClock } from "lucide-react";

import { CORREZIONI_TIMBRATURE_TESTI } from "@/constants/correzioniTimbrature";
import { correggiTimbratura } from "@/services/timbrature/correggiTimbratura";
import {
  confermaCodiceCorrezioneUscita,
  richiediCodiceCorrezioneUscita,
} from "@/services/timbrature/codiceCorrezioneUscita";
import { getMessaggioErrore } from "@/lib/errors";
import type { TipoAttivita } from "@/types/attivita";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";

type Props = {
  tipo: "ENTRATA" | "USCITA";
  cantiereId?: string | null;
  attivitaTipo?: TipoAttivita | "";
  onCorretto: () => void;
  // Solo per tipo "USCITA": dopo la conferma del codice email passa la mano
  // al genitore, che apre la stessa wizard lavorazioni/macchinari/foto/km
  // dell'uscita normale (stessi passaggi obbligatori).
  loadingCorrezioneUscita?: boolean;
  onCorreggiUscita?: (orario: string) => void;
};

type Passo = "ORARIO" | "DICHIARAZIONE" | "CODICE";

const TESTI = CORREZIONI_TIMBRATURE_TESTI.BANNER;
const ERRORI = CORREZIONI_TIMBRATURE_TESTI.ERRORI;
const DICHIARAZIONE = CORREZIONI_TIMBRATURE_TESTI.DICHIARAZIONE_ENTRATA;

const INPUT_CLASS =
  "h-9 rounded-md border border-border bg-bg-card px-2 text-sm text-text-primary outline-none focus:border-brand-500";

function oraAttualeInput() {
  const adesso = new Date();
  return `${String(adesso.getHours()).padStart(2, "0")}:${String(adesso.getMinutes()).padStart(2, "0")}`;
}

export function CorrezioneTimbraturaBanner({
  tipo,
  cantiereId,
  attivitaTipo,
  onCorretto,
  loadingCorrezioneUscita = false,
  onCorreggiUscita,
}: Props) {
  const toast = useToast();
  const [orario, setOrario] = useState(oraAttualeInput);
  const [passo, setPasso] = useState<Passo>("ORARIO");
  const [dichiarazioneAccettata, setDichiarazioneAccettata] = useState(false);
  const [codice, setCodice] = useState("");
  const [emailMascherata, setEmailMascherata] = useState("");
  const [invioInCorso, setInvioInCorso] = useState(false);

  const loading = invioInCorso || (tipo === "USCITA" && loadingCorrezioneUscita);

  const tornaAllOrario = () => {
    setPasso("ORARIO");
    setDichiarazioneAccettata(false);
    setCodice("");
  };

  const esegui = async (azione: () => Promise<void>) => {
    try {
      setInvioInCorso(true);
      await azione();
    } catch (error: unknown) {
      toast.error(getMessaggioErrore(error, ERRORI.GENERICO));
    } finally {
      setInvioInCorso(false);
    }
  };

  const handleContinuaEntrata = () => {
    if (!cantiereId && !attivitaTipo) {
      toast.error(ERRORI.CANTIERE_O_ATTIVITA);
      return;
    }
    setPasso("DICHIARAZIONE");
  };

  const handleInviaDichiarazione = () =>
    esegui(async () => {
      await correggiTimbratura({
        tipo: "ENTRATA",
        orario,
        cantiereId,
        attivitaTipo: attivitaTipo || undefined,
        dichiarazioneVersione: DICHIARAZIONE.VERSIONE,
      });
      toast.success(CORREZIONI_TIMBRATURE_TESTI.MESSAGGI.REGISTRATA);
      tornaAllOrario();
      onCorretto();
    });

  const handleRichiediCodice = () =>
    esegui(async () => {
      setEmailMascherata(await richiediCodiceCorrezioneUscita(orario));
      setCodice("");
      setPasso("CODICE");
    });

  const handleConfermaCodice = () => {
    if (!/^\d{6}$/.test(codice)) {
      toast.error(ERRORI.CODICE_FORMATO);
      return;
    }
    return esegui(async () => {
      await confermaCodiceCorrezioneUscita(orario, codice);
      toast.success(CORREZIONI_TIMBRATURE_TESTI.MESSAGGI.CODICE_CONFERMATO);
      tornaAllOrario();
      onCorreggiUscita?.(orario);
    });
  };

  const titolo = tipo === "ENTRATA" ? TESTI.ENTRATA_TITOLO : TESTI.USCITA_TITOLO;
  const descrizione = tipo === "ENTRATA" ? TESTI.ENTRATA_DESCRIZIONE : TESTI.USCITA_DESCRIZIONE;

  return (
    <Card className="p-4 flex items-start gap-3 border-warning-500/50 bg-warning-50">
      <AlarmClock className="h-5 w-5 shrink-0 text-warning-500" />
      <div className="flex-1 min-w-0 space-y-2">
        <p className="text-sm font-medium text-text-primary">{titolo}</p>

        {passo === "ORARIO" && (
          <>
            <p className="text-xs text-text-muted">{descrizione}</p>
            <div className="flex items-end gap-2">
              <label className="flex flex-col gap-1">
                <span className="text-xs text-text-muted">
                  {tipo === "ENTRATA" ? TESTI.ENTRATA_ETICHETTA_ORARIO : TESTI.ETICHETTA_ORARIO}
                </span>
                <input
                  type="time"
                  value={orario}
                  onChange={(e) => setOrario(e.target.value)}
                  disabled={loading}
                  className={INPUT_CLASS}
                />
              </label>
              <Button
                size="sm"
                loading={loading}
                disabled={!orario}
                onClick={() => void (tipo === "ENTRATA" ? handleContinuaEntrata() : handleRichiediCodice())}
              >
                {tipo === "ENTRATA" ? TESTI.ENTRATA_CONTINUA : TESTI.CONFERMA}
              </Button>
            </div>
          </>
        )}

        {passo === "DICHIARAZIONE" && (
          <>
            <p className="rounded-md border border-border bg-bg-card p-3 text-xs leading-relaxed text-text-primary">
              {DICHIARAZIONE.TESTO.replace("{ORARIO}", orario)}
            </p>
            <label className="flex items-start gap-2 text-sm text-text-primary">
              <input
                type="checkbox"
                checked={dichiarazioneAccettata}
                onChange={(e) => setDichiarazioneAccettata(e.target.checked)}
                disabled={loading}
                className="mt-0.5 h-4 w-4 shrink-0 accent-brand-500"
              />
              {TESTI.ENTRATA_CONFERMA_DICHIARAZIONE}
            </label>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" disabled={loading} onClick={tornaAllOrario}>
                {TESTI.ANNULLA}
              </Button>
              <Button
                size="sm"
                loading={loading}
                disabled={!dichiarazioneAccettata}
                onClick={() => void handleInviaDichiarazione()}
              >
                {TESTI.ENTRATA_INVIA}
              </Button>
            </div>
          </>
        )}

        {passo === "CODICE" && (
          <>
            <p className="text-xs text-text-muted">
              {TESTI.CODICE_INVIATO} <span className="font-medium text-text-primary">{emailMascherata}</span>
            </p>
            <div className="flex items-end gap-2">
              <label className="flex flex-col gap-1">
                <span className="text-xs text-text-muted">{TESTI.CODICE_ETICHETTA}</span>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={codice}
                  onChange={(e) => setCodice(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  disabled={loading}
                  className={`${INPUT_CLASS} w-28 tracking-widest`}
                />
              </label>
              <Button size="sm" loading={loading} onClick={() => void handleConfermaCodice()}>
                {TESTI.CODICE_CONFERMA}
              </Button>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleRichiediCodice()}
                className="text-xs font-medium text-brand-500 disabled:opacity-50"
              >
                {TESTI.CODICE_REINVIA}
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={tornaAllOrario}
                className="text-xs font-medium text-text-muted disabled:opacity-50"
              >
                {TESTI.ANNULLA}
              </button>
            </div>
          </>
        )}
      </div>
    </Card>
  );
}
