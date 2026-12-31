-- 042_storage_providers_limites.sql
-- Límites del bucket `providers` (galería comercial, HU-006): 5 MB por foto y solo
-- jpg, png o webp. En 018 se creó sin límites.
-- Se aplica en el SQL Editor de Supabase, igual que 018 (ver cómo se usa ese archivo).
--
-- - Los formatos son los que admite el front (gallery.service.ts).
-- - 5 MB por archivo, igual que `health-records`. El SDD no fija un tamaño.
-- - Solo afecta subidas nuevas: no borra ni modifica archivos existentes.
-- - No cambia las policies: lectura pública y escritura solo del dueño (018).
-- - El máximo de 6 fotos (RN-017) no se controla acá: es por proveedor, no por archivo.
--
-- Es idempotente. Si el bucket no existe, lo crea con la misma configuración.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'providers', 'providers', true, 5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  file_size_limit    = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;
