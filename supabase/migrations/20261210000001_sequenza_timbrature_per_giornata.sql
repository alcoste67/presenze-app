-- Aggiunte admin: la sequenza si controlla dentro la giornata
-- ============================================================
-- Con il controllo sulle timbrature vicine "di qualsiasi giorno" non si
-- potevano riparare due timbrature mancanti a cavallo di due giorni
-- (es. uscita dimenticata il 2/11 ed entrata mancante il 3/11): ognuna
-- delle due aggiunte risultava fuori sequenza rispetto all'altro giorno.
--
-- Regola nuova: ogni giornata (ora Italia) deve essere da sola una
-- sequenza valida ENTRATA → PAUSA → RIENTRO (o CAMBIO_CANTIERE) → … → USCITA.
-- La prima timbratura del giorno può essere solo un'ENTRATA.
-- Restano invariati: ruolo admin, motivo, periodo, orari non futuri,
-- registro. Nessuna tabella o dato viene toccato: solo le due funzioni.

-- ── 1. Aggiungi una timbratura mancante ──────────────────────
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
  v_giorno date;
  v_inizio_giorno timestamptz;
  v_fine_giorno timestamptz;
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

  PERFORM pg_advisory_xact_lock(hashtext('timbrature:' || v_dip.auth_user_id::text));

  IF EXISTS (SELECT 1 FROM public.timbrature t WHERE t.user_id = v_dip.auth_user_id AND t.created_at = p_orario) THEN
    RAISE EXCEPTION 'CANTIVO_ORDINE_TIMBRATURE';
  END IF;

  v_giorno := (p_orario AT TIME ZONE 'Europe/Rome')::date;
  v_inizio_giorno := v_giorno::timestamp AT TIME ZONE 'Europe/Rome';
  v_fine_giorno := (v_giorno + 1)::timestamp AT TIME ZONE 'Europe/Rome';

  -- Vicine nella stessa giornata: nessuna precedente = inizio giornata.
  SELECT t.tipo, t.created_at, t.cantiere_id, t.attivita_tipo INTO v_prec
  FROM public.timbrature t
  WHERE t.user_id = v_dip.auth_user_id
    AND t.created_at >= v_inizio_giorno AND t.created_at < p_orario
  ORDER BY t.created_at DESC LIMIT 1;
  SELECT t.tipo, t.created_at, t.cantiere_id, t.attivita_tipo INTO v_succ
  FROM public.timbrature t
  WHERE t.user_id = v_dip.auth_user_id
    AND t.created_at > p_orario AND t.created_at < v_fine_giorno
  ORDER BY t.created_at ASC LIMIT 1;

  IF NOT public.sequenza_timbrature_valida(v_prec.tipo, p_tipo)
     OR (v_succ.tipo IS NOT NULL AND NOT public.sequenza_timbrature_valida(p_tipo, v_succ.tipo)) THEN
    RAISE EXCEPTION 'CANTIVO_SEQUENZA_NON_VALIDA';
  END IF;

  -- Cantiere/attività dalla vicina dello stesso giorno: un'entrata li prende
  -- dalla successiva, le altre dalla precedente (in mancanza, dall'altra).
  IF p_tipo = 'ENTRATA' THEN
    v_vicina := v_succ;
    IF v_vicina.created_at IS NULL THEN v_vicina := v_prec; END IF;
  ELSE
    v_vicina := v_prec;
    IF v_vicina.created_at IS NULL THEN v_vicina := v_succ; END IF;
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

-- ── 2. Giornata lavorata (giornata senza timbrature) ─────────
-- La giornata è vuota, quindi le timbrature create sono da sole una
-- sequenza valida: non si guarda più il giorno prima o dopo.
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
