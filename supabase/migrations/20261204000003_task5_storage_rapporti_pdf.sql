-- TASK 5 — Storage policy per rapporti PDF archiviati
-- ============================================================

-- NOTA: Il bucket "rapporti-pdf" deve essere creato manualmente su Supabase
-- Console: Storage → Create a new bucket → "rapporti-pdf" (public = false, file size limit = 100MB)

-- Le policy sotto devono essere applicate al bucket "rapporti-pdf":

-- Policy SELECT: consenti lettura solo se il path inizia con la propria azienda_id
-- (da fare in Supabase Console → rapporti-pdf → Policies → New policy)
-- CREATE POLICY "read_own_organization"
-- ON storage.objects FOR SELECT
-- USING (bucket_id = 'rapporti-pdf' AND (storage.foldername(name))[1] = auth.jwt()->'app_metadata'->>'azienda_id');

-- Policy INSERT: consenti upload solo se il path inizia con la propria azienda_id
-- (Server-side solo, tramite API route con service key)
-- CREATE POLICY "insert_own_organization"
-- ON storage.objects FOR INSERT
-- WITH CHECK (bucket_id = 'rapporti-pdf' AND (storage.foldername(name))[1] = auth.jwt()->'app_metadata'->>'azienda_id');

-- Policy DELETE: negare sempre (PDF immutabili per audit trail)
-- CREATE POLICY "no_delete"
-- ON storage.objects FOR DELETE
-- USING (false);

-- Path structure: {azienda_id}/{rapporto_id}/{timestamp}.pdf
-- PDF è IMMUTABILE: una volta generato, mai modificato o rigenerato
