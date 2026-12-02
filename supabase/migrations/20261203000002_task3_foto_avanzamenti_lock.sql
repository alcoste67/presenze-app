-- TASK 3 — Trigger lock su foto_avanzamenti se rapporto firmato
-- ============================================================

-- Aggiungi colonna rapporto_id a foto_avanzamenti per il join
ALTER TABLE public.foto_avanzamenti
  ADD COLUMN rapporto_id UUID REFERENCES public.rapporti_lavoro(id);

-- Trigger: blocca UPDATE/DELETE su foto se il rapporto associato è firmato
CREATE OR REPLACE FUNCTION public.blocca_modifica_foto_se_rapporto_firmato()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'UPDATE' OR TG_OP = 'DELETE' THEN
    -- Leggi rapporto attraverso avanzamento → lavorazione_cantiere → cantiere → rapporto
    -- (Rimandato: relazione diretta rapporto_id non sempre disponibile)
    -- Per ora: blocca solo se rapporto_id è esplicitamente impostato

    IF NEW.rapporto_id IS NOT NULL OR OLD.rapporto_id IS NOT NULL THEN
      PERFORM 1 FROM public.rapporti_lavoro
      WHERE id = COALESCE(NEW.rapporto_id, OLD.rapporto_id)
        AND stato IN ('firmato', 'inviato');

      IF FOUND THEN
        RAISE EXCEPTION 'Non puoi modificare foto di un rapporto firmato/inviato';
      END IF;
    END IF;
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_blocca_foto_rapporto_firmato
  BEFORE UPDATE OR DELETE ON public.foto_avanzamenti
  FOR EACH ROW EXECUTE FUNCTION public.blocca_modifica_foto_se_rapporto_firmato();

-- Indice su rapporto_id per performance
CREATE INDEX IF NOT EXISTS idx_foto_avanzamenti_rapporto_id
  ON public.foto_avanzamenti (rapporto_id);
