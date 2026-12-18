import { supabase } from '@/lib/supabase'
import type { Database } from '@/shared/types/supabase.types'

export type HealthRecord = Database['public']['Tables']['health_records']['Row']
export type HealthRecordInsert = Database['public']['Tables']['health_records']['Insert']
export type HealthRecordType = 'vaccination' | 'deworming' | 'clinical_visit'

// Devuelve todos los registros de salud de una mascota ordenados por fecha descendente.
export async function getHealthRecords(
  petId: string,
  type?: HealthRecordType,
): Promise<{ data: HealthRecord[]; error: Error | null }> {
  let query = supabase
    .from('health_records')
    .select('*')
    .eq('pet_id', petId)
    .order('applied_date', { ascending: false })

  if (type) query = query.eq('type', type)

  const { data, error } = await query
  return { data: data ?? [], error }
}

// Devuelve un único registro de salud por id.
export async function getHealthRecord(
  id: string,
): Promise<{ data: HealthRecord | null; error: Error | null }> {
  const { data, error } = await supabase
    .from('health_records')
    .select('*')
    .eq('id', id)
    .maybeSingle()
  return { data, error }
}

export async function createHealthRecord(
  input: HealthRecordInsert,
): Promise<{ data: HealthRecord | null; error: Error | null }> {
  const { data, error } = await supabase
    .from('health_records')
    .insert(input)
    .select('*')
    .single()
  return { data, error }
}

export async function updateHealthRecord(
  id: string,
  input: Partial<HealthRecordInsert>,
): Promise<{ data: HealthRecord | null; error: Error | null }> {
  const { data, error } = await supabase
    .from('health_records')
    .update({ ...input, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('*')
    .single()
  return { data, error }
}

export async function deleteHealthRecord(id: string): Promise<{ error: Error | null }> {
  const { error } = await supabase.from('health_records').delete().eq('id', id)
  return { error }
}

// Pospone 7 días el vencimiento de un registro (RN-007).
export async function snoozeHealthRecord(id: string): Promise<{ error: Error | null }> {
  const { error } = await supabase.rpc('snooze_health_record', { p_record_id: id })
  return { error }
}

// Sube un adjunto clínico (HU-010 · RN-023) al bucket privado `health-records`.
// Convención de ruta (018_storage_buckets): health-records/{pet_id}/{record_id}/{archivo}
export async function uploadHealthAttachment(
  petId: string,
  recordId: string,
  file: File,
): Promise<{ path: string | null; error: Error | null }> {
  // Nombre saneado para evitar rutas/caracteres problemáticos.
  const safeName = file.name.replace(/[^\w.\-]+/g, '_')
  const path = `${petId}/${recordId}/${Date.now()}_${safeName}`
  const { error } = await supabase.storage
    .from('health-records')
    .upload(path, file, { contentType: file.type })
  if (error) return { path: null, error }
  return { path, error: null }
}

export interface HealthAttachment {
  name: string
  path: string
  url: string
}

// Lista los adjuntos de un registro con URLs firmadas temporales (HU-010).
// El bucket es privado: solo el tutor dueño puede listar/firmar (RLS 028).
export async function listHealthAttachments(
  petId: string,
  recordId: string,
): Promise<{ data: HealthAttachment[]; error: Error | null }> {
  const folder = `${petId}/${recordId}`
  const { data: files, error } = await supabase.storage.from('health-records').list(folder)
  if (error) return { data: [], error }

  // `list` incluye un placeholder sin id para la carpeta vacía; lo excluimos.
  const entries = (files ?? []).filter((f) => f.id !== null)
  if (entries.length === 0) return { data: [], error: null }

  const paths = entries.map((f) => `${folder}/${f.name}`)
  const { data: signed, error: signErr } = await supabase.storage
    .from('health-records')
    .createSignedUrls(paths, 60 * 10) // 10 minutos

  if (signErr) return { data: [], error: signErr }

  const result: HealthAttachment[] = (signed ?? [])
    .map((s, i) => ({
      name: entries[i].name.replace(/^\d+_/, ''), // quita el prefijo timestamp
      path: paths[i],
      url: s.signedUrl,
    }))
    .filter((a): a is HealthAttachment => a.url !== null)
  return { data: result, error: null }
}
