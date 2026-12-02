-- TASK 4 — Stored procedure per ricerca fuzzy lavorazioni
-- ============================================================

CREATE OR REPLACE FUNCTION public.cerca_lavorazioni_fuzzy(
  p_azienda_id UUID,
  p_query TEXT,
  p_min_similarity NUMERIC DEFAULT 0.3
)
RETURNS TABLE (
  id UUID,
  nome TEXT,
  stato TEXT,
  similarity NUMERIC
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    l.id,
    l.nome,
    l.stato,
    GREATEST(
      CASE WHEN l.nome ILIKE p_query || '%' THEN 1.0 ELSE 0 END,
      similarity(l.nome, p_query)
    ) as sim
  FROM public.lavorazioni l
  WHERE l.azienda_id = p_azienda_id
    AND (
      l.nome ILIKE p_query || '%'
      OR similarity(l.nome, p_query) > p_min_similarity
    )
    AND l.stato IN ('approvata', 'proposta')
  ORDER BY sim DESC, l.nome ASC
  LIMIT 10;
END;
$$ LANGUAGE plpgsql STABLE;
