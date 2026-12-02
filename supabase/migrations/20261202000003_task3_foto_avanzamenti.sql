-- TASK 3 — Foto e note nell'avanzamento lavorazioni
-- ============================================================

CREATE TABLE public.foto_avanzamenti (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  azienda_id UUID NOT NULL,
  avanzamento_id UUID NOT NULL REFERENCES public.avanzamenti(id),
  storage_path TEXT NOT NULL,
  nota TEXT,
  caricata_da UUID NOT NULL REFERENCES public.profiles(id),
  caricata_il TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.foto_avanzamenti ENABLE ROW LEVEL SECURITY;

-- Policy RESTRICTIVE: isolamento tenant
CREATE POLICY foto_avanzamenti_tenant_isolation ON public.foto_avanzamenti
  AS RESTRICTIVE TO authenticated
  USING (azienda_id = public.current_azienda_id())
  WITH CHECK (azienda_id = public.current_azienda_id());

-- Policy SELECT/INSERT: responsabili e operai
CREATE POLICY foto_avanzamenti_select ON public.foto_avanzamenti
  FOR SELECT TO authenticated USING (true);

CREATE POLICY foto_avanzamenti_insert ON public.foto_avanzamenti
  FOR INSERT TO authenticated
  WITH CHECK (public.current_is_admin() OR public.current_is_responsabile());

-- Policy DELETE: creatore o admin
CREATE POLICY foto_avanzamenti_delete ON public.foto_avanzamenti
  FOR DELETE TO authenticated
  USING (caricata_da = auth.uid() OR public.current_is_admin());

-- Trigger: blocca modifica foto se rapporto firmato (rimandato)
-- (Implementare quando il join tra foto e rapporto è chiaro)
