import { supabase } from '@/lib/supabase'
import { authStore, refreshRoles } from '@/stores/auth.store'
import { createLocation } from '@/bc04-community/services/lost-report.service'
import type { Database } from '@/shared/types/supabase.types'

// Perfil comercial del Proveedor (HU-005).
export type Provider = Database['public']['Tables']['providers']['Row']

// Categorías de HU-016 / database.md (selector múltiple).
export const PROVIDER_CATEGORIES = [
  'Peluquería',
  'Paseos',
  'Guardería',
  'Veterinaria',
  'Adiestramiento',
] as const

export interface ProviderInput {
  businessName: string
  description: string
  categories: string[]
  cuitDni: string
  radiusKm: number
  location: { lat: number; lng: number; address: string | null; neighborhood: string | null }
}

// Perfil del usuario logueado, o null si todavía no lo creó. `providers.user_id` no
// es UNIQUE en la base: con `limit(1)` un duplicado no rompe la pantalla.
export async function getMyProvider(): Promise<{ data: Provider | null; error: Error | null }> {
  const uid = authStore.user?.id
  if (!uid) return { data: null, error: new Error('Sin sesión') }
  const { data, error } = await supabase
    .from('providers')
    .select('*')
    .eq('user_id', uid)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle()
  return { data, error }
}

// Suma el rol `provider` sin tocar `tutor` (RFC-002).
export async function ensureProviderRole(): Promise<{ error: Error | null }> {
  const uid = authStore.user?.id
  if (!uid) return { error: new Error('Sin sesión') }
  const { error } = await supabase
    .from('user_roles')
    .upsert({ user_id: uid, role: 'provider' }, { onConflict: 'user_id,role', ignoreDuplicates: true })
  if (!error) await refreshRoles()
  return { error }
}

// Alta: ubicación → proveedor → rol. Se puede reintentar: si el perfil ya existe (por
// ejemplo, porque falló el último paso) no crea otro, solo completa el rol.
// `status` lo fija la base en `pending_approval` (RN-025, migración 041).
export async function registerProvider(
  input: ProviderInput,
): Promise<{ data: Provider | null; error: Error | null }> {
  const uid = authStore.user?.id
  if (!uid) return { data: null, error: new Error('Sin sesión') }

  const existing = await getMyProvider()
  if (existing.error) return existing
  let provider = existing.data

  if (!provider) {
    const location = await createLocation(input.location)
    if (location.error || !location.data) return { data: null, error: location.error }

    const { data, error } = await supabase
      .from('providers')
      .insert({
        user_id: uid,
        business_name: input.businessName.trim(),
        description: input.description.trim(),
        categories: input.categories,
        cuit_dni: input.cuitDni.trim(),
        radius_km: input.radiusKm,
        location_id: location.data.id,
      })
      .select('*')
      .single()
    if (error || !data) return { data: null, error }
    provider = data
  }

  const { error: roleError } = await ensureProviderRole()
  if (roleError) return { data: null, error: roleError }
  return { data: provider, error: null }
}
