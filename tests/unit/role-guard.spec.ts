import { beforeEach, describe, expect, it, vi } from 'vitest'

const { hasRole, refreshRoles } = vi.hoisted(() => ({ hasRole: vi.fn(), refreshRoles: vi.fn() }))
vi.mock('@/stores/auth.store', () => ({
  authStore: { user: { email_confirmed_at: '2026-01-01' } },
  isAuthenticated: () => true,
  whenAuthReady: () => Promise.resolve(),
  hasRole,
  refreshRoles,
}))
import { authGuard } from '@/router/guards'

const go = () => (authGuard as (to: unknown) => unknown)({ meta: { role: 'admin' }, fullPath: '/x' })

describe('guard por rol (HU-018)', () => {
  beforeEach(() => vi.resetAllMocks())
  it('niega el acceso sin el rol', async () => {
    hasRole.mockReturnValue(false)
    expect(await go()).toEqual({ name: 'access-denied' })
  })
  it('relee los roles si todavía no estaban cargados', async () => {
    hasRole.mockReturnValueOnce(false).mockReturnValueOnce(true)
    expect(await go()).toBe(true)
    expect(refreshRoles).toHaveBeenCalled()
  })
})
