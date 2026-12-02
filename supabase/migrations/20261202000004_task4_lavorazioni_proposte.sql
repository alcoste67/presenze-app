-- TASK 4 — Lavorazioni proposte + lavori extra nel rapporto
-- ============================================================

-- 1. Colonna stato su lavorazioni (proposta, approvata, rifiutata)
ALTER TABLE public.lavorazioni
  ADD COLUMN stato TEXT NOT NULL DEFAULT 'approvata'
    CHECK (stato IN ('approvata', 'proposta', 'rifiutata')),
  ADD COLUMN proposta_da UUID REFERENCES public.profiles(id),
  ADD COLUMN nota_proposta TEXT,
  ADD COLUMN approvata_da UUID REFERENCES public.profiles(id),
  ADD COLUMN approvata_il TIMESTAMPTZ;

-- 2. Tabella lavori extra: righe libere nel rapporto (non legate al catalogo)
CREATE TABLE public.rapporto_lavori_extra (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  azienda_id UUID NOT NULL,
  rapporto_id UUID NOT NULL REFERENCES public.rapporti_lavoro(id),
  descrizione TEXT NOT NULL,
  ore NUMERIC(5, 2),
  note TEXT,
  inserito_da UUID NOT NULL REFERENCES public.profiles(id),
  inserito_il TIMESTAMPTZ NOT NULL DEFAULT now(),
  aggiornato_il TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.rapporto_lavori_extra ENABLE ROW LEVEL SECURITY;

-- Policy RESTRICTIVE: isolamento tenant
CREATE POLICY rapporto_lavori_extra_tenant_isolation ON public.rapporto_lavori_extra
  AS RESTRICTIVE TO authenticated
  USING (azienda_id = public.current_azienda_id())
  WITH CHECK (azienda_id = public.current_azienda_id());

-- Policy SELECT/INSERT: responsabili e operai
CREATE POLICY rapporto_lavori_extra_select ON public.rapporto_lavori_extra
  FOR SELECT TO authenticated USING (true);

CREATE POLICY rapporto_lavori_extra_insert ON public.rapporto_lavori_extra
  FOR INSERT TO authenticated
  WITH CHECK (public.current_is_admin() OR public.current_is_responsabile());

-- Policy UPDATE/DELETE: creatore o admin, MA bloccare se rapporto firmato (trigger)
CREATE POLICY rapporto_lavori_extra_update ON public.rapporto_lavori_extra
  FOR UPDATE TO authenticated
  USING (inserito_da = auth.uid() OR public.current_is_admin());

CREATE POLICY rapporto_lavori_extra_delete ON public.rapporto_lavori_extra
  FOR DELETE TO authenticated
  USING (inserito_da = auth.uid() OR public.current_is_admin());

-- 3. Trigger: blocca UPDATE/DELETE su lavori extra se rapporto firmato
CREATE OR REPLACE FUNCTION public.blocca_modifica_lavori_extra_se_firmato()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'UPDATE' OR TG_OP = 'DELETE' THEN
    PERFORM 1 FROM public.rapporti_lavoro
    WHERE id = CASE WHEN TG_OP = 'UPDATE' THEN NEW.rapporto_id ELSE OLD.rapporto_id END
      AND stato IN ('firmato', 'inviato');

    IF FOUND THEN
      RAISE EXCEPTION 'Non puoi modificare lavori extra di un rapporto firmato/inviato';
    END IF;
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_blocca_lavori_extra_firmato
  BEFORE UPDATE OR DELETE ON public.rapporto_lavori_extra
  FOR EACH ROW EXECUTE FUNCTION public.blocca_modifica_lavori_extra_se_firmato();
