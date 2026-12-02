-- TASK 2 — Stored procedure per ricerca fuzzy clienti
-- ============================================================

CREATE OR REPLACE FUNCTION public.cerca_clienti_fuzzy(
  p_azienda_id UUID,
  p_query TEXT
)
RETURNS TABLE (
  id UUID,
  ragione_sociale TEXT,
  email TEXT,
  telefono TEXT,
  similarity NUMERIC
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    c.id,
    c.ragione_sociale,
    c.email,
    c.telefono,
    GREATEST(
      CASE WHEN c.ragione_sociale ILIKE p_query || '%' THEN 1.0 ELSE 0 END,
      similarity(c.ragione_sociale, p_query)
    ) as similarity
  FROM public.clienti c
  WHERE c.azienda_id = p_azienda_id
    AND (
      c.ragione_sociale ILIKE p_query || '%'
      OR similarity(c.ragione_sociale, p_query) > 0.3
    )
  ORDER BY similarity DESC, c.ragione_sociale ASC
  LIMIT 20;
END;
$$ LANGUAGE plpgsql STABLE;
