import { supabase } from '@/lib/supabase'
import { authStore } from '@/stores/auth.store'
import { signPetPhotos, uploadPetPhoto } from './pet-photo.service'
import type { Database } from '@/shared/types/supabase.types'

// Servicio de mascotas (HU-003 registro, HU-004 edición/baja).
export type Pet = Database['public']['Tables']['pets']['Row']
export type PetSpecies = Pet['species']

export const PET_SPECIES: { value: PetSpecies; label: string }[] = [
  { value: 'perro', label: 'Perro' },
  { value: 'gato', label: 'Gato' },
  { value: 'otro', label: 'Otro' },
]

export interface PetInput {
  name: string
  species: PetSpecies
  breed: string
  birth_date: string
  sex: string
  weight_kg: number | null
  color_marks: string | null
  microchip_id: string | null
}

export async function getPet(id: string): Promise<{ data: Pet | null; error: Error | null }> {
  const { data, error } = await supabase
    .from('pets')
    .select('*')
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle()
  if (error || !data) return { data: null, error }
  const [pet] = await signPetPhotos([data])
  return { data: pet, error: null }
}

function toRow(input: PetInput) {
  return {
    name: input.name.trim(),
    species: input.species,
    breed: input.breed.trim(),
    birth_date: input.birth_date || null,
    sex: input.sex || null,
    weight_kg: input.weight_kg,
    color_marks: input.color_marks?.trim() || null,
    microchip_id: input.microchip_id?.trim() || null,
  }
}

// `photoError`: la mascota se guardó pero la foto no. No va en `error` para que la
// pantalla no reintente el alta y duplique la mascota.
export interface PetSaveResult {
  data: Pet | null
  error: Error | null
  photoError: Error | null
}

export async function createPet(
  input: PetInput,
  photo: File | null,
): Promise<PetSaveResult> {
  const uid = authStore.user?.id
  if (!uid) return { data: null, error: new Error('Sin sesión'), photoError: null }

  const { data, error } = await supabase
    .from('pets')
    .insert({ user_id: uid, ...toRow(input) })
    .select('*')
    .single()
  if (error || !data) return { data: null, error, photoError: null }

  if (!photo) return { data, error: null, photoError: null }

  const { url, error: uploadError } = await uploadPetPhoto(data.id, photo)
  if (!url) return { data, error: null, photoError: uploadError }

  const { data: updated, error: updateError } = await supabase
    .from('pets')
    .update({ photo_url: url })
    .eq('id', data.id)
    .select('*')
    .single()
  return { data: updated ?? data, error: null, photoError: updateError }
}

export async function softDeletePet(id: string): Promise<{ error: Error | null }> {
  const { error } = await supabase.rpc('soft_delete_pet', { p_pet_id: id })
  return { error }
}

export async function updatePet(
  id: string,
  input: PetInput,
  photo: File | null,
): Promise<PetSaveResult> {
  let photoUrl: string | undefined
  let photoError: Error | null = null
  if (photo) {
    const { url, error: uploadError } = await uploadPetPhoto(id, photo)
    if (url) photoUrl = url
    else photoError = uploadError
  }

  const { data, error } = await supabase
    .from('pets')
    .update({
      ...toRow(input),
      updated_at: new Date().toISOString(),
      ...(photoUrl ? { photo_url: photoUrl } : {}),
    })
    .eq('id', id)
    .select('*')
    .single()
  return { data, error, photoError }
}
