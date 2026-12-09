-- Verifica entrate dichiarate e modifica orari da parte dell'admin
-- ============================================================
-- ⚠️ ATTENZIONE: modifica regole ATTIVE sulla tabella timbrature (sezioni 4 e 5).
--   Nessun dato viene cancellato. Eseguire su PROD solo dopo lo script di test
--   (che applica tutto e poi annulla, senza lasciare nulla nel DB).
--
-- 1. timbrature_autocorrezioni: chi e quando ha verificato un'entrata dichiarata
-- 2. timbrature_modifiche: registro delle modifiche di orario (chi, prima/dopo, motivo)
-- 3. modifica_orario_timbratura(): unica via per cambiare un orario, con
--    controlli (solo admin della stessa azienda, mese corrente e precedente,
--    ordine rispetto alle timbrature vicine) e registro nella stessa transazione
-- 4. ⚠️ forza_orario_timbratura_dipendente: anche l'admin, dal browser, non può
--    più scegliere o spostare l'orario (deve passare da modifica_orario_timbratura)
-- 5. ⚠️ Allineamento a PROD: rimosso trg_blocca_correzione_entrata_delete
--    (annullava in silenzio ogni cancellazione di timbrature, anche
--    l'eliminazione azienda del superadmin) e messo nel repo
--    trg_blocca_correzione_entrata_update, presente su PROD ma non nelle migration

-- ── 1. Verifica delle entrate dichiarate ────────────────────
ALTER TABLE public.timbrature_autocorrezioni
  ADD COLUMN IF NOT EXISTS verificata_il timestamptz,
  ADD COLUMN IF NOT EXISTS verificata_da uuid REFERENCES public.dipendenti(id);

-- ── 2. Registro delle modifiche di orario ───────────────────
CREATE TABLE IF NOT EXISTS public.timbrature_modifiche (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  azienda_id uuid NOT NULL REFERENCES public.aziende(id),
  timbratura_id uuid NOT NULL REFERENCES public.timbrature(id) ON DELETE CASCADE,
  modificata_da uuid NOT NULL REFERENCES public.dipendenti(id),
  orario_prima timestamptz NOT NULL,
  orario_dopo timestamptz NOT NULL,
  motivo text NOT NULL CHECK (length(btrim(motivo)) >= 3),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS timbrature_modifiche_timbratura_idx
  ON public.timbrature_modifiche (timbratura_id);
CREATE INDEX IF NOT EXISTS timbrature_modifiche_azienda_idx
  ON public.timbrature_modifiche (azienda_id, created_at DESC);

ALTER TABLE public.timbrature_modifiche ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS timbrature_modifiche_tenant_isolation ON public.timbrature_modifiche;
CREATE POLICY timbrature_modifiche_tenant_isolation ON public.timbrature_modifiche
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (azienda_id = public.current_azienda_id())
  WITH CHECK (azienda_id = public.current_azienda_id());

-- Dal browser: lettura solo per l'admin, nessuna scrittura (la fa il server).
DROP POLICY IF EXISTS timbrature_modifiche_select_admin ON public.timbrature_modifiche;
CREATE POLICY timbrature_modifiche_select_admin ON public.timbrature_modifiche
  FOR SELECT TO authenticated
  USING (public.current_is_admin());

-- ── 3. Unica via per modificare un orario ───────────────────
-- Errori con prefisso CANTIVO_: l'API li traduce in messaggi per l'utente.
CREATE OR REPLACE FUNCTION public.modifica_orario_timbratura(
  p_timbratura_id uuid,
  p_nuovo_orario timestamptz,
  p_modificata_da uuid,
  p_motivo text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_timbratura public.timbrature%ROWTYPE;
  v_admin record;
  v_inizio_periodo timestamptz;
  v_precedente timestamptz;
  v_successiva timestamptz;
  v_modifica_id uuid;
BEGIN
  SELECT * INTO v_timbratura FROM public.timbrature WHERE id = p_timbratura_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'CANTIVO_TIMBRATURA_NON_TROVATA';
  END IF;

  SELECT d.id, d.azienda_id, d.ruolo INTO v_admin
  FROM public.dipendenti d
  WHERE d.id = p_modificata_da AND d.attivo;
  IF v_admin.id IS NULL
     OR v_admin.ruolo NOT IN ('ADMIN', 'SUPERADMIN')
     OR v_admin.azienda_id IS DISTINCT FROM v_timbratura.azienda_id THEN
    RAISE EXCEPTION 'CANTIVO_NON_AUTORIZZATO';
  END IF;

  IF p_motivo IS NULL OR length(btrim(p_motivo)) < 3 THEN
    RAISE EXCEPTION 'CANTIVO_MOTIVO_OBBLIGATORIO';
  END IF;

  -- Modificabili solo il mese in corso e quello precedente (ora italiana),
  -- sia l'orario attuale sia quello nuovo.
  v_inizio_periodo := (date_trunc('month', now() AT TIME ZONE 'Europe/Rome') - interval '1 month')
                      AT TIME ZONE 'Europe/Rome';
  IF v_timbratura.created_at < v_inizio_periodo OR p_nuovo_orario < v_inizio_periodo THEN
    RAISE EXCEPTION 'CANTIVO_FUORI_PERIODO';
  END IF;
  IF p_nuovo_orario > now() THEN
    RAISE EXCEPTION 'CANTIVO_ORARIO_FUTURO';
  END IF;

  -- Il nuovo orario deve restare tra la timbratura precedente e la successiva
  -- dello stesso dipendente: niente uscita prima dell'entrata.
  SELECT max(t.created_at) INTO v_precedente
  FROM public.timbrature t
  WHERE t.user_id = v_timbratura.user_id AND t.id <> v_timbratura.id
    AND t.created_at < v_timbratura.created_at;
  SELECT min(t.created_at) INTO v_successiva
  FROM public.timbrature t
  WHERE t.user_id = v_timbratura.user_id AND t.id <> v_timbratura.id
    AND t.created_at > v_timbratura.created_at;
  IF (v_precedente IS NOT NULL AND p_nuovo_orario <= v_precedente)
     OR (v_successiva IS NOT NULL AND p_nuovo_orario >= v_successiva) THEN
    RAISE EXCEPTION 'CANTIVO_ORDINE_TIMBRATURE';
  END IF;

  UPDATE public.timbrature SET created_at = p_nuovo_orario WHERE id = v_timbratura.id;

  INSERT INTO public.timbrature_modifiche (azienda_id, timbratura_id, modificata_da, orario_prima, orario_dopo, motivo)
  VALUES (v_timbratura.azienda_id, v_timbratura.id, v_admin.id, v_timbratura.created_at, p_nuovo_orario, btrim(p_motivo))
  RETURNING id INTO v_modifica_id;

  -- Un'entrata dichiarata corretta dall'admin è, di fatto, verificata.
  UPDATE public.timbrature_autocorrezioni
  SET verificata_il = now(), verificata_da = v_admin.id
  WHERE timbratura_id = v_timbratura.id AND verificata_il IS NULL;

  RETURN v_modifica_id;
END;
$$;

REVOKE ALL ON FUNCTION public.modifica_orario_timbratura(uuid, timestamptz, uuid, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.modifica_orario_timbratura(uuid, timestamptz, uuid, text)
  TO service_role;

-- ── 4. ⚠️ Orario mai scelto dal browser, per nessun ruolo ────
-- Prima l'admin era escluso: poteva cambiare orari via API REST senza
-- motivo, limite di date né registro. Le API route (service role) e
-- modifica_orario_timbratura() non sono toccate.
CREATE OR REPLACE FUNCTION public.forza_orario_timbratura_dipendente()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user = 'authenticated' THEN
    IF TG_OP = 'INSERT' THEN
      NEW.created_at := now();
      NEW."è_correzione" := false;
    ELSE
      NEW.created_at := OLD.created_at;
      NEW."è_correzione" := OLD."è_correzione";
      NEW.tipo := OLD.tipo;
      NEW.user_id := OLD.user_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- ── 5. ⚠️ Allineamento dei trigger a PROD ─────────────────────
-- Su DELETE la funzione restituiva NEW (vuoto): PostgreSQL annullava la
-- cancellazione senza errore. Dal browser le timbrature restano non
-- cancellabili (nessuna policy DELETE); dal server tornano cancellabili,
-- come serve all'eliminazione dell'azienda.
DROP TRIGGER IF EXISTS trg_blocca_correzione_entrata_delete ON public.timbrature;

DROP TRIGGER IF EXISTS trg_blocca_correzione_entrata_update ON public.timbrature;
CREATE TRIGGER trg_blocca_correzione_entrata_update
  BEFORE UPDATE ON public.timbrature
  FOR EACH ROW
  EXECUTE FUNCTION public.blocca_correzione_entrata();
