-- Blocco correzioni timbrature ENTRATA — Liability aziendale
-- ============================================================
-- L'orario di timbratura in entrata è immutabile: rappresenta il momento
-- ufficiale in cui il dipendente entra sotto responsabilità aziendale.
-- Nessuna correzione è consentita per motivi di compliance e liability.
-- Solo le uscite possono essere corrette.

-- Funzione: blocca UPDATE/DELETE su timbrature di ENTRATA
CREATE OR REPLACE FUNCTION public.blocca_correzione_entrata()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.tipo = 'ENTRATA' THEN
    RAISE EXCEPTION 'Correzione timbratura in entrata non consentita per motivi di liability aziendale';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger su UPDATE: blocca modifica orario/note su entrate
DROP TRIGGER IF EXISTS trg_blocca_correzione_entrata_update ON public.timbrature;
CREATE TRIGGER trg_blocca_correzione_entrata_update
  BEFORE UPDATE ON public.timbrature
  FOR EACH ROW
  EXECUTE FUNCTION public.blocca_correzione_entrata();

-- Trigger su DELETE: blocca eliminazione entrate
DROP TRIGGER IF EXISTS trg_blocca_correzione_entrata_delete ON public.timbrature;
CREATE TRIGGER trg_blocca_correzione_entrata_delete
  BEFORE DELETE ON public.timbrature
  FOR EACH ROW
  EXECUTE FUNCTION public.blocca_correzione_entrata();

-- ============================================================
-- TEST:
--   A) Try UPDATE timbratura ENTRATA → error "non consentita"
--   B) Try DELETE timbratura ENTRATA → error "non consentita"
--   C) UPDATE timbratura USCITA → success
--   D) DELETE timbratura USCITA → success
