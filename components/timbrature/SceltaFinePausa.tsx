"use client";

import { useState } from "react";
import { Clock, Play, Repeat } from "lucide-react";

import { CORREZIONI_TIMBRATURE_TESTI } from "@/constants/correzioniTimbrature";
import { getMessaggioErrore } from "@/lib/errors";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";

const TESTI = CORREZIONI_TIMBRATURE_TESTI.FINE_PAUSA;
const DICHIARAZIONE = CORREZIONI_TIMBRATURE_TESTI.DICHIARAZIONE_RIENTRO;

const INPUT_CLASS =
  "w-full min-w-0 rounded-md border border-border bg-bg-card px-3 py-2 text-sm text-text-primary outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 disabled:cursor-not-allowed disabled:bg-bg-subtle";

function oraRomaDi(data: Date): string {
  return new Intl.DateTimeFormat("it-IT", {
    timeZone: "Europe/Rome",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(data);
}

type Props = {
  pausaDalle: string;
  loading: boolean;
  // null = cambio non possibile (turno su un'attività, non su un cantiere).
  cambioCantiere: { destinazione: string | null } | null;
  onRiprendoAdesso: () => void;
  onCambioCantiere: () => void;
  onDichiarata: (ora: string) => Promise<void>;
};

function Scelta({
  icona,
  titolo,
  descrizione,
  disabled,
  onClick,
}: {
  icona: React.ReactNode;
  titolo: string;
  descrizione: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex w-full items-center gap-3 rounded-md border border-border bg-bg-card px-4 py-3 text-left transition-colors duration-150 hover:bg-bg-subtle disabled:cursor-not-allowed disabled:opacity-50"
    >
      <span className="text-brand-500">{icona}</span>
      <span className="min-w-0">
        <span className="block text-sm font-medium text-text-primary">{titolo}</span>
        <span className="block text-xs text-text-muted">{descrizione}</span>
      </span>
    </button>
  );
}

/** Le tre scelte di "Fine pausa": adesso, su un altro cantiere, o all'orario dichiarato. */
export function SceltaFinePausa({
  pausaDalle,
  loading,
  cambioCantiere,
  onRiprendoAdesso,
  onCambioCantiere,
  onDichiarata,
}: Props) {
  const toast = useToast();
  const [passo, setPasso] = useState<"SCELTA" | "ORARIO" | "DICHIARAZIONE">("SCELTA");
  const [ora, setOra] = useState("");
  const [accettata, setAccettata] = useState(false);
  const [invio, setInvio] = useState(false);

  const occupato = loading || invio;

  const handleContinua = () => {
    // "HH:MM" si confronta come stringa: stessa giornata della pausa.
    if (!ora || ora <= oraRomaDi(new Date(pausaDalle)) || ora > oraRomaDi(new Date())) {
      toast.error(TESTI.ORARIO_NON_VALIDO);
      return;
    }
    setAccettata(false);
    setPasso("DICHIARAZIONE");
  };

  const handleInvia = async () => {
    if (!accettata) {
      toast.error(TESTI.DICHIARAZIONE_MANCANTE);
      return;
    }
    try {
      setInvio(true);
      await onDichiarata(ora);
    } catch (error: unknown) {
      toast.error(getMessaggioErrore(error, CORREZIONI_TIMBRATURE_TESTI.ERRORI.GENERICO));
    } finally {
      setInvio(false);
    }
  };

  if (passo === "ORARIO" || passo === "DICHIARAZIONE") {
    return (
      <div className="flex flex-col gap-3 rounded-md border border-border bg-bg-subtle p-3">
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-text-primary">{TESTI.ETICHETTA_ORARIO}</span>
          <input
            type="time"
            value={ora}
            onChange={(e) => {
              setOra(e.target.value);
              setPasso("ORARIO");
            }}
            disabled={occupato}
            className={INPUT_CLASS}
          />
        </label>

        {passo === "DICHIARAZIONE" && (
          <>
            <p className="rounded-md border border-border bg-bg-card p-3 text-xs leading-relaxed text-text-primary">
              {DICHIARAZIONE.TESTO.replace("{ORARIO}", ora)}
            </p>
            <label className="flex items-start gap-2 text-sm text-text-primary">
              <input
                type="checkbox"
                checked={accettata}
                onChange={(e) => setAccettata(e.target.checked)}
                disabled={occupato}
                className="mt-0.5 h-4 w-4 shrink-0 accent-brand-500"
              />
              {TESTI.CONFERMA_DICHIARAZIONE}
            </label>
          </>
        )}

        <div className="flex gap-2">
          <Button size="sm" variant="secondary" disabled={occupato} onClick={() => setPasso("SCELTA")}>
            {TESTI.ANNULLA}
          </Button>
          {passo === "ORARIO" ? (
            <Button size="sm" className="flex-1" disabled={!ora || occupato} onClick={handleContinua}>
              {TESTI.CONTINUA}
            </Button>
          ) : (
            <Button
              size="sm"
              className="flex-1"
              loading={invio}
              disabled={!accettata || occupato}
              onClick={() => void handleInvia()}
            >
              {TESTI.INVIA}
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <Scelta
        icona={<Play className="h-4 w-4" />}
        titolo={TESTI.RIPRENDO_ADESSO}
        descrizione={TESTI.RIPRENDO_ADESSO_DESCRIZIONE}
        disabled={occupato}
        onClick={onRiprendoAdesso}
      />
      {cambioCantiere && (
        <Scelta
          icona={<Repeat className="h-4 w-4" />}
          titolo={TESTI.ALTRO_CANTIERE}
          descrizione={
            cambioCantiere.destinazione
              ? `${TESTI.ALTRO_CANTIERE_SU} ${cambioCantiere.destinazione}`
              : TESTI.ALTRO_CANTIERE_SCEGLI
          }
          disabled={occupato || !cambioCantiere.destinazione}
          onClick={onCambioCantiere}
        />
      )}
      <Scelta
        icona={<Clock className="h-4 w-4" />}
        titolo={TESTI.DICHIARATA}
        descrizione={TESTI.DICHIARATA_DESCRIZIONE}
        disabled={occupato}
        onClick={() => {
          setOra("");
          setPasso("ORARIO");
        }}
      />
    </div>
  );
}
