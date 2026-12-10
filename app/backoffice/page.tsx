"use client";

import { type ReactNode, useEffect, useState } from "react";
import Link from "next/link";
import {
  BarChart2,
  BarChart3,
  BookOpen,
  Calculator,
  CalendarDays,
  CalendarRange,
  ClipboardCheck,
  ClipboardList,
  Contact,
  Handshake,
  FileText,
  Home,
  ListCheck,
  Car,
  MapPin,
  Receipt,
  ShieldAlert,
  Sun,
  Table2,
  Tags,
  Users,
} from "lucide-react";

import { COMMESSA_TESTI } from "@/constants/commessa";
import { LAVORAZIONI_TESTI } from "@/constants/lavorazioni";
import { MACCHINARI_TESTI } from "@/constants/macchinari";
import { PIANIFICAZIONI_TESTI } from "@/constants/pianificazioni";
import { PRODUTTIVITA_TESTI } from "@/constants/produttivita";
import { CHECKLIST_WALLBOX_TESTI } from "@/constants/checklistWallbox";
import { CHECKLIST_FOTOVOLTAICO_TESTI } from "@/constants/checklistFotovoltaico";
import { MODULI_FOTOVOLTAICI_TESTI } from "@/constants/moduliFotovoltaici";
import { ORDINI_LAVORO_TESTI } from "@/constants/ordiniLavoro";
import { MODULI_BACKOFFICE } from "@/constants/moduliBackoffice";
import { NOTE_SPESE_TESTI } from "@/constants/noteSpese";
import { RAPPORTI_INTERVENTO_TESTI } from "@/constants/rapportiIntervento";
import { REPORT_LIBRO_PRESENZE_TESTI } from "@/constants/reportLibroPresenze";
import { REPORT_PAGHE_TESTI } from "@/constants/reportPaghe";
import { REPORT_PRESENZE_TESTI } from "@/constants/reportPresenze";
import { RIMBORSI_KM_TESTI } from "@/constants/rimborsiKm";
import { SAL_FREEZE_TESTI } from "@/constants/salFreeze";
import { APP_ROUTES } from "@/constants/routes";

import { AppHeader } from "@/components/ui/AppHeader";
import { Button } from "@/components/ui/Button";
import { CardMacchinariAdmin } from "@/components/backoffice/CardMacchinariAdmin";
import { CardApprovazioniAssenze } from "@/components/backoffice/CardApprovazioniAssenze";
import { CardControlloCostiAdmin } from "@/components/backoffice/CardControlloCostiAdmin";
import { loadUtenteAuth } from "@/services/auth/loadUtenteAuth";
import { isAdmin } from "@/services/dipendenti/isAdmin";
import { checkPlatformAdmin } from "@/services/platformAdmin/checkPlatformAdmin";
import { checkAccessoWallbox } from "@/services/checklistWallbox/checkAccessoWallbox";
import { checkAccessoFotovoltaico } from "@/services/checklistFotovoltaico/checkAccessoFotovoltaico";
import { fetchModuliAbilitati } from "@/services/moduliBackoffice/fetchModuliAbilitati";

function ModuloCard({
  href,
  icon,
  nome,
  descrizione,
}: {
  href: string;
  icon: ReactNode;
  nome: string;
  descrizione: string;
}) {
  return (
    <Link
      href={href}
      className="group flex flex-col gap-3 p-4 bg-bg-card border border-border rounded-lg transition-all duration-150 hover:border-border-strong hover:bg-bg-base hover:-translate-y-px"
    >
      <div className="flex h-9 w-9 items-center justify-center rounded-md bg-brand-50 text-brand-500">
        {icon}
      </div>
      <div>
        <p className="font-heading text-[15px] font-medium text-text-primary">{nome}</p>
        <p className="mt-0.5 text-xs text-text-muted">{descrizione}</p>
      </div>
    </Link>
  );
}

export default function BackofficePage() {
  const [platformAdmin, setPlatformAdmin] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [wallboxVisibile, setWallboxVisibile] = useState(false);
  const [fotovoltaicoVisibile, setFotovoltaicoVisibile] = useState(false);
  const [moduli, setModuli] = useState<Set<string>>(
    new Set(Object.values(MODULI_BACKOFFICE))
  );
  const [loadingRuolo, setLoadingRuolo] = useState(true);

  useEffect(() => {
    const controlla = async () => {
      try {
        const user = await loadUtenteAuth();
        if (!user?.email) return;
        const [adminOk, superadminOk, wallboxOk, fotovoltaicoOk, moduliAbilitati] = await Promise.all([
          isAdmin(user.email),
          checkPlatformAdmin(),
          checkAccessoWallbox(user.id),
          checkAccessoFotovoltaico(user.id),
          fetchModuliAbilitati(),
        ]);
        setAdmin(adminOk);
        setPlatformAdmin(superadminOk);
        setWallboxVisibile(wallboxOk);
        setFotovoltaicoVisibile(fotovoltaicoOk);
        setModuli(moduliAbilitati);
      } catch {
        // silently ignore — user simply won't see the sections
      } finally {
        setLoadingRuolo(false);
      }
    };
    void controlla();
  }, []);

  return (
    <div className="min-h-dvh bg-bg-base">
      <AppHeader
        actions={
          <Link href={APP_ROUTES.HOME}>
            <Button variant="secondary" size="sm">
              {RAPPORTI_INTERVENTO_TESTI.TIMBRATURE}
            </Button>
          </Link>
        }
      />

      <main className="mx-auto max-w-[1000px] px-6 py-6">
        {/* Breadcrumb */}
        <nav
          aria-label="breadcrumb"
          className="mb-6 flex items-center gap-1.5 text-sm text-text-muted"
        >
          <Link
            href={APP_ROUTES.HOME}
            className="hover:text-text-primary transition-colors duration-150"
          >
            <Home className="h-4 w-4" />
          </Link>
          <span>/</span>
          <span className="font-medium text-text-primary">
            {PRODUTTIVITA_TESTI.BACKOFFICE}
          </span>
        </nav>

        {/* Titolo */}
        <div className="mb-8">
          <h1 className="font-heading text-[28px] font-medium text-text-primary">
            {PRODUTTIVITA_TESTI.BACKOFFICE}
          </h1>
          <p className="mt-1.5 text-sm text-text-muted">
            Gestione anagrafiche, lavorazioni, SAL e reportistica
          </p>
        </div>

        {/* ── Vista responsabile: solo moduli operativi ── */}
        {!loadingRuolo && !admin && (
          <div className="flex flex-col gap-8">
            <section>
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-text-muted">
                Operatività
              </h2>
              <div className="grid [grid-template-columns:repeat(auto-fill,minmax(220px,1fr))] gap-3">
                {moduli.has(MODULI_BACKOFFICE.RAPPORTI_INTERVENTO) && (
                  <ModuloCard
                    href="/backoffice/rapporti-intervento"
                    icon={<ClipboardList className="h-5 w-5" />}
                    nome={RAPPORTI_INTERVENTO_TESTI.TITOLO}
                    descrizione={RAPPORTI_INTERVENTO_TESTI.CARD_DESCRIZIONE}
                  />
                )}
                {moduli.has(MODULI_BACKOFFICE.COSTI_MACCHINARI) && (
                  <ModuloCard
                    href="/backoffice/costi-macchinari"
                    icon={<Calculator className="h-5 w-5" />}
                    nome={MACCHINARI_TESTI.TITOLO}
                    descrizione={MACCHINARI_TESTI.CARD_DESCRIZIONE}
                  />
                )}
                {moduli.has(MODULI_BACKOFFICE.CALENDARIO) && (
                  <ModuloCard
                    href={APP_ROUTES.BACKOFFICE_CALENDARIO}
                    icon={<CalendarDays className="h-5 w-5" />}
                    nome={PIANIFICAZIONI_TESTI.TITOLO}
                    descrizione={PIANIFICAZIONI_TESTI.CARD_DESCRIZIONE}
                  />
                )}
              </div>
            </section>

            {wallboxVisibile && (
              <section>
                <h2 className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-text-muted">
                  <Car className="h-3.5 w-3.5" /> Wallbox
                </h2>
                <div className="grid [grid-template-columns:repeat(auto-fill,minmax(220px,1fr))] gap-3">
                  <ModuloCard
                    href="/backoffice/checklist-wallbox"
                    icon={<FileText className="h-5 w-5" />}
                    nome={CHECKLIST_WALLBOX_TESTI.TITOLO}
                    descrizione={CHECKLIST_WALLBOX_TESTI.CARD_DESCRIZIONE}
                  />
                  <ModuloCard
                    href="/backoffice/ordini-lavoro"
                    icon={<ClipboardCheck className="h-5 w-5" />}
                    nome={ORDINI_LAVORO_TESTI.TITOLO}
                    descrizione={ORDINI_LAVORO_TESTI.CARD_DESCRIZIONE}
                  />
                </div>
              </section>
            )}

            {fotovoltaicoVisibile && (
              <section>
                <h2 className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-text-muted">
                  <Sun className="h-3.5 w-3.5" /> Fotovoltaico
                </h2>
                <div className="grid [grid-template-columns:repeat(auto-fill,minmax(220px,1fr))] gap-3">
                  <ModuloCard
                    href={APP_ROUTES.BACKOFFICE_CHECKLIST_FOTOVOLTAICO}
                    icon={<FileText className="h-5 w-5" />}
                    nome={CHECKLIST_FOTOVOLTAICO_TESTI.TITOLO}
                    descrizione={CHECKLIST_FOTOVOLTAICO_TESTI.CARD_DESCRIZIONE}
                  />
                </div>
              </section>
            )}
          </div>
        )}

        {admin && (
        <div className="flex flex-col gap-8">
          {/* ── Sezione 1: Anagrafiche ── */}
          <section>
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-text-muted">
              Anagrafiche
            </h2>
            <div className="grid [grid-template-columns:repeat(auto-fill,minmax(220px,1fr))] gap-3">
              {moduli.has(MODULI_BACKOFFICE.DIPENDENTI) && (
                <ModuloCard
                  href="/backoffice/dipendenti"
                  icon={<Users className="h-5 w-5" />}
                  nome="Dipendenti"
                  descrizione="Gestione anagrafica dipendenti"
                />
              )}
              {moduli.has(MODULI_BACKOFFICE.CANTIERI) && (
                <ModuloCard
                  href="/backoffice/cantieri"
                  icon={<MapPin className="h-5 w-5" />}
                  nome="Cantieri"
                  descrizione="Gestione anagrafica cantieri"
                />
              )}
              {moduli.has(MODULI_BACKOFFICE.CLIENTI) && (
                <ModuloCard
                  href="/backoffice/clienti"
                  icon={<Contact className="h-5 w-5" />}
                  nome="Clienti"
                  descrizione="Anagrafica clienti e committenti"
                />
              )}
              {moduli.has(MODULI_BACKOFFICE.COLLABORAZIONI) && (
                <ModuloCard
                  href="/backoffice/collaborazioni"
                  icon={<Handshake className="h-5 w-5" />}
                  nome="Collaborazioni"
                  descrizione="Cantieri condivisi con altre aziende"
                />
              )}
              {moduli.has(MODULI_BACKOFFICE.MACCHINARI) && <CardMacchinariAdmin />}
            </div>
          </section>

          {/* ── Sezione 2: Operatività ── */}
          <section>
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-text-muted">
              Operatività
            </h2>
            <div className="grid [grid-template-columns:repeat(auto-fill,minmax(220px,1fr))] gap-3">
              {moduli.has(MODULI_BACKOFFICE.LAVORAZIONI) && (
                <ModuloCard
                  href="/backoffice/lavorazioni"
                  icon={<ListCheck className="h-5 w-5" />}
                  nome={LAVORAZIONI_TESTI.TITOLO}
                  descrizione={LAVORAZIONI_TESTI.CARD_DESCRIZIONE}
                />
              )}
              {moduli.has(MODULI_BACKOFFICE.CATEGORIE) && (
                <ModuloCard
                  href="/backoffice/categorie"
                  icon={<Tags className="h-5 w-5" />}
                  nome="Categorie lavorazioni"
                  descrizione="Macro-aree personalizzabili per etichettare e filtrare le lavorazioni"
                />
              )}
              {moduli.has(MODULI_BACKOFFICE.RAPPORTI_INTERVENTO) && (
                <ModuloCard
                  href="/backoffice/rapporti-intervento"
                  icon={<ClipboardList className="h-5 w-5" />}
                  nome={RAPPORTI_INTERVENTO_TESTI.TITOLO}
                  descrizione={RAPPORTI_INTERVENTO_TESTI.CARD_DESCRIZIONE}
                />
              )}
              {moduli.has(MODULI_BACKOFFICE.COMMESSA) && (
                <ModuloCard
                  href="/backoffice/commessa"
                  icon={<BarChart3 className="h-5 w-5" />}
                  nome={COMMESSA_TESTI.TITOLO}
                  descrizione={COMMESSA_TESTI.CARD_DESCRIZIONE}
                />
              )}
              {moduli.has(MODULI_BACKOFFICE.CALENDARIO) && (
                <ModuloCard
                  href={APP_ROUTES.BACKOFFICE_CALENDARIO}
                  icon={<CalendarDays className="h-5 w-5" />}
                  nome={PIANIFICAZIONI_TESTI.TITOLO}
                  descrizione={PIANIFICAZIONI_TESTI.CARD_DESCRIZIONE}
                />
              )}
              <CardApprovazioniAssenze />
            </div>
          </section>

          {/* ── Area Wallbox ── */}
          {wallboxVisibile && (
            <section>
              <h2 className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-text-muted">
                <Car className="h-3.5 w-3.5" /> Wallbox
              </h2>
              <div className="grid [grid-template-columns:repeat(auto-fill,minmax(220px,1fr))] gap-3">
                <ModuloCard
                  href="/backoffice/checklist-wallbox"
                  icon={<FileText className="h-5 w-5" />}
                  nome={CHECKLIST_WALLBOX_TESTI.TITOLO}
                  descrizione={CHECKLIST_WALLBOX_TESTI.CARD_DESCRIZIONE}
                />
                <ModuloCard
                  href="/backoffice/ordini-lavoro"
                  icon={<ClipboardCheck className="h-5 w-5" />}
                  nome={ORDINI_LAVORO_TESTI.TITOLO}
                  descrizione={ORDINI_LAVORO_TESTI.CARD_DESCRIZIONE}
                />
              </div>
            </section>
          )}

          {/* ── Area Fotovoltaico ── */}
          {fotovoltaicoVisibile && (
            <section>
              <h2 className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-text-muted">
                <Sun className="h-3.5 w-3.5" /> Fotovoltaico
              </h2>
              <div className="grid [grid-template-columns:repeat(auto-fill,minmax(220px,1fr))] gap-3">
                <ModuloCard
                  href={APP_ROUTES.BACKOFFICE_CHECKLIST_FOTOVOLTAICO}
                  icon={<FileText className="h-5 w-5" />}
                  nome={CHECKLIST_FOTOVOLTAICO_TESTI.TITOLO}
                  descrizione={CHECKLIST_FOTOVOLTAICO_TESTI.CARD_DESCRIZIONE}
                />
                <ModuloCard
                  href={APP_ROUTES.BACKOFFICE_FOTOVOLTAICO}
                  icon={<Sun className="h-5 w-5" />}
                  nome={MODULI_FOTOVOLTAICI_TESTI.ANAGRAFICA_TITOLO}
                  descrizione={MODULI_FOTOVOLTAICI_TESTI.ANAGRAFICA_CARD_DESCRIZIONE}
                />
              </div>
            </section>
          )}

          {/* ── Sezione 3: Contabilità e report ── */}
          <section>
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-text-muted">
              Contabilità e report
            </h2>
            <div className="grid [grid-template-columns:repeat(auto-fill,minmax(220px,1fr))] gap-3">
              {moduli.has(MODULI_BACKOFFICE.SAL) && (
                <ModuloCard
                  href="/backoffice/sal"
                  icon={<FileText className="h-5 w-5" />}
                  nome="SAL corrente"
                  descrizione="Avanzamento lavorazioni in tempo reale"
                />
              )}
              {moduli.has(MODULI_BACKOFFICE.SAL_FREEZE) && (
                <ModuloCard
                  href="/backoffice/sal-freeze"
                  icon={<CalendarRange className="h-5 w-5" />}
                  nome={SAL_FREEZE_TESTI.TITOLO}
                  descrizione="Consolidato periodico per export contabile multi-cantiere"
                />
              )}
              {moduli.has(MODULI_BACKOFFICE.PRODUTTIVITA) && (
                <ModuloCard
                  href="/backoffice/produttivita"
                  icon={<BarChart2 className="h-5 w-5" />}
                  nome={PRODUTTIVITA_TESTI.TITOLO}
                  descrizione={PRODUTTIVITA_TESTI.CARD_DESCRIZIONE}
                />
              )}
              {moduli.has(MODULI_BACKOFFICE.PRESENZE) && (
                <ModuloCard
                  href="/backoffice/presenze"
                  icon={<CalendarDays className="h-5 w-5" />}
                  nome={REPORT_PRESENZE_TESTI.TITOLO}
                  descrizione={REPORT_PRESENZE_TESTI.CARD_DESCRIZIONE}
                />
              )}
              {moduli.has(MODULI_BACKOFFICE.LIBRO_PRESENZE) && (
                <ModuloCard
                  href="/backoffice/libro-presenze"
                  icon={<BookOpen className="h-5 w-5" />}
                  nome={REPORT_LIBRO_PRESENZE_TESTI.TITOLO}
                  descrizione={REPORT_LIBRO_PRESENZE_TESTI.CARD_DESCRIZIONE}
                />
              )}
              {moduli.has(MODULI_BACKOFFICE.REPORT_PAGHE) && (
                <ModuloCard
                  href="/backoffice/report-paghe"
                  icon={<Table2 className="h-5 w-5" />}
                  nome={REPORT_PAGHE_TESTI.TITOLO}
                  descrizione={REPORT_PAGHE_TESTI.CARD_DESCRIZIONE}
                />
              )}
              {moduli.has(MODULI_BACKOFFICE.COSTI_MACCHINARI) && (
                <ModuloCard
                  href="/backoffice/costi-macchinari"
                  icon={<Calculator className="h-5 w-5" />}
                  nome={MACCHINARI_TESTI.TITOLO}
                  descrizione={MACCHINARI_TESTI.CARD_DESCRIZIONE}
                />
              )}
              {moduli.has(MODULI_BACKOFFICE.NOTE_SPESE) && (
                <ModuloCard
                  href={APP_ROUTES.BACKOFFICE_NOTE_SPESE}
                  icon={<Receipt className="h-5 w-5" />}
                  nome={NOTE_SPESE_TESTI.TITOLO}
                  descrizione="Approva le spese ed esporta CSV/PDF per il consulente"
                />
              )}
              {moduli.has(MODULI_BACKOFFICE.NOTE_SPESE) && (
                <ModuloCard
                  href={APP_ROUTES.BACKOFFICE_RIMBORSI_KM}
                  icon={<Car className="h-5 w-5" />}
                  nome={RIMBORSI_KM_TESTI.TITOLO}
                  descrizione={RIMBORSI_KM_TESTI.SOTTOTITOLO}
                />
              )}
              {moduli.has(MODULI_BACKOFFICE.CONTROLLO_COSTI) && <CardControlloCostiAdmin />}
            </div>
          </section>
        </div>
        )}

        {/* ── Sezione Piattaforma (solo titolare piattaforma, indipendente
             dal ruolo admin/responsabile nella singola azienda) ── */}
        {platformAdmin && (
          <section className="mt-8">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-text-muted">
              Piattaforma
            </h2>
            <div className="grid [grid-template-columns:repeat(auto-fill,minmax(220px,1fr))] gap-3">
              <ModuloCard
                href={APP_ROUTES.SUPERADMIN}
                icon={<ShieldAlert className="h-5 w-5" />}
                nome="Superadmin"
                descrizione="Gestione aziende e utenti della piattaforma"
              />
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
