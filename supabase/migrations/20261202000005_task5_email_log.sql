-- TASK 5 — Tasto "Invia": PDF via email (Resend) + log invii
-- ============================================================

-- 1. Log invii email: traccia consegna PDF e riceventi
CREATE TABLE public.email_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  azienda_id UUID NOT NULL,
  rapporto_id UUID NOT NULL REFERENCES public.rapporti_lavoro(id),
  destinatari TEXT NOT NULL, -- JSON o CSV: cliente, admin, operaio
  esito TEXT NOT NULL CHECK (esito IN ('success', 'failed', 'pending')),
  message_id TEXT, -- ID Resend per tracking
  errore_messaggio TEXT, -- Se fallito, motivo
  inviato_il TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.email_log ENABLE ROW LEVEL SECURITY;

-- Policy RESTRICTIVE: isolamento tenant
CREATE POLICY email_log_tenant_isolation ON public.email_log
  AS RESTRICTIVE TO authenticated
  USING (azienda_id = public.current_azienda_id())
  WITH CHECK (azienda_id = public.current_azienda_id());

-- Policy SELECT: admin
CREATE POLICY email_log_select ON public.email_log
  FOR SELECT TO authenticated
  USING (public.current_is_admin());

-- Policy INSERT: server-side API route (nessun INSERT diretto da app)
-- (Implementato via API route con service key)

-- 2. Storage bucket per PDF archiviati (già creato manualmente su Supabase)
-- Path: rapporti-pdf/{azienda_id}/{rapporto_id}/{timestamp}.pdf
-- Policy: lettura solo admin/creatore, nessuna modifica/delete

-- 3. Colonna storage_path_pdf su rapporti_lavoro (per referenza)
ALTER TABLE public.rapporti_lavoro
  ADD COLUMN pdf_storage_path TEXT; -- Path del PDF archiviato
