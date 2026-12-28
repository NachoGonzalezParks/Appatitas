import type { NavigationGuardWithThis } from 'vue-router'
import { authStore, hasRole, isAuthenticated, refreshRoles, whenAuthReady } from '@/stores/auth.store'

// Guard de autenticación (S0-06, Día 3).
// - Rutas con meta.public → acceso libre (sin sesión).
// - Rutas privadas → si no hay sesión, redirige a /login conservando el destino.
//
// La sesión ya está inicializada antes de montar la app (initAuth en main.ts),
// por lo que aquí el estado de auth es confiable en la primera navegación.
export const authGuard: NavigationGuardWithThis<undefined> = async (to) => {
  if (to.meta.public) return true

  // Espera a que la sesión inicial se restaure (evita el redirect prematuro a
  // /login en una recarga con sesión válida en localStorage).
  await whenAuthReady()

  if (!isAuthenticated()) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }

  // RN-004: sin email verificado no hay acceso completo a rutas privadas.
  if (!authStore.user?.email_confirmed_at) {
    return { name: 'email-verify', query: { email: authStore.user?.email ?? '' } }
  }

  // Rutas por rol (HU-018). Es solo navegación: los datos los protege la RLS.
  // Los roles pueden no estar cargados todavía justo después del login.
  const role = to.meta.role as string | undefined
  if (role && !hasRole(role)) {
    await refreshRoles()
    if (!hasRole(role)) return { name: 'access-denied' }
  }

  return true
}
