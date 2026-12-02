-- TASK 5 — Stored procedure per ottenere admin azienda
-- ============================================================

CREATE OR REPLACE FUNCTION public.get_admin_azienda(p_azienda_id UUID)
RETURNS TABLE (
  id UUID,
  email TEXT,
  nome TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    p.id,
    p.email,
    p.full_name as nome
  FROM public.profiles p
  WHERE p.azienda_id = p_azienda_id
    AND p.ruolo = 'admin'
  LIMIT 1;
END;
$$ LANGUAGE plpgsql STABLE;
