"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import { MODIFICHE_TIMBRATURE, MODIFICHE_TIMBRATURE_TESTI } from "@/constants/modificheTimbrature";
import { dataRomaDi } from "@/lib/timezoneRoma";
import { getMessaggioErrore } from "@/lib/errors";
import { modificaOrarioTimbratura } from "@/services/timbrature/modificheTimbrature";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";

export type TimbraturaDaModificare = {
  id: string;
  createdAt: string;
  dipendente: string;
  tipoLabel: string;
};

type Props = {
  timbratura: TimbraturaDaModificare;
  onChiudi: () => void;
  onSalvata: () => void;
};

const TESTI = MODIFICHE_TIMBRATURE_TESTI.DIALOG;

const formattaOra = new Intl.DateTimeFormat("it-IT", {
  timeZone: "Europe/Rome",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const formattaDataOra = new Intl.DateTimeFormat("it-IT", {
  timeZone: "Europe/Rome",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function ModificaOrarioDialog({ timbratura, onChiudi, onSalvata }: Props) {
  const toast = useToast();
  const [data, setData] = useState(() => dataRomaDi(timbratura.createdAt));
  const [ora, setOra] = useState(() => formattaOra.format(new Date(timbratura.createdAt)));
  const [motivo, setMotivo] = useState("");
  const [invioInCorso, setInvioInCorso] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !invioInCorso) onChiudi();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [invioInCorso, onChiudi]);

  const motivoValido = motivo.trim().length >= MODIFICHE_TIMBRATURE.MOTIVO_MIN_CARATTERI;

  const handleSalva = async () => {
    if (!motivoValido) {
      toast.error(MODIFICHE_TIMBRATURE_TESTI.ERRORI.MOTIVO_OBBLIGATORIO);
      return;
    }
    try {
      setInvioInCorso(true);
      await modificaOrarioTimbratura({ timbraturaId: timbratura.id, data, ora, motivo: motivo.trim() });
      toast.success(TESTI.SALVATA);
      onSalvata();
    } catch (error: unknown) {
      toast.error(getMessaggioErrore(error, MODIFICHE_TIMBRATURE_TESTI.ERRORI.GENERICO));
    } finally {
      setInvioInCorso(false);
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modifica-orario-titolo"
      className="fixed inset-0 z-50 flex items-center justify-center bg-text-primary/60 p-4 backdrop-blur-sm"
      onClick={() => !invioInCorso && onChiudi()}
    >
      <div
        className="w-full max-w-sm rounded-lg border border-border bg-bg-card p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="modifica-orario-titolo" className="font-heading text-lg font-medium text-text-primary">
          {TESTI.TITOLO}
        </h2>
        <p className="mt-1 text-sm text-text-primary">
          {timbratura.dipendente} · {timbratura.tipoLabel}
        </p>
        <p className="text-xs text-text-muted">
          {TESTI.ORARIO_ATTUALE}: {formattaDataOra.format(new Date(timbratura.createdAt))}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <Input
            label={TESTI.DATA}
            type="date"
            value={data}
            onChange={(e) => setData(e.target.value)}
            disabled={invioInCorso}
          />
          <Input
            label={TESTI.ORA}
            type="time"
            value={ora}
            onChange={(e) => setOra(e.target.value)}
            disabled={invioInCorso}
          />
        </div>

        <label className="mt-3 flex flex-col gap-1">
          <span className="text-sm font-medium text-text-primary">{TESTI.MOTIVO}</span>
          <textarea
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            maxLength={MODIFICHE_TIMBRATURE.MOTIVO_MAX_CARATTERI}
            disabled={invioInCorso}
            rows={2}
            placeholder={TESTI.MOTIVO_PLACEHOLDER}
            className="w-full rounded-md border border-border bg-bg-card px-3 py-2 text-sm text-text-primary outline-none placeholder:text-text-subtle focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 disabled:cursor-not-allowed disabled:bg-bg-subtle"
          />
        </label>
        <p className="mt-2 text-xs text-text-muted">{TESTI.AVVISO_DIPENDENTE}</p>

        <div className="mt-5 flex justify-end gap-3">
          <Button variant="secondary" size="sm" disabled={invioInCorso} onClick={onChiudi}>
            {TESTI.ANNULLA}
          </Button>
          <Button
            size="sm"
            loading={invioInCorso}
            disabled={!motivoValido || !data || !ora}
            onClick={() => void handleSalva()}
          >
            {TESTI.SALVA}
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
}
