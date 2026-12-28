import { beforeEach, describe, expect, it, vi } from 'vitest'

const { update, updated, insert } = vi.hoisted(() => ({
  update: vi.fn(), updated: vi.fn(), insert: vi.fn(),
}))
vi.mock('@/stores/auth.store', () => ({ authStore: { user: { id: 'admin1' } } }))
vi.mock('@/lib/supabase', () => {
  const q: Record<string, unknown> = { select: updated }
  q.eq = () => q
  q.update = (v: unknown) => { update(v); return q }
  return { supabase: { from: (t: string) => (t === 'admin_audit_log' ? { insert } : q) } }
})

import { approveProvider, setVerified } from '@/bc01-identity/services/admin-provider.service'

describe('admin-provider.service (HU-020)', () => {
  beforeEach(() => vi.resetAllMocks())

  it('aprueba y registra la acción', async () => {
    updated.mockResolvedValueOnce({ data: [{ id: 'pr1' }], error: null })
    insert.mockResolvedValueOnce({ error: null })
    expect((await approveProvider('pr1')).error).toBeNull()
    expect(update).toHaveBeenCalledWith({ status: 'active' })
    expect(insert).toHaveBeenCalledWith({
      admin_id: 'admin1', action: 'provider_approved', target_table: 'providers', target_id: 'pr1',
    })
  })

  it('revierte la aprobación si no se pudo auditar', async () => {
    updated.mockResolvedValueOnce({ data: [{ id: 'pr1' }], error: null })
    insert.mockResolvedValueOnce({ error: new Error('audit') })
    expect((await approveProvider('pr1')).error?.message).toBe('audit')
    expect(update).toHaveBeenLastCalledWith({ status: 'pending_approval' })
  })

  it('no audita si otro Admin ya lo había aprobado', async () => {
    updated.mockResolvedValueOnce({ data: [], error: null })
    expect((await approveProvider('pr1')).error).toBeTruthy()
    expect(insert).not.toHaveBeenCalled()
  })

  it('otorga el sello Verificado', async () => {
    updated.mockResolvedValueOnce({ data: [{ id: 'pr1' }], error: null })
    insert.mockResolvedValueOnce({ error: null })
    await setVerified('pr1', true)
    expect(insert.mock.calls[0][0].action).toBe('verified_badge_granted')
  })
})
