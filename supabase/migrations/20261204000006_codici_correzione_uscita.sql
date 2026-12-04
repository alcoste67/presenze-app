-- Codici conferma per correzioni uscita — Workflow autorizzazione
-- ============================================================
-- Le correzioni di uscita devono essere confermate con codice temporale
-- inviato via email al dipendente per motivi di compliance/liability.
-- Codici validi 10 minuti.

CREATE TABLE public.codici_correzione_timbratura (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  azienda_id UUID NOT NULL,
  dipendente_id UUID NOT NULL REFERENCES public.dipendenti(id),
  codice TEXT NOT NULL, -- 6 digit random
  tipo TEXT NOT NULL CHECK (tipo IN ('USCITA')), -- Solo uscite per ora
  orario_dichiarato TIMESTAMPTZ NOT NULL, -- Orario della correzione richiesta
  confermato_il TIMESTAMPTZ, -- Quando è stato confermato (NULL se non confermato)
  scadenza TIMESTAMPTZ NOT NULL, -- Codice scade dopo 10 minuti
  creato_il TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (dipendente_id, tipo, orario_dichiarato) -- Una correzione per volta per dipendente
);

ALTER TABLE public.codici_correzione_timbratura ENABLE ROW LEVEL SECURITY;

-- Policy RESTRICTIVE: isolamento tenant
CREATE POLICY codici_correzione_tenant_isolation ON public.codici_correzione_timbratura
  AS RESTRICTIVE TO authenticated
  USING (azienda_id = public.current_azienda_id())
  WITH CHECK (azienda_id = public.current_azienda_id());

-- Policy SELECT: dipendente vede i propri codici
CREATE POLICY codici_correzione_select ON public.codici_correzione_timbratura
  FOR SELECT TO authenticated
  USING (dipendente_id = (SELECT id FROM public.dipendenti WHERE auth_user_id = auth.uid()));

-- Policy INSERT: server-side only (API route)
-- (nessuna policy INSERT diretta da app)

-- Policy UPDATE: server-side only (conferma)
-- (nessuna policy UPDATE diretta da app)

-- ============================================================
-- TEST:
--   A) Admin richiede correzione uscita → codice inviato
--   B) Codice valido per 10 minuti
--   C) Codice confermato → timbratura inserita
--   D) Codice scaduto → error
