-- TASK 1 — Firma su pagina dedicata + macchina a stati
-- ============================================================
-- Aggiunge colonne stato + timestamp firma/invio e trigger lock
-- Macchina a stati: bozza → firmato → inviato

-- 1. Colonne stato e timestamp
ALTER TABLE public.rapporti_lavoro
  ADD COLUMN stato TEXT NOT NULL DEFAULT 'bozza'
    CHECK (stato IN ('bozza', 'firmato', 'inviato')),
  ADD COLUMN firmato_il TIMESTAMPTZ,
  ADD COLUMN inviato_il TIMESTAMPTZ;

-- 2. Trigger: blocca modifica se stato = 'firmato' o 'inviato'
--    Eccezione: transizione firmato → inviato (solo cambio stato)
CREATE OR REPLACE FUNCTION public.blocca_rapporto_firmato()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.stato IN ('firmato', 'inviato') THEN
    -- Permetti solo: firmato → inviato senza altre modifiche
    IF OLD.stato = 'firmato'
       AND NEW.stato = 'inviato'
       AND NEW.firmato_il IS NOT DISTINCT FROM OLD.firmato_il
       AND NEW.azienda_id IS NOT DISTINCT FROM OLD.azienda_id
       AND NEW.user_id IS NOT DISTINCT FROM OLD.user_id
       AND NEW.cantiere_id IS NOT DISTINCT FROM OLD.cantiere_id
       AND NEW.cliente_id IS NOT DISTINCT FROM OLD.cliente_id
       AND NEW.firma_path IS NOT DISTINCT FROM OLD.firma_path
    THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'Rapporto % non modificabile: stato %', OLD.id, OLD.stato;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_lock_rapporto_update
  BEFORE UPDATE ON public.rapporti_lavoro
  FOR EACH ROW EXECUTE FUNCTION public.blocca_rapporto_firmato();

-- 3. Trigger DELETE: nega delete se stato firmato/inviato
CREATE OR REPLACE FUNCTION public.blocca_delete_rapporto_firmato()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.stato IN ('firmato', 'inviato') THEN
    RAISE EXCEPTION 'Rapporto % non modificabile (DELETE): stato %', OLD.id, OLD.stato;
  END IF;
  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_lock_rapporto_delete
  BEFORE DELETE ON public.rapporti_lavoro
  FOR EACH ROW EXECUTE FUNCTION public.blocca_delete_rapporto_firmato();

-- 4. Trigger su tabelle figlie (lavori extra): blocca modifica se rapporto firmato
-- (Rimandato ai task successivi quando le tabelle figlie saranno aggiunte)
