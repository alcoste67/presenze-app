"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Home } from "lucide-react";

import { ASSENZE_TESTI } from "@/constants/assenze";
import { APP_ROUTES } from "@/constants/routes";
import { getMessaggioErrore } from "@/lib/errors";
import { fetchRichiesteAssenza } from "@/services/assenze/fetchRichiesteAssenza";
import { aggiornaStatoRichiestaClient } from "@/services/assenze/salvaRichiestaAssenza";
import type { RichiestaAssenza } from "@/types/assenze";

import { RichiesteAssenzaInAttesa } from "@/components/assenze/RichiesteAssenzaInAttesa";
import { AppHeader } from "@/components/ui/AppHeader";
import { Card } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";

const MESSAGGI = {
  APPROVATA: ASSENZE_TESTI.MESSAGGI.APPROVATA,
  RIFIUTATA: ASSENZE_TESTI.MESSAGGI.RIFIUTATA,
};

export default function ApprovazioniAssenzePage() {
  const toast = useToast();
  const [richieste, setRichieste] = useState<RichiestaAssenza[]>([]);
  const [puoApprovare, setPuoApprovare] = useState(true);
  const [loading, setLoading] = useState(true);
  const [azioneRichiestaId, setAzioneRichiestaId] = useState<string | null>(null);

  const carica = async () => {
    const risposta = await fetchRichiesteAssenza({ stato: "IN_ATTESA" });
    setPuoApprovare(risposta.puoApprovare);
    setRichieste(risposta.puoApprovare ? risposta.richieste : []);
  };

  useEffect(() => {
    let attivo = true;
    const init = async () => {
      try {
        const risposta = await fetchRichiesteAssenza({ stato: "IN_ATTESA" });
        if (!attivo) return;
        setPuoApprovare(risposta.puoApprovare);
        setRichieste(risposta.puoApprovare ? risposta.richieste : []);
      } catch (error: unknown) {
        if (attivo) toast.error(getMessaggioErrore(error, ASSENZE_TESTI.ERRORI.GENERICO));
      } finally {
        if (attivo) setLoading(false);
      }
    };
    void init();
    return () => {
      attivo = false;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const gestisci = async (id: string, stato: "APPROVATA" | "RIFIUTATA") => {
    try {
      setAzioneRichiestaId(id);
      await aggiornaStatoRichiestaClient(id, stato);
      toast.success(MESSAGGI[stato]);
      await carica();
    } catch (error: unknown) {
      toast.error(getMessaggioErrore(error, ASSENZE_TESTI.ERRORI.AGGIORNAMENTO));
    } finally {
      setAzioneRichiestaId(null);
    }
  };

  return (
    <div className="min-h-dvh bg-bg-base">
      <AppHeader />

      <main className="mx-auto max-w-[800px] px-5 py-6">
        <nav aria-label="breadcrumb" className="mb-5 flex items-center gap-1.5 text-sm text-text-muted">
          <Link href={APP_ROUTES.HOME} className="hover:text-text-primary transition-colors duration-150">
            <Home className="h-4 w-4" />
          </Link>
          <span>/</span>
          <Link href={APP_ROUTES.BACKOFFICE} className="hover:text-text-primary transition-colors duration-150">
            Backoffice
          </Link>
          <span>/</span>
          <span className="font-medium text-text-primary">{ASSENZE_TESTI.APPROVAZIONI_TITOLO}</span>
        </nav>

        <h1 className="font-heading text-2xl font-medium text-text-primary">{ASSENZE_TESTI.APPROVAZIONI_TITOLO}</h1>
        <p className="mt-1 text-sm text-text-muted">{ASSENZE_TESTI.APPROVAZIONI_DESCRIZIONE}</p>

        <Card className="mt-5 p-5">
          <h2 className="mb-3 font-heading text-lg font-medium text-text-primary">
            {ASSENZE_TESTI.RICHIESTE_IN_ATTESA}
          </h2>
          {loading ? (
            <p className="text-sm text-text-muted">{ASSENZE_TESTI.CARICAMENTO}</p>
          ) : !puoApprovare ? (
            <p className="text-sm text-text-muted">{ASSENZE_TESTI.APPROVAZIONI_SOLO_ADMIN}</p>
          ) : (
            <RichiesteAssenzaInAttesa
              richieste={richieste}
              azioneRichiestaId={azioneRichiestaId}
              onGestisci={(id, stato) => void gestisci(id, stato)}
            />
          )}
        </Card>
      </main>
    </div>
  );
}
