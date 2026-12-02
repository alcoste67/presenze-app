-- TASK 2 — Anagrafica clienti + campo cliente su rapporti e cantieri
-- ============================================================

CREATE TABLE public.clienti (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  azienda_id UUID NOT NULL,
  ragione_sociale TEXT NOT NULL,
  email TEXT,
  telefono TEXT,
  indirizzo TEXT,
  note TEXT,
  creato_da UUID REFERENCES public.profiles(id),
  creato_il TIMESTAMPTZ NOT NULL DEFAULT now(),
  aggiornato_il TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.clienti ENABLE ROW LEVEL SECURITY;

-- Policy RESTRICTIVE: isolamento tenant
CREATE POLICY clienti_tenant_isolation ON public.clienti
  AS RESTRICTIVE TO authenticated
  USING (azienda_id = public.current_azienda_id())
  WITH CHECK (azienda_id = public.current_azienda_id());

-- Policy SELECT: tutti autenticati
CREATE POLICY clienti_select ON public.clienti
  FOR SELECT TO authenticated USING (true);

-- Policy INSERT/UPDATE: responsabili e admin
CREATE POLICY clienti_insert ON public.clienti
  FOR INSERT TO authenticated
  WITH CHECK (public.current_is_admin() OR public.current_is_responsabile());

CREATE POLICY clienti_update ON public.clienti
  FOR UPDATE TO authenticated
  USING (public.current_is_admin() OR public.current_is_responsabile())
  WITH CHECK (public.current_is_admin() OR public.current_is_responsabile());

-- Policy DELETE: solo admin
CREATE POLICY clienti_delete ON public.clienti
  FOR DELETE TO authenticated USING (public.current_is_admin());

-- Aggiungi colonna cliente_id a cantieri (già esiste rapporti_lavoro)
ALTER TABLE public.cantieri
  ADD COLUMN cliente_id UUID REFERENCES public.clienti(id);
