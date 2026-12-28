import { supabase } from '@/lib/supabase'
import { authStore } from '@/stores/auth.store'

// Aprobación de Proveedores (HU-020). La protección real es la RLS (`has_role`).
//
// PROVISORIO: el cambio y su registro en `admin_audit_log` son dos llamadas. Si falla la
// auditoría se revierte el cambio, pero no es atómico. dev1 tiene pedida una RPC que
// haga las dos cosas juntas, y el estado para poder rechazar.
export type ProviderStatus = 'pending_approval' | 'active'

function selectProviders(status: ProviderStatus) {
  return supabase
    .from('providers')
    .select(
      'id, business_name, description, categories, cuit_dni, radius_km, status, verified, created_at, locations(neighborhood, address)',
    )
    .eq('status', status)
    .order('created_at', { ascending: true })
}

export type AdminProvider = NonNullable<Awaited<ReturnType<typeof selectProviders>>['data']>[number]

export async function listProviders(
  status: ProviderStatus,
): Promise<{ data: AdminProvider[]; error: Error | null }> {
  const { data, error } = await selectProviders(status)
  return { data: data ?? [], error }
}

async function audit(action: string, providerId: string) {
  const adminId = authStore.user?.id
  if (!adminId) return new Error('Sin sesión')
  const { error } = await supabase
    .from('admin_audit_log')
    .insert({ admin_id: adminId, action, target_table: 'providers', target_id: providerId })
  return error
}

export async function approveProvider(id: string): Promise<{ error: Error | null }> {
  // El filtro por estado evita auditar dos veces si otro Admin ya lo aprobó.
  const { data, error } = await supabase
    .from('providers')
    .update({ status: 'active' })
    .eq('id', id)
    .eq('status', 'pending_approval')
    .select('id')
  if (error) return { error }
  if (data.length === 0) return { error: new Error('Ese proveedor ya no está pendiente.') }

  const auditError = await audit('provider_approved', id)
  if (auditError) {
    await supabase.from('providers').update({ status: 'pending_approval' }).eq('id', id)
  }
  return { error: auditError }
}

export async function setVerified(id: string, verified: boolean): Promise<{ error: Error | null }> {
  const { data, error } = await supabase
    .from('providers')
    .update({ verified })
    .eq('id', id)
    .eq('verified', !verified)
    .select('id')
  if (error) return { error }
  if (data.length === 0) return { error: new Error('El sello ya había cambiado.') }

  const auditError = await audit(verified ? 'verified_badge_granted' : 'verified_badge_revoked', id)
  if (auditError) await supabase.from('providers').update({ verified: !verified }).eq('id', id)
  return { error: auditError }
}
