"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CalendarCheck } from "lucide-react";

import { ASSENZE_TESTI } from "@/constants/assenze";
import { APP_ROUTES } from "@/constants/routes";
import { fetchRichiesteAssenza } from "@/services/assenze/fetchRichiesteAssenza";

/** Riquadro della home back-office (sezione admin) con il numero di richieste in attesa. */
export function CardApprovazioniAssenze() {
  const [numero, setNumero] = useState<number | null>(null);

  useEffect(() => {
    let attivo = true;
    fetchRichiesteAssenza({ stato: "IN_ATTESA" })
      .then((risposta) => {
        if (attivo) setNumero(risposta.puoApprovare ? risposta.richieste.length : 0);
      })
      .catch(() => {
        if (attivo) setNumero(null);
      });
    return () => {
      attivo = false;
    };
  }, []);

  const descrizione =
    numero === null
      ? ASSENZE_TESTI.RICHIESTE_IN_ATTESA
      : numero === 0
        ? ASSENZE_TESTI.APPROVAZIONI_CARD_NESSUNA
        : numero === 1
          ? ASSENZE_TESTI.APPROVAZIONI_CARD_UNA
          : `${numero} ${ASSENZE_TESTI.APPROVAZIONI_CARD_PIU}`;

  return (
    <Link
      href={APP_ROUTES.BACKOFFICE_APPROVAZIONI_ASSENZE}
      className="group flex flex-col gap-3 p-4 bg-bg-card border border-border rounded-lg transition-all duration-150 hover:border-border-strong hover:bg-bg-base hover:-translate-y-px"
    >
      <div className="flex h-9 w-9 items-center justify-center rounded-md bg-brand-50 text-brand-500">
        <CalendarCheck className="h-5 w-5" />
      </div>
      <div>
        <p className="font-heading text-[15px] font-medium text-text-primary">{ASSENZE_TESTI.APPROVAZIONI_TITOLO}</p>
        <p className={`mt-0.5 text-xs ${numero ? "font-medium text-warning-500" : "text-text-muted"}`}>{descrizione}</p>
      </div>
    </Link>
  );
}
