import { supabase } from '@/lib/supabase'
import { authStore } from '@/stores/auth.store'

// Fotos de mascota (HU-003). El bucket `pets` es PRIVADO y su policy (018) exige que
// la primera carpeta sea el id del USUARIO, no el de la mascota.
const BUCKET = 'pets'
const SIGNED_URL_SECONDS = 60 * 60

// Sube la foto (única · RN-024) y devuelve la URL que se guarda en `pets.photo_url`.
// Esa URL no se puede mostrar tal cual (bucket privado): ver `signPetPhotos`.
export async function uploadPetPhoto(
  petId: string,
  file: File,
): Promise<{ url: string | null; error: Error | null }> {
  const uid = authStore.user?.id
  if (!uid) return { url: null, error: new Error('Sin sesión') }

  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase()
  const path = `${uid}/${petId}/photo.${ext}`
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { upsert: true, contentType: file.type })
  if (error) return { url: null, error }
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path)
  return { url: `${data.publicUrl}?v=${Date.now()}`, error: null }
}

// Ruta dentro del bucket a partir de la URL guardada.
export function petPhotoPath(url: string | null): string | null {
  const path = url?.split(`/${BUCKET}/`)[1]?.split('?')[0]
  return path ? decodeURIComponent(path) : null
}

// Reemplaza `photo_url` por una URL firmada temporal que el dueño sí puede ver.
// Solo para mostrar: no guardar el resultado, porque vence.
export async function signPetPhotos<T extends { photo_url: string | null }>(
  pets: T[],
): Promise<T[]> {
  const paths = pets.map((p) => petPhotoPath(p.photo_url))
  const toSign = paths.filter((p): p is string => p !== null)
  if (toSign.length === 0) return pets

  const { data } = await supabase.storage.from(BUCKET).createSignedUrls(toSign, SIGNED_URL_SECONDS)
  const signed = new Map((data ?? []).map((s) => [s.path, s.error ? null : s.signedUrl]))
  return pets.map((pet, i) => {
    const path = paths[i]
    return path ? { ...pet, photo_url: signed.get(path) ?? null } : pet
  })
}
