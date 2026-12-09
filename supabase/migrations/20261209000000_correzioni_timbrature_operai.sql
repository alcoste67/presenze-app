-- Correzioni timbrature lato dipendente (operai e responsabili)
-- ============================================================
-- ⚠️ ATTENZIONE: modifica regole ATTIVE sulla tabella timbrature (sezioni 3 e 4).
--   Nessun dato viene cancellato, ma cambia cosa può inserire/modificare
--   un dipendente non admin. Eseguire su PROD solo dopo lo script di test
--   (che applica tutto e poi annulla, senza lasciare nulla nel DB).
--
-- 1. timbrature_autocorrezioni: campi della dichiarazione di entrata
-- 2. codici_correzione_uscita: codice email per confermare l'uscita
--    (sostituisce la migration 20261204000006 mai eseguita)
-- 3. ⚠️ blocca_correzione_entrata: un'entrata corretta passa solo insieme
--    alla dichiarazione, tramite registra_entrata_dichiarata()
-- 4. ⚠️ Nuovo trigger: un dipendente non admin che scrive dal browser non
--    può scegliere l'orario della timbratura (forzato a now()) né
--    cambiarlo in seguito

-- ── 1. Dichiarazione di entrata ─────────────────────────────
ALTER TABLE public.timbrature_autocorrezioni
  ADD COLUMN IF NOT EXISTS dichiarazione_versione text,
  ADD COLUMN IF NOT EXISTS dichiarazione_testo text,
  ADD COLUMN IF NOT EXISTS dichiarazione_accettata_il timestamptz,
  ADD COLUMN IF NOT EXISTS user_agent text;

-- NOT VALID: le autocorrezioni di entrata precedenti (senza dichiarazione)
-- restano valide, il vincolo vale per le nuove righe.
ALTER TABLE public.timbrature_autocorrezioni
  DROP CONSTRAINT IF EXISTS timbrature_autocorrezioni_entrata_dichiarata_chk;
ALTER TABLE public.timbrature_autocorrezioni
  ADD CONSTRAINT timbrature_autocorrezioni_entrata_dichiarata_chk
  CHECK (tipo <> 'ENTRATA' OR (dichiarazione_testo IS NOT NULL AND dichiarazione_accettata_il IS NOT NULL))
  NOT VALID;

-- ── 2. Codici email per la correzione dell'uscita ───────────
CREATE TABLE IF NOT EXISTS public.codici_correzione_uscita (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  azienda_id uuid NOT NULL REFERENCES public.aziende(id),
  dipendente_id uuid NOT NULL REFERENCES public.dipendenti(id) ON DELETE CASCADE,
  codice_hash text NOT NULL,
  orario_dichiarato timestamptz NOT NULL,
  tentativi integer NOT NULL DEFAULT 0,
  scadenza timestamptz NOT NULL,
  confermato_il timestamptz,
  usato_il timestamptz,
  timbratura_id uuid REFERENCES public.timbrature(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS codici_correzione_uscita_dipendente_idx
  ON public.codici_correzione_uscita (dipendente_id, created_at DESC);

ALTER TABLE public.codici_correzione_uscita ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS codici_correzione_uscita_tenant_isolation ON public.codici_correzione_uscita;
CREATE POLICY codici_correzione_uscita_tenant_isolation ON public.codici_correzione_uscita
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (azienda_id = public.current_azienda_id())
  WITH CHECK (azienda_id = public.current_azienda_id());

-- Nessuna policy permissiva: dal browser la tabella non è leggibile né
-- scrivibile (altrimenti il dipendente potrebbe leggersi il codice).
-- La usano solo le API route con service role.

-- ── 3. ⚠️ Entrata corretta solo con dichiarazione ────────────
CREATE OR REPLACE FUNCTION public.blocca_correzione_entrata()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  -- Su UPDATE controlla solo se la riga DIVENTA un'entrata corretta: le
  -- entrate già dichiarate restano modificabili (orario corretto dall'admin,
  -- cantiere assegnato). Su PROD questa funzione è agganciata anche agli
  -- UPDATE, a differenza di quanto risulta dalle migration del repo.
  IF NEW.tipo = 'ENTRATA'
     AND NEW."è_correzione" = true
     AND coalesce(current_setting('cantivo.entrata_dichiarata', true), '') <> 'on'
     AND (TG_OP = 'INSERT' OR OLD."è_correzione" IS DISTINCT FROM true OR OLD.tipo IS DISTINCT FROM 'ENTRATA') THEN
    RAISE EXCEPTION 'Correzione dell''entrata consentita solo con dichiarazione del dipendente';
  END IF;
  RETURN NEW;
END;
$$;
-- I trigger esistenti che usano questa funzione restano invariati:
-- cambia solo la funzione.

-- Inserisce timbratura di entrata e dichiarazione nella stessa transazione:
-- o tutte e due, o nessuna. Eseguibile solo dal server (service role).
CREATE OR REPLACE FUNCTION public.registra_entrata_dichiarata(
  p_user_id uuid,
  p_azienda_id uuid,
  p_dipendente_id uuid,
  p_cantiere_id uuid,
  p_attivita_tipo text,
  p_orario timestamptz,
  p_dichiarazione_versione text,
  p_dichiarazione_testo text,
  p_user_agent text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_timbratura_id uuid;
BEGIN
  PERFORM set_config('cantivo.entrata_dichiarata', 'on', true);

  INSERT INTO public.timbrature (user_id, cantiere_id, attivita_tipo, tipo, azienda_id, created_at, "è_correzione")
  VALUES (p_user_id, p_cantiere_id, p_attivita_tipo, 'ENTRATA', p_azienda_id, p_orario, true)
  RETURNING id INTO v_timbratura_id;

  INSERT INTO public.timbrature_autocorrezioni (
    azienda_id, dipendente_id, timbratura_id, tipo, orario_dichiarato,
    dichiarazione_versione, dichiarazione_testo, dichiarazione_accettata_il, user_agent
  )
  VALUES (
    p_azienda_id, p_dipendente_id, v_timbratura_id, 'ENTRATA', p_orario,
    p_dichiarazione_versione, p_dichiarazione_testo, now(), p_user_agent
  );

  PERFORM set_config('cantivo.entrata_dichiarata', 'off', true);
  RETURN v_timbratura_id;
END;
$$;

REVOKE ALL ON FUNCTION public.registra_entrata_dichiarata(uuid, uuid, uuid, uuid, text, timestamptz, text, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.registra_entrata_dichiarata(uuid, uuid, uuid, uuid, text, timestamptz, text, text, text)
  TO service_role;

-- ── 4. ⚠️ Orario della timbratura non scelto dal dipendente ──
-- La policy RLS permette al dipendente di inserire le proprie timbrature
-- dal browser: senza questo trigger potrebbe passare un created_at nel
-- passato (entrata retrodatata senza dichiarazione). Vale per ogni ruolo
-- tranne ADMIN/SUPERADMIN; le API route (service role) non sono toccate.
CREATE OR REPLACE FUNCTION public.forza_orario_timbratura_dipendente()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user = 'authenticated' AND NOT public.current_is_admin() THEN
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

DROP TRIGGER IF EXISTS trg_forza_orario_timbratura_dipendente ON public.timbrature;
CREATE TRIGGER trg_forza_orario_timbratura_dipendente
  BEFORE INSERT OR UPDATE ON public.timbrature
  FOR EACH ROW
  EXECUTE FUNCTION public.forza_orario_timbratura_dipendente();

