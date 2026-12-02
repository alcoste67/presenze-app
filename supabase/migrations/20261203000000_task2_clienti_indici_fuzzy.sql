-- TASK 2 — Indici e ricerca fuzzy per clienti
-- ============================================================

-- Abilita estensione trgm per fuzzy matching
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Indice per fuzzy search su ragione_sociale
CREATE INDEX IF NOT EXISTS idx_clienti_ragione_sociale_trgm
  ON public.clienti USING gist (ragione_sociale gist_trgm_ops);

-- Indice standard per ricerche exact/prefix
CREATE INDEX IF NOT EXISTS idx_clienti_azienda_ragione_sociale
  ON public.clienti (azienda_id, ragione_sociale);

-- Indice su email per verifiche duplicate
CREATE INDEX IF NOT EXISTS idx_clienti_azienda_email
  ON public.clienti (azienda_id, email);
