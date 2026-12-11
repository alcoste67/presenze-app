"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import {
  AGGIUNTE_TIMBRATURE_TESTI,
  MODIFICHE_TIMBRATURE,
  MODIFICHE_TIMBRATURE_TESTI,
} from "@/constants/modificheTimbrature";
import { TIMBRATURE } from "@/constants/stati";
import { dataRomaOggi, inizioPeriodoModificabile } from "@/lib/timezoneRoma";
import { ConfermaRichiestaError, getMessaggioErrore } from "@/lib/errors";
import { aggiungiTimbraturaAdmin } from "@/services/timbrature/modificheTimbrature";
import type { TipoTimbraturaAggiungibile } from "@/types/modificheTimbrature";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";

export type DipendenteOpzione = { id: string; etichetta: string };

type Props = {
  dipendenti: DipendenteOpzione[];
  dipendenteIdIniziale: string | null;
  onChiudi: () => void;
  onSalvata: () => void;
};

const TESTI = AGGIUNTE_TIMBRATURE_TESTI.DIALOG;

// Nell'ordine della giornata, con le stesse etichette dei bottoni di timbratura.
const TIPI: { valore: TipoTimbraturaAggiungibile; etichetta: string }[] = [
  { valore: TIMBRATURE.ENTRATA, etichetta: "Entrata" },
  { valore: TIMBRATURE.PAUSA, etichetta: "Inizio pausa" },
  { valore: TIMBRATURE.RIENTRO, etichetta: "Fine pausa" },
  { valore: TIMBRATURE.USCITA, etichetta: "Uscita" },
];

export function AggiungiTimbraturaDialog({ dipendenti, dipendenteIdIniziale, onChiudi, onSalvata }: Props) {
  const toast = useToast();
  const [dipendenteId, setDipendenteId] = useState(dipendenteIdIniziale ?? "");
  const [tipo, setTipo] = useState<TipoTimbraturaAggiungibile>(TIMBRATURE.ENTRATA);
  const [data, setData] = useState(() => dataRomaOggi());
  const [ora, setOra] = useState("");
  const [motivo, setMotivo] = useState("");
  const [invioInCorso, setInvioInCorso] = useState(false);
  // Giorno coperto da una richiesta di assenza: messaggio da confermare.
  const [richiestaDaConfermare, setRichiestaDaConfermare] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !invioInCorso) onChiudi();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [invioInCorso, onChiudi]);

  const motivoValido = motivo.trim().length >= MODIFICHE_TIMBRATURE.MOTIVO_MIN_CARATTERI;

  const handleSalva = async (confermaRichiesta = false) => {
    if (!dipendenteId) {
      toast.error(AGGIUNTE_TIMBRATURE_TESTI.ERRORI.DIPENDENTE_OBBLIGATORIO);
      return;
    }
    if (!motivoValido) {
      toast.error(MODIFICHE_TIMBRATURE_TESTI.ERRORI.MOTIVO_OBBLIGATORIO);
      return;
    }
    try {
      setInvioInCorso(true);
      await aggiungiTimbraturaAdmin({ dipendenteId, tipo, data, ora, motivo: motivo.trim(), confermaRichiesta });
      toast.success(TESTI.SALVATA);
      onSalvata();
    } catch (error: unknown) {
      if (error instanceof ConfermaRichiestaError) {
        setRichiestaDaConfermare(error.message);
        return;
      }
      toast.error(getMessaggioErrore(error, MODIFICHE_TIMBRATURE_TESTI.ERRORI.GENERICO));
    } finally {
      setInvioInCorso(false);
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="aggiungi-timbratura-titolo"
      className="fixed inset-0 z-50 flex items-center justify-center bg-text-primary/60 p-4 backdrop-blur-sm"
      onClick={() => !invioInCorso && onChiudi()}
    >
      <div
        className="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-lg border border-border bg-bg-card p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="aggiungi-timbratura-titolo" className="font-heading text-lg font-medium text-text-primary">
          {TESTI.TITOLO}
        </h2>

        <div className="mt-4 grid gap-3">
          <Select
            label={TESTI.DIPENDENTE}
            value={dipendenteId}
            onChange={(e) => {
              setDipendenteId(e.target.value);
              setRichiestaDaConfermare(null);
            }}
            disabled={invioInCorso}
          >
            <option value="">{TESTI.DIPENDENTE_PLACEHOLDER}</option>
            {dipendenti.map((d) => (
              <option key={d.id} value={d.id}>
                {d.etichetta}
              </option>
            ))}
          </Select>
          <Select
            label={TESTI.TIPO}
            value={tipo}
            onChange={(e) => setTipo(e.target.value as TipoTimbraturaAggiungibile)}
            disabled={invioInCorso}
          >
            {TIPI.map((t) => (
              <option key={t.valore} value={t.valore}>
                {t.etichetta}
              </option>
            ))}
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label={TESTI.DATA}
              type="date"
              value={data}
              min={inizioPeriodoModificabile()}
              max={dataRomaOggi()}
              onChange={(e) => {
                setData(e.target.value);
                setRichiestaDaConfermare(null);
              }}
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
        <p className="mt-2 text-xs text-text-muted">{TESTI.AVVISO_SEQUENZA}</p>
        <p className="mt-1 text-xs text-text-muted">{TESTI.AVVISO_DIPENDENTE}</p>

        {richiestaDaConfermare ? (
          <div className="mt-5 rounded-md border border-warning-500/40 bg-warning-50 p-3">
            <p className="text-sm text-text-primary">{richiestaDaConfermare}</p>
            <div className="mt-3 flex justify-end gap-3">
              <Button
                variant="secondary"
                size="sm"
                disabled={invioInCorso}
                onClick={() => setRichiestaDaConfermare(null)}
              >
                {TESTI.ANNULLA}
              </Button>
              <Button size="sm" loading={invioInCorso} onClick={() => void handleSalva(true)}>
                {TESTI.REGISTRA_COMUNQUE}
              </Button>
            </div>
          </div>
        ) : (
          <div className="mt-5 flex justify-end gap-3">
            <Button variant="secondary" size="sm" disabled={invioInCorso} onClick={onChiudi}>
              {TESTI.ANNULLA}
            </Button>
            <Button
              size="sm"
              loading={invioInCorso}
              disabled={!dipendenteId || !motivoValido || !data || !ora}
              onClick={() => void handleSalva()}
            >
              {TESTI.SALVA}
            </Button>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
