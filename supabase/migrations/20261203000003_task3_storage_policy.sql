-- TASK 3 — Storage policy per foto-lavorazioni bucket
-- ============================================================

-- NOTA: Il bucket "foto-lavorazioni" deve essere creato manualmente su Supabase
-- Console: Storage → Create a new bucket → "foto-lavorazioni" (public = false, file size limit = 50MB)

-- Le policy sotto devono essere applicate al bucket "foto-lavorazioni":

-- Policy SELECT: consenti lettura solo se il path inizia con la propria azienda_id
-- (da fare in Supabase Console → foto-lavorazioni → Policies → New policy)
-- CREATE POLICY "read_own_organization"
-- ON storage.objects FOR SELECT
-- USING (bucket_id = 'foto-lavorazioni' AND (storage.foldername(name))[1] = auth.jwt()->'app_metadata'->>'azienda_id');

-- Policy INSERT: consenti upload solo se il path inizia con la propria azienda_id
-- CREATE POLICY "upload_own_organization"
-- ON storage.objects FOR INSERT
-- WITH CHECK (bucket_id = 'foto-lavorazioni' AND (storage.foldername(name))[1] = auth.jwt()->'app_metadata'->>'azienda_id');

-- Policy DELETE: consenti delete solo se il path inizia con la propria azienda_id
-- CREATE POLICY "delete_own_organization"
-- ON storage.objects FOR DELETE
-- USING (bucket_id = 'foto-lavorazioni' AND (storage.foldername(name))[1] = auth.jwt()->'app_metadata'->>'azienda_id');

-- Path structure: {azienda_id}/{cantiere_id}/{lavorazione_id}/{timestamp}.jpg
