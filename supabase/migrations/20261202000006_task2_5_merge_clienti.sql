-- TASK 2.5 — Merge clienti doppioni (soft delete)
-- ============================================================

-- 1. Aggiungi colonna attivo a clienti
ALTER TABLE public.clienti
  ADD COLUMN attivo BOOLEAN NOT NULL DEFAULT true;

-- 2. Update policy SELECT per escludere clienti disattivi
DROP POLICY IF EXISTS clienti_select ON public.clienti;
CREATE POLICY clienti_select ON public.clienti
  FOR SELECT TO authenticated
  USING (attivo = true);

-- 3. Policy UPDATE: consenti solo admin
CREATE POLICY clienti_update_admin ON public.clienti
  FOR UPDATE TO authenticated
  USING (public.current_is_admin())
  WITH CHECK (public.current_is_admin());

-- ============================================================
-- TEST:
--   A) Admin: SELECT COUNT(*) FROM clienti → solo clienti attivi
--   B) UPDATE clienti SET attivo=false → soft delete
--   C) Cantieri/rapporti rimangono collegati al cliente
