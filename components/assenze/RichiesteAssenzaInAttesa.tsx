"use client";

import { ASSENZE_TESTI, LABEL_TIPO_ASSENZA } from "@/constants/assenze";
import type { RichiestaAssenza } from "@/types/assenze";
import { Button } from "@/components/ui/Button";

type Props = {
  richieste: RichiestaAssenza[];
  azioneRichiestaId: string | null;
  onGestisci: (id: string, stato: "APPROVATA" | "RIFIUTATA") => void;
};

function formattaGiorno(data: string) {
  const testo = new Intl.DateTimeFormat("it-IT", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  }).format(new Date(`${data}T00:00:00`));
  return testo.charAt(0).toUpperCase() + testo.slice(1);
}

/** Elenco delle richieste ferie/permesso in attesa con Approva/Rifiuta (Calendario e pagina Approvazioni). */
export function RichiesteAssenzaInAttesa({ richieste, azioneRichiestaId, onGestisci }: Props) {
  if (richieste.length === 0) {
    return <p className="text-sm text-text-muted">{ASSENZE_TESTI.NESSUNA_RICHIESTA_IN_ATTESA}</p>;
  }

  return (
    <div className="flex flex-col gap-2">
      {richieste.map((r) => (
        <div
          key={r.id}
          className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-3"
        >
          <div className="min-w-0">
            <p className="text-sm font-medium text-text-primary">
              {LABEL_TIPO_ASSENZA[r.tipo]} — {r.dipendenteNome}
            </p>
            <p className="text-xs text-text-muted">
              {r.dataInizio === r.dataFine
                ? formattaGiorno(r.dataInizio)
                : `${formattaGiorno(r.dataInizio)} → ${formattaGiorno(r.dataFine)}`}
              {!r.giornataIntera && ` · ${r.ore}h`}
              {r.nota && ` · ${r.nota}`}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button size="sm" loading={azioneRichiestaId === r.id} onClick={() => onGestisci(r.id, "APPROVATA")}>
              {ASSENZE_TESTI.APPROVA}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={azioneRichiestaId === r.id}
              onClick={() => onGestisci(r.id, "RIFIUTATA")}
            >
              {ASSENZE_TESTI.RIFIUTA}
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}
