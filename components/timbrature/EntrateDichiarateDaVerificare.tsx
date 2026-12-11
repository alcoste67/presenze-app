"use client";

import { useEffect, useState } from "react";
import { ShieldAlert } from "lucide-react";

import { MODIFICHE_TIMBRATURE_TESTI } from "@/constants/modificheTimbrature";
import { getMessaggioErrore } from "@/lib/errors";
import { fetchEntrateDichiarate, verificaEntrataDichiarata } from "@/services/timbrature/modificheTimbrature";
import type { EntrataDichiarata } from "@/types/modificheTimbrature";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";

type Props = {
  // Cambia valore per ricaricare l'elenco (es. dopo una modifica di orario).
  versione: number;
  onModifica: (entrata: EntrataDichiarata) => void;
  onVerificata: () => void;
};

const TESTI = MODIFICHE_TIMBRATURE_TESTI.DICHIARATE;

const formattaDataOra = new Intl.DateTimeFormat("it-IT", {
  timeZone: "Europe/Rome",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function EntrateDichiarateDaVerificare({ versione, onModifica, onVerificata }: Props) {
  const toast = useToast();
  const [entrate, setEntrate] = useState<EntrataDichiarata[]>([]);
  const [idInVerifica, setIdInVerifica] = useState<string | null>(null);

  useEffect(() => {
    let attivo = true;
    fetchEntrateDichiarate()
      .then((lista) => {
        if (attivo) setEntrate(lista);
      })
      .catch((error: unknown) => {
        if (attivo) toast.error(getMessaggioErrore(error, MODIFICHE_TIMBRATURE_TESTI.ERRORI.CARICAMENTO));
      });
    return () => {
      attivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [versione]);

  const handleConferma = async (entrata: EntrataDichiarata) => {
    try {
      setIdInVerifica(entrata.id);
      await verificaEntrataDichiarata(entrata.id);
      setEntrate((precedenti) => precedenti.filter((e) => e.id !== entrata.id));
      toast.success(TESTI.CONFERMATA);
      onVerificata();
    } catch (error: unknown) {
      toast.error(getMessaggioErrore(error, MODIFICHE_TIMBRATURE_TESTI.ERRORI.GENERICO));
    } finally {
      setIdInVerifica(null);
    }
  };

  if (entrate.length === 0) return null;

  return (
    <Card className="mt-6 p-5 border-warning-500/50 bg-warning-50 print:hidden">
      <div className="flex items-start gap-3">
        <ShieldAlert className="h-5 w-5 shrink-0 text-warning-500" />
        <div className="min-w-0 flex-1">
          <h2 className="font-heading text-lg font-medium text-text-primary">
            {TESTI.TITOLO} ({entrate.length})
          </h2>
          <p className="mt-1 text-xs text-text-muted">{TESTI.DESCRIZIONE}</p>

          <ul className="mt-3 flex flex-col gap-2">
            {entrate.map((entrata) => (
              <li key={entrata.id} className="rounded-md border border-border bg-bg-card p-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-text-primary">{entrata.dipendente}</p>
                    <p className="text-xs text-text-muted">
                      {entrata.tipo === "RIENTRO" ? TESTI.FINE_PAUSA_DICHIARATA : TESTI.ORARIO_DICHIARATO}:{" "}
                      {formattaDataOra.format(new Date(entrata.orarioAttuale))}
                    </p>
                    {entrata.dichiarazioneResaIl && (
                      <p className="text-xs text-text-muted">
                        {TESTI.DICHIARAZIONE_RESA} {formattaDataOra.format(new Date(entrata.dichiarazioneResaIl))}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={idInVerifica !== null}
                      onClick={() => onModifica(entrata)}
                    >
                      {TESTI.MODIFICA}
                    </Button>
                    <Button
                      size="sm"
                      loading={idInVerifica === entrata.id}
                      disabled={idInVerifica !== null && idInVerifica !== entrata.id}
                      onClick={() => void handleConferma(entrata)}
                    >
                      {TESTI.CONFERMA}
                    </Button>
                  </div>
                </div>
                {entrata.testo && (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs font-medium text-brand-500">{TESTI.MOSTRA_TESTO}</summary>
                    <p className="mt-1 text-xs leading-relaxed text-text-primary">{entrata.testo}</p>
                  </details>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Card>
  );
}
