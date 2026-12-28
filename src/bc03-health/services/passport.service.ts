import { supabase } from '@/lib/supabase'
import type { Database } from '@/shared/types/supabase.types'
import type { HealthRecord } from './health.service'

export type PassportShare = Database['public']['Tables']['passport_shares']['Row']
export type Pet = Database['public']['Tables']['pets']['Row']

// El pasaporte publico lo arma la RPC `get_passport_by_hash` (migracion 037):
// devuelve un recorte de la mascota y los registros SIN `pet_id`.
export type PassportHealthRecord = Omit<HealthRecord, 'pet_id'>

export interface PassportData {
  share: { hash: string; expires_at: string }
  pet: Pick<
    Pet,
    | 'id'
    | 'name'
    | 'species'
    | 'breed'
    | 'birth_date'
    | 'sex'
    | 'weight_kg'
    | 'color_marks'
    | 'microchip_id'
    | 'photo_url'
  >
  healthRecords: PassportHealthRecord[]
}

// Genera un enlace de pasaporte compartido para una mascota (HU-011, RN-008).
// durationDays: 1-7 días. Default 7. El hash lo genera la DB con pgcrypto (migración 027).
export async function createPassportShare(
  petId: string,
  durationDays: 1 | 2 | 3 | 4 | 5 | 6 | 7 = 7,
): Promise<{ data: PassportShare | null; error: Error | null }> {
  const { data: shareId, error: rpcError } = await supabase.rpc('create_passport_share', {
    p_pet_id: petId,
    p_duration_days: durationDays,
  })
  if (rpcError || !shareId) return { data: null, error: rpcError }

  const { data, error } = await supabase
    .from('passport_shares')
    .select('*')
    .eq('id', shareId)
    .single()

  return { data, error }
}

// Carga el pasaporte publico por hash (RN-009). No requiere sesion.
// Usa la RPC `get_passport_by_hash` (SECURITY DEFINER, GRANT a `anon`): leer
// `pets` y `health_records` directo NO funciona sin sesion, porque su RLS es
// solo de dueno — la RPC es la unica via para el visitante anonimo.
// Devuelve null si el hash no existe o ya expiro.
export async function getPassportByHash(
  hash: string,
): Promise<{ data: PassportData | null; error: Error | null }> {
  const { data, error } = await supabase.rpc('get_passport_by_hash', { p_hash: hash })
  if (error) return { data: null, error }
  if (!data) return { data: null, error: null }

  const payload = data as unknown as {
    share: PassportData['share']
    pet: PassportData['pet']
    health_records: PassportHealthRecord[] | null
  }

  return {
    data: {
      share: payload.share,
      pet: payload.pet,
      healthRecords: payload.health_records ?? [],
    },
    error: null,
  }
}

// Elimina un share existente (el tutor revoca el enlace antes de que expire).
export async function deletePassportShare(shareId: string): Promise<{ error: Error | null }> {
  const { error } = await supabase.from('passport_shares').delete().eq('id', shareId)
  return { error }
}

// Lista todos los shares activos de una mascota (no expirados).
export async function getActiveShares(
  petId: string,
): Promise<{ data: PassportShare[]; error: Error | null }> {
  const { data, error } = await supabase
    .from('passport_shares')
    .select('*')
    .eq('pet_id', petId)
    .gt('expires_at', new Date().toISOString())
    .order('expires_at', { ascending: true })

  return { data: data ?? [], error }
}
