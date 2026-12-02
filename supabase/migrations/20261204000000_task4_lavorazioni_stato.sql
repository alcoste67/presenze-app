-- TASK 4 — Lavorazioni proposte: aggiunge gestione stato
-- ============================================================

-- Le colonne sono già state aggiunte in TASK 1-5 migration:
-- ALTER TABLE lavorazioni ADD COLUMN stato, proposta_da, nota_proposta, approvata_da, approvata_il
-- Questa migration aggiunge indici e trigger per il flusso

-- Indice per ricerche efficienti su stato
CREATE INDEX IF NOT EXISTS idx_lavorazioni_azienda_stato
  ON public.lavorazioni (azienda_id, stato);

-- Indice per fuzzy match su nome lavorazione
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS idx_lavorazioni_nome_trgm
  ON public.lavorazioni USING gist (nome gist_trgm_ops);

-- Trigger: quando si approva una proposta, registra approvatore e timestamp
CREATE OR REPLACE FUNCTION public.registra_approvazione_lavorazione()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.stato = 'proposta' AND NEW.stato = 'approvata' THEN
    NEW.approvata_da = auth.uid();
    NEW.approvata_il = now();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_registra_approvazione_lavorazione
  BEFORE UPDATE ON public.lavorazioni
  FOR EACH ROW EXECUTE FUNCTION public.registra_approvazione_lavorazione();
