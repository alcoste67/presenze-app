-- Blocco correzioni timbrature ENTRATA — Liability aziendale (v2)
-- ============================================================
-- L'orario di timbratura in entrata è immutabile: rappresenta il momento
-- ufficiale in cui il dipendente entra sotto responsabilità aziendale.
-- Nessuna correzione è consentita per motivi di compliance e liability.
-- Solo le uscite possono essere corrette.

-- 1. Aggiungi colonna è_correzione per marcare le autocorrezioni
ALTER TABLE public.timbrature
  ADD COLUMN è_correzione BOOLEAN NOT NULL DEFAULT false;

-- 2. Funzione: blocca INSERT di correzioni su entrate
CREATE OR REPLACE FUNCTION public.blocca_correzione_entrata()
RETURNS TRIGGER AS $$
BEGIN
  -- Blocca INSERT di correzioni su entrate
  IF NEW.tipo = 'ENTRATA' AND NEW.è_correzione = true THEN
    RAISE EXCEPTION 'Correzione timbratura in entrata non consentita per motivi di liability aziendale';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. Trigger su INSERT: blocca correzioni entrate
DROP TRIGGER IF EXISTS trg_blocca_correzione_entrata ON public.timbrature;
CREATE TRIGGER trg_blocca_correzione_entrata
  BEFORE INSERT ON public.timbrature
  FOR EACH ROW
  EXECUTE FUNCTION public.blocca_correzione_entrata();

-- ============================================================
-- TEST:
--   A) Try INSERT timbratura ENTRATA con è_correzione=true → error "non consentita"
--   B) INSERT timbratura ENTRATA con è_correzione=false → success
--   C) INSERT timbratura USCITA con è_correzione=true → success
--   D) INSERT timbratura USCITA con è_correzione=false → success
