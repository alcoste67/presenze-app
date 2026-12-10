-- Aggiunta di timbrature mancanti e giornate lavorate da parte dell'admin
-- ============================================================
-- Nessuna regola attiva sulle timbrature viene cambiata: solo funzioni
-- nuove (eseguibili dal server) e il registro esteso alle aggiunte.
--
-- 1. timbrature_modifiche: registra anche le AGGIUNTE (orario_prima vuoto)
-- 2. sequenza_timbrature_valida(): la sequenza rigida
--    ENTRATA → PAUSA → RIENTRO (o CAMBIO_CANTIERE) → … → USCITA
-- 3. aggiungi_timbratura_admin(): una timbratura mancante (es. RIENTRO
--    dimenticato), con motivo, periodo e sequenza controllati
-- 4. registra_giornata_lavorata_admin(): giornata vuota registrata come
--    lavorata, con pausa facoltativa, tutto nella stessa transazione

-- ── 1. Registro: anche le aggiunte ──────────────────────────
ALTER TABLE public.timbrature_modifiche
  ADD COLUMN IF NOT EXISTS azione text NOT NULL DEFAULT 'MODIFICA';
ALTER TABLE public.timbrature_modifiche
  ALTER COLUMN orario_prima DROP NOT NULL;

ALTER TABLE public.timbrature_modifiche
  DROP CONSTRAINT IF EXISTS timbrature_modifiche_azione_chk;
ALTER TABLE public.timbrature_modifiche
  ADD CONSTRAINT timbrature_modifiche_azione_chk
  CHECK (
    (azione = 'MODIFICA' AND orario_prima IS NOT NULL)
    OR (azione = 'AGGIUNTA' AND orario_prima IS NULL)
  );

-- ── 2. Sequenza rigida ───────────────────────────────────────
-- p_precedente NULL = nessuna timbratura prima (dipendente "fuori").
CREATE OR REPLACE FUNCTION public.sequenza_timbrature_valida(p_precedente text, p_successiva text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN p_precedente IS NULL OR p_precedente = 'USCITA'
      THEN p_successiva = 'ENTRATA'
    WHEN p_precedente IN ('ENTRATA', 'RIENTRO', 'CAMBIO_CANTIERE')
      THEN p_successiva IN ('PAUSA', 'USCITA')
    WHEN p_precedente = 'PAUSA'
      THEN p_successiva IN ('RIENTRO', 'CAMBIO_CANTIERE')
    ELSE false
  END
$$;

-- Controlli comuni alle funzioni admin: chi agisce e su quale periodo.
-- Errori con prefisso CANTIVO_, tradotti in messaggi dall'API.
CREATE OR REPLACE FUNCTION public.verifica_admin_e_periodo(
  p_admin_id uuid,
  p_azienda_id uuid,
  p_orari timestamptz[],
  p_motivo text
)
RETURNS void
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $$
DECLARE
  v_ruolo text;
  v_azienda uuid;
  v_inizio_periodo timestamptz;
  v_orario timestamptz;
BEGIN
  SELECT d.ruolo, d.azienda_id INTO v_ruolo, v_azienda
  FROM public.dipendenti d
  WHERE d.id = p_admin_id AND d.attivo;
  IF v_ruolo IS NULL OR v_ruolo NOT IN ('ADMIN', 'SUPERADMIN') OR v_azienda IS DISTINCT FROM p_azienda_id THEN
    RAISE EXCEPTION 'CANTIVO_NON_AUTORIZZATO';
  END IF;

  IF p_motivo IS NULL OR length(btrim(p_motivo)) < 3 THEN
    RAISE EXCEPTION 'CANTIVO_MOTIVO_OBBLIGATORIO';
  END IF;

  v_inizio_periodo := (date_trunc('month', now() AT TIME ZONE 'Europe/Rome') - interval '1 month')
                      AT TIME ZONE 'Europe/Rome';
  FOREACH v_orario IN ARRAY p_orari LOOP
    IF v_orario < v_inizio_periodo THEN
      RAISE EXCEPTION 'CANTIVO_FUORI_PERIODO';
    END IF;
    IF v_orario > now() THEN
      RAISE EXCEPTION 'CANTIVO_ORARIO_FUTURO';
    END IF;
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.verifica_admin_e_periodo(uuid, uuid, timestamptz[], text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verifica_admin_e_periodo(uuid, uuid, timestamptz[], text) TO service_role;

-- ── 3. Aggiungi una timbratura mancante ──────────────────────
CREATE OR REPLACE FUNCTION public.aggiungi_timbratura_admin(
  p_dipendente_id uuid,
  p_tipo text,
  p_orario timestamptz,
  p_admin_id uuid,
  p_motivo text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_dip record;
  v_prec record;
  v_succ record;
  v_vicina record;
  v_id uuid;
BEGIN
  SELECT d.id, d.azienda_id, d.auth_user_id INTO v_dip
  FROM public.dipendenti d WHERE d.id = p_dipendente_id;
  IF v_dip.auth_user_id IS NULL THEN
    RAISE EXCEPTION 'CANTIVO_DIPENDENTE_NON_TROVATO';
  END IF;

  IF p_tipo NOT IN ('ENTRATA', 'PAUSA', 'RIENTRO', 'USCITA') THEN
    RAISE EXCEPTION 'CANTIVO_TIPO_NON_VALIDO';
  END IF;

  PERFORM public.verifica_admin_e_periodo(p_admin_id, v_dip.azienda_id, ARRAY[p_orario], p_motivo);

  -- Le timbrature dello stesso dipendente si serializzano: due aggiunte
  -- contemporanee non possono rompere la sequenza a vicenda.
  PERFORM pg_advisory_xact_lock(hashtext('timbrature:' || v_dip.auth_user_id::text));

  SELECT t.tipo, t.created_at, t.cantiere_id, t.attivita_tipo INTO v_prec
  FROM public.timbrature t
  WHERE t.user_id = v_dip.auth_user_id AND t.created_at < p_orario
  ORDER BY t.created_at DESC LIMIT 1;
  SELECT t.tipo, t.created_at, t.cantiere_id, t.attivita_tipo INTO v_succ
  FROM public.timbrature t
  WHERE t.user_id = v_dip.auth_user_id AND t.created_at > p_orario
  ORDER BY t.created_at ASC LIMIT 1;

  IF EXISTS (SELECT 1 FROM public.timbrature t WHERE t.user_id = v_dip.auth_user_id AND t.created_at = p_orario) THEN
    RAISE EXCEPTION 'CANTIVO_ORDINE_TIMBRATURE';
  END IF;
  IF NOT public.sequenza_timbrature_valida(v_prec.tipo, p_tipo)
     OR (v_succ.tipo IS NOT NULL AND NOT public.sequenza_timbrature_valida(p_tipo, v_succ.tipo)) THEN
    RAISE EXCEPTION 'CANTIVO_SEQUENZA_NON_VALIDA';
  END IF;

  -- Cantiere/attività della timbratura vicina dello stesso giorno: un'entrata
  -- prende quelli della successiva, le altre quelli della precedente.
  IF p_tipo = 'ENTRATA' THEN
    v_vicina := v_succ;
  ELSE
    v_vicina := v_prec;
  END IF;
  IF v_vicina.created_at IS NULL
     OR (v_vicina.created_at AT TIME ZONE 'Europe/Rome')::date <> (p_orario AT TIME ZONE 'Europe/Rome')::date THEN
    IF p_tipo = 'ENTRATA' THEN v_vicina := v_prec; ELSE v_vicina := v_succ; END IF;
  END IF;

  INSERT INTO public.timbrature (user_id, cantiere_id, attivita_tipo, tipo, azienda_id, created_at)
  VALUES (v_dip.auth_user_id, v_vicina.cantiere_id, v_vicina.attivita_tipo, p_tipo, v_dip.azienda_id, p_orario)
  RETURNING id INTO v_id;

  INSERT INTO public.timbrature_modifiche (azienda_id, timbratura_id, modificata_da, orario_prima, orario_dopo, motivo, azione)
  VALUES (v_dip.azienda_id, v_id, p_admin_id, NULL, p_orario, btrim(p_motivo), 'AGGIUNTA');

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.aggiungi_timbratura_admin(uuid, text, timestamptz, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.aggiungi_timbratura_admin(uuid, text, timestamptz, uuid, text) TO service_role;

-- ── 4. Giornata lavorata (giornata senza timbrature) ─────────
CREATE OR REPLACE FUNCTION public.registra_giornata_lavorata_admin(
  p_dipendente_id uuid,
  p_entrata timestamptz,
  p_inizio_pausa timestamptz,
  p_fine_pausa timestamptz,
  p_uscita timestamptz,
  p_cantiere_id uuid,
  p_attivita_tipo text,
  p_admin_id uuid,
  p_motivo text
)
RETURNS uuid[]
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_dip record;
  v_giorno date;
  v_prec text;
  v_succ text;
  v_eventi text[];
  v_orari timestamptz[];
  v_ids uuid[] := ARRAY[]::uuid[];
  v_id uuid;
  i integer;
BEGIN
  SELECT d.id, d.azienda_id, d.auth_user_id INTO v_dip
  FROM public.dipendenti d WHERE d.id = p_dipendente_id;
  IF v_dip.auth_user_id IS NULL THEN
    RAISE EXCEPTION 'CANTIVO_DIPENDENTE_NON_TROVATO';
  END IF;

  IF (p_inizio_pausa IS NULL) <> (p_fine_pausa IS NULL) THEN
    RAISE EXCEPTION 'CANTIVO_ORARI_GIORNATA';
  END IF;
  IF p_inizio_pausa IS NULL THEN
    v_eventi := ARRAY['ENTRATA', 'USCITA'];
    v_orari := ARRAY[p_entrata, p_uscita];
  ELSE
    v_eventi := ARRAY['ENTRATA', 'PAUSA', 'RIENTRO', 'USCITA'];
    v_orari := ARRAY[p_entrata, p_inizio_pausa, p_fine_pausa, p_uscita];
  END IF;
  FOR i IN 2 .. array_length(v_orari, 1) LOOP
    IF v_orari[i] <= v_orari[i - 1] THEN
      RAISE EXCEPTION 'CANTIVO_ORARI_GIORNATA';
    END IF;
  END LOOP;
  v_giorno := (p_entrata AT TIME ZONE 'Europe/Rome')::date;
  IF (p_uscita AT TIME ZONE 'Europe/Rome')::date <> v_giorno THEN
    RAISE EXCEPTION 'CANTIVO_ORARI_GIORNATA';
  END IF;

  PERFORM public.verifica_admin_e_periodo(p_admin_id, v_dip.azienda_id, v_orari, p_motivo);
  PERFORM pg_advisory_xact_lock(hashtext('timbrature:' || v_dip.auth_user_id::text));

  IF EXISTS (
    SELECT 1 FROM public.timbrature t
    WHERE t.user_id = v_dip.auth_user_id
      AND t.created_at >= (v_giorno::timestamp AT TIME ZONE 'Europe/Rome')
      AND t.created_at < ((v_giorno + 1)::timestamp AT TIME ZONE 'Europe/Rome')
  ) THEN
    RAISE EXCEPTION 'CANTIVO_GIORNATA_NON_VUOTA';
  END IF;

  SELECT t.tipo INTO v_prec FROM public.timbrature t
  WHERE t.user_id = v_dip.auth_user_id AND t.created_at < p_entrata
  ORDER BY t.created_at DESC LIMIT 1;
  SELECT t.tipo INTO v_succ FROM public.timbrature t
  WHERE t.user_id = v_dip.auth_user_id AND t.created_at > p_uscita
  ORDER BY t.created_at ASC LIMIT 1;
  IF NOT public.sequenza_timbrature_valida(v_prec, 'ENTRATA')
     OR (v_succ IS NOT NULL AND NOT public.sequenza_timbrature_valida('USCITA', v_succ)) THEN
    RAISE EXCEPTION 'CANTIVO_SEQUENZA_NON_VALIDA';
  END IF;

  FOR i IN 1 .. array_length(v_eventi, 1) LOOP
    INSERT INTO public.timbrature (user_id, cantiere_id, attivita_tipo, tipo, azienda_id, created_at)
    VALUES (v_dip.auth_user_id, p_cantiere_id, p_attivita_tipo, v_eventi[i], v_dip.azienda_id, v_orari[i])
    RETURNING id INTO v_id;

    INSERT INTO public.timbrature_modifiche (azienda_id, timbratura_id, modificata_da, orario_prima, orario_dopo, motivo, azione)
    VALUES (v_dip.azienda_id, v_id, p_admin_id, NULL, v_orari[i], btrim(p_motivo), 'AGGIUNTA');

    v_ids := v_ids || v_id;
  END LOOP;

  RETURN v_ids;
END;
$$;

REVOKE ALL ON FUNCTION public.registra_giornata_lavorata_admin(uuid, timestamptz, timestamptz, timestamptz, timestamptz, uuid, text, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.registra_giornata_lavorata_admin(uuid, timestamptz, timestamptz, timestamptz, timestamptz, uuid, text, uuid, text) TO service_role;
