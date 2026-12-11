-- Fine pausa dichiarata dal dipendente (con dichiarazione di sicurezza)
-- ============================================================
-- Nessuna regola attiva sulle timbrature viene cambiata.
--
-- 1. ⚠️ timbrature_autocorrezioni: il vincolo sul tipo viene sostituito
--    con uno più largo che accetta anche RIENTRO (nessun dato toccato).
--    Una fine pausa dichiarata deve avere il testo della dichiarazione.
-- 2. registra_rientro_dichiarato(): inserisce la fine pausa all'orario
--    dichiarato, la dichiarazione e, se indicata, l'uscita (chiusura del
--    turno del giorno prima rimasto in pausa) nella stessa transazione.
--    Controlli: il dipendente è davvero in pausa (ultima timbratura PAUSA),
--    orari dopo l'inizio pausa, nello stesso giorno, non nel futuro.

-- ── 1. ⚠️ Vincolo sul tipo ───────────────────────────────────
-- Il vincolo originale (tipo in ENTRATA, USCITA) non ha un nome scelto da
-- noi: lo si cerca per contenuto, escludendo quello della dichiarazione.
DO $$
DECLARE
  v_nome text;
BEGIN
  FOR v_nome IN
    SELECT c.conname
    FROM pg_constraint c
    WHERE c.conrelid = 'public.timbrature_autocorrezioni'::regclass
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%USCITA%'
      AND pg_get_constraintdef(c.oid) NOT ILIKE '%dichiarazione%'
  LOOP
    EXECUTE format('ALTER TABLE public.timbrature_autocorrezioni DROP CONSTRAINT %I', v_nome);
  END LOOP;
END $$;

ALTER TABLE public.timbrature_autocorrezioni
  ADD CONSTRAINT timbrature_autocorrezioni_tipo_chk
  CHECK (tipo IN ('ENTRATA', 'USCITA', 'RIENTRO'));

ALTER TABLE public.timbrature_autocorrezioni
  DROP CONSTRAINT IF EXISTS timbrature_autocorrezioni_rientro_dichiarato_chk;
ALTER TABLE public.timbrature_autocorrezioni
  ADD CONSTRAINT timbrature_autocorrezioni_rientro_dichiarato_chk
  CHECK (tipo <> 'RIENTRO' OR (dichiarazione_testo IS NOT NULL AND dichiarazione_accettata_il IS NOT NULL));

-- ── 2. Fine pausa dichiarata ─────────────────────────────────
-- Errori con prefisso CANTIVO_, tradotti in messaggi dall'API.
-- Eseguibile solo dal server (service role).
CREATE OR REPLACE FUNCTION public.registra_rientro_dichiarato(
  p_dipendente_id uuid,
  p_user_id uuid,
  p_orario timestamptz,
  p_uscita timestamptz,
  p_dichiarazione_versione text,
  p_dichiarazione_testo text,
  p_user_agent text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_dip record;
  v_ultima record;
  v_giorno date;
  v_rientro_id uuid;
  v_uscita_id uuid;
BEGIN
  SELECT d.id, d.azienda_id, d.auth_user_id INTO v_dip
  FROM public.dipendenti d
  WHERE d.id = p_dipendente_id AND d.attivo;
  IF v_dip.auth_user_id IS NULL OR v_dip.auth_user_id <> p_user_id THEN
    RAISE EXCEPTION 'CANTIVO_DIPENDENTE_NON_TROVATO';
  END IF;

  IF p_dichiarazione_versione IS NULL OR p_dichiarazione_testo IS NULL OR length(btrim(p_dichiarazione_testo)) = 0 THEN
    RAISE EXCEPTION 'CANTIVO_DICHIARAZIONE_MANCANTE';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('timbrature:' || v_dip.auth_user_id::text));

  SELECT t.tipo, t.created_at, t.cantiere_id, t.attivita_tipo INTO v_ultima
  FROM public.timbrature t
  WHERE t.user_id = v_dip.auth_user_id
  ORDER BY t.created_at DESC LIMIT 1;
  IF v_ultima.tipo IS DISTINCT FROM 'PAUSA' THEN
    RAISE EXCEPTION 'CANTIVO_NON_IN_PAUSA';
  END IF;

  v_giorno := (v_ultima.created_at AT TIME ZONE 'Europe/Rome')::date;
  IF p_orario IS NULL
     OR p_orario <= v_ultima.created_at
     OR p_orario > now()
     OR (p_orario AT TIME ZONE 'Europe/Rome')::date <> v_giorno THEN
    RAISE EXCEPTION 'CANTIVO_ORARIO_FINE_PAUSA';
  END IF;

  IF p_uscita IS NOT NULL
     AND (p_uscita <= p_orario
          OR p_uscita > now()
          OR (p_uscita AT TIME ZONE 'Europe/Rome')::date <> v_giorno) THEN
    RAISE EXCEPTION 'CANTIVO_ORARIO_USCITA';
  END IF;

  INSERT INTO public.timbrature (user_id, cantiere_id, attivita_tipo, tipo, azienda_id, created_at, "è_correzione")
  VALUES (v_dip.auth_user_id, v_ultima.cantiere_id, v_ultima.attivita_tipo, 'RIENTRO', v_dip.azienda_id, p_orario, true)
  RETURNING id INTO v_rientro_id;

  INSERT INTO public.timbrature_autocorrezioni (
    azienda_id, dipendente_id, timbratura_id, tipo, orario_dichiarato,
    dichiarazione_versione, dichiarazione_testo, dichiarazione_accettata_il, user_agent
  )
  VALUES (
    v_dip.azienda_id, v_dip.id, v_rientro_id, 'RIENTRO', p_orario,
    p_dichiarazione_versione, p_dichiarazione_testo, now(), p_user_agent
  );

  IF p_uscita IS NOT NULL THEN
    INSERT INTO public.timbrature (user_id, cantiere_id, attivita_tipo, tipo, azienda_id, created_at)
    VALUES (v_dip.auth_user_id, v_ultima.cantiere_id, v_ultima.attivita_tipo, 'USCITA', v_dip.azienda_id, p_uscita)
    RETURNING id INTO v_uscita_id;
  END IF;

  RETURN jsonb_build_object('rientro_id', v_rientro_id, 'uscita_id', v_uscita_id);
END;
$$;

REVOKE ALL ON FUNCTION public.registra_rientro_dichiarato(uuid, uuid, timestamptz, timestamptz, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.registra_rientro_dichiarato(uuid, uuid, timestamptz, timestamptz, text, text, text) TO service_role;
