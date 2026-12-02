-- Tabella base rapporti_lavoro (prerequisito per TASK 1-5)
-- ============================================================

CREATE TABLE public.rapporti_lavoro (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  azienda_id UUID NOT NULL,
  user_id UUID NOT NULL REFERENCES public.profiles(id),
  cantiere_id UUID NOT NULL REFERENCES public.cantieri(id),
  cliente_id UUID, -- Rimandato TASK 2
  data_rapporto DATE NOT NULL DEFAULT CURRENT_DATE,
  firma_path TEXT, -- Path nel Storage della firma digitale
  creato_il TIMESTAMPTZ NOT NULL DEFAULT now(),
  aggiornato_il TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.rapporti_lavoro ENABLE ROW LEVEL SECURITY;

-- Policy RESTRICTIVE: isolamento tenant
CREATE POLICY rapporti_lavoro_tenant_isolation ON public.rapporti_lavoro
  AS RESTRICTIVE TO authenticated
  USING (azienda_id = public.current_azienda_id())
  WITH CHECK (azienda_id = public.current_azienda_id());

-- Policy SELECT: tutti autenticati dentro il tenant
CREATE POLICY rapporti_lavoro_select ON public.rapporti_lavoro
  FOR SELECT TO authenticated USING (true);

-- Policy INSERT: responsabili e admin
CREATE POLICY rapporti_lavoro_insert ON public.rapporti_lavoro
  FOR INSERT TO authenticated
  WITH CHECK (public.current_is_admin() OR public.current_is_responsabile());

-- Policy UPDATE: creatore o admin possono aggiornare (fino a firma)
CREATE POLICY rapporti_lavoro_update ON public.rapporti_lavoro
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.current_is_admin())
  WITH CHECK (user_id = auth.uid() OR public.current_is_admin());

-- Policy DELETE: solo admin
CREATE POLICY rapporti_lavoro_delete ON public.rapporti_lavoro
  FOR DELETE TO authenticated USING (public.current_is_admin());
