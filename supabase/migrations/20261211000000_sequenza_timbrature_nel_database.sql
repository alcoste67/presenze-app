-- Sequenza delle timbrature controllata dal database
-- ============================================================
-- ⚠️ ATTENZIONE: aggiunge una regola ATTIVA su ogni nuova timbratura.
--   Nessun dato esistente viene toccato o controllato: la regola vale solo
--   per le timbrature inserite da adesso in poi, da qualsiasi percorso
--   (telefono, API, funzioni admin).
--
-- Regola (la stessa delle aggiunte admin, migration 20261210000001): ogni
-- giornata (ora Italia) è una sequenza ENTRATA → PAUSA → RIENTRO (o
-- CAMBIO_CANTIERE) → … → USCITA, che inizia con un'ENTRATA. Una nuova
-- timbratura deve essere valida rispetto alla precedente e alla successiva
-- della stessa giornata, altrimenti viene rifiutata con
-- CANTIVO_SEQUENZA_NON_VALIDA.
--
-- Per disattivarla in emergenza (senza perdere nulla):
--   DROP TRIGGER IF EXISTS trg_zz_verifica_sequenza_timbratura ON public.timbrature;

CREATE OR REPLACE FUNCTION public.verifica_sequenza_timbratura()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_giorno date;
  v_inizio timestamptz;
  v_fine timestamptz;
  v_prec text;
  v_succ text;
BEGIN
  -- Due inserimenti contemporanei dello stesso dipendente (doppio tocco,
  -- due telefoni) si mettono in fila: il secondo vede il primo.
  PERFORM pg_advisory_xact_lock(hashtext('timbrature:' || NEW.user_id::text));

  v_giorno := (NEW.created_at AT TIME ZONE 'Europe/Rome')::date;
  v_inizio := v_giorno::timestamp AT TIME ZONE 'Europe/Rome';
  v_fine := (v_giorno + 1)::timestamp AT TIME ZONE 'Europe/Rome';

  SELECT t.tipo INTO v_prec
  FROM public.timbrature t
  WHERE t.user_id = NEW.user_id
    AND t.created_at >= v_inizio
    AND t.created_at <= NEW.created_at
  ORDER BY t.created_at DESC
  LIMIT 1;

  SELECT t.tipo INTO v_succ
  FROM public.timbrature t
  WHERE t.user_id = NEW.user_id
    AND t.created_at > NEW.created_at
    AND t.created_at < v_fine
  ORDER BY t.created_at ASC
  LIMIT 1;

  IF NOT public.sequenza_timbrature_valida(v_prec, NEW.tipo)
     OR (v_succ IS NOT NULL AND NOT public.sequenza_timbrature_valida(NEW.tipo, v_succ)) THEN
    RAISE EXCEPTION 'CANTIVO_SEQUENZA_NON_VALIDA';
  END IF;

  RETURN NEW;
END;
$$;

-- I trigger BEFORE scattano in ordine alfabetico: "trg_zz_" viene dopo
-- trg_forza_orario_timbratura_dipendente, quindi controlla l'orario già
-- definitivo (quello imposto dal server per chi timbra dal telefono).
DROP TRIGGER IF EXISTS trg_zz_verifica_sequenza_timbratura ON public.timbrature;
CREATE TRIGGER trg_zz_verifica_sequenza_timbratura
  BEFORE INSERT ON public.timbrature
  FOR EACH ROW
  EXECUTE FUNCTION public.verifica_sequenza_timbratura();
