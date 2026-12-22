-- 040_storage_reports_bucket.sql
-- Bucket de fotos de reportes de mascotas perdidas y encontradas (HU-012, HU-014).
-- Se aplica en el SQL Editor de Supabase, igual que 018 (ver cómo se usa ese archivo).
--
-- Quien encuentra una mascota suele ser anónimo, así que anon puede SUBIR fotos. Para
-- acotar el abuso:
--   - Solo INSERT: nadie sin permisos puede pisar ni borrar archivos existentes.
--   - Sin policy de SELECT: el bucket es público, las fotos se ven por su URL, pero no se
--     puede listar el contenido del bucket.
--   - Tope de 3 MB y solo jpg, png o webp.
--   - Ruta obligatoria {uuid}/{archivo}.{ext}: el cliente genera el uuid de la carpeta.
--
-- Ruta: reports/{uuid}/{archivo}.{jpg|jpeg|png|webp}
--
-- Pendiente a futuro (no se resuelve acá): límite de subidas por IP o captcha, y un
-- proceso que borre fotos huérfanas (subidas sin reporte asociado).

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'reports', 'reports', true, 3145728,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "reports_insert_public"
  ON storage.objects FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    bucket_id = 'reports'
    AND array_length(storage.foldername(name), 1) = 1
    AND (storage.foldername(name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    AND lower(storage.extension(name)) IN ('jpg', 'jpeg', 'png', 'webp')
  );
