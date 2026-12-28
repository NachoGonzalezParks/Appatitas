import { supabase } from '@/lib/supabase'

// Galería comercial del Proveedor (HU-006). Las URLs viven en `providers.gallery_urls`.
// RN-017: máximo 6. (El CHECK de la migración 031 admite 10; manda el SDD.)
export const MAX_GALLERY_PHOTOS = 6
export const GALLERY_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

type GalleryResult = { urls: string[] | null; error: Error | null }

// Se relee de la base antes de escribir: la pantalla puede estar desactualizada.
async function readGallery(providerId: string): Promise<GalleryResult> {
  const { data, error } = await supabase
    .from('providers')
    .select('gallery_urls')
    .eq('id', providerId)
    .single()
  return { urls: data?.gallery_urls ?? null, error }
}

async function saveGallery(providerId: string, urls: string[]): Promise<GalleryResult> {
  const { data, error } = await supabase
    .from('providers')
    .update({ gallery_urls: urls, updated_at: new Date().toISOString() })
    .eq('id', providerId)
    .select('gallery_urls')
    .single()
  return { urls: data?.gallery_urls ?? null, error }
}

export async function uploadGalleryPhoto(providerId: string, file: File): Promise<GalleryResult> {
  const ext = GALLERY_TYPES[file.type]
  if (!ext) return { urls: null, error: new Error('Formato no admitido (JPG, PNG o WEBP).') }

  const current = await readGallery(providerId)
  if (current.error || !current.urls) return current
  if (current.urls.length >= MAX_GALLERY_PHOTOS) {
    return { urls: null, error: new Error(`Podés tener hasta ${MAX_GALLERY_PHOTOS} fotos.`) }
  }

  const bucket = supabase.storage.from('providers')
  const path = `${providerId}/gallery/${crypto.randomUUID()}.${ext}`
  const { error } = await bucket.upload(path, file, { contentType: file.type })
  if (error) return { urls: null, error }

  const saved = await saveGallery(providerId, [
    ...current.urls,
    bucket.getPublicUrl(path).data.publicUrl,
  ])
  if (saved.error) await bucket.remove([path]) // no dejar un archivo huérfano
  return saved
}

// Primero la base y después el archivo: si algo falla queda un huérfano, no una foto rota.
export async function deleteGalleryPhoto(providerId: string, url: string): Promise<GalleryResult> {
  const current = await readGallery(providerId)
  if (current.error || !current.urls) return current

  const saved = await saveGallery(providerId, current.urls.filter((u) => u !== url))
  const path = url.split('/providers/')[1]
  if (!saved.error && path) await supabase.storage.from('providers').remove([path])
  return saved
}
