import { supabase } from '@/lib/supabase'
import { authStore } from '@/stores/auth.store'

// Servicio del panel de configuración de alertas de salud (HU-009 · GAP-010).
// Opera sobre users.alert_preferences (JSONB · migración 023). El cron de salud
// (health-alerts-cron) lee estas preferencias antes de notificar.

// Categorías configurables desde el panel. clinical_visit no se configura: el cron
// siempre notifica las consultas con próxima cita.
export type AlertPreferences = {
  vaccination: boolean
  deworming: boolean
}

export const DEFAULT_PREFERENCES: AlertPreferences = { vaccination: true, deworming: true }

function currentUserId(): string | null {
  return authStore.user?.id ?? null
}

// Normaliza lo que venga del JSONB: cualquier valor que no sea false cuenta como
// activo (mismo criterio que shouldNotify en el cron).
function normalize(raw: unknown): AlertPreferences {
  const prefs = (raw ?? {}) as Record<string, unknown>
  return {
    vaccination: prefs.vaccination !== false,
    deworming: prefs.deworming !== false,
  }
}

export async function getAlertPreferences(): Promise<{
  data: AlertPreferences
  error: Error | null
}> {
  const uid = currentUserId()
  if (!uid) return { data: { ...DEFAULT_PREFERENCES }, error: new Error('Sin sesión') }

  const { data, error } = await supabase
    .from('users')
    .select('alert_preferences')
    .eq('id', uid)
    .maybeSingle()

  if (error) return { data: { ...DEFAULT_PREFERENCES }, error }
  return { data: normalize(data?.alert_preferences), error: null }
}

export async function saveAlertPreferences(
  prefs: AlertPreferences,
): Promise<{ error: Error | null }> {
  const uid = currentUserId()
  if (!uid) return { error: new Error('Sin sesión') }

  const { error } = await supabase
    .from('users')
    .update({ alert_preferences: prefs, updated_at: new Date().toISOString() })
    .eq('id', uid)

  return { error }
}
