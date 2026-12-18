import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { getActiveShares, createPassportShare, deletePassportShare } = vi.hoisted(() => ({
  getActiveShares: vi.fn().mockResolvedValue({ data: [], error: null }),
  createPassportShare: vi.fn(),
  deletePassportShare: vi.fn().mockResolvedValue({ error: null }),
}))
vi.mock('@/bc03-health/services/passport.service', () => ({
  getActiveShares,
  createPassportShare,
  deletePassportShare,
}))

import PassportShareCard from '@/bc03-health/components/PassportShareCard.vue'

describe('PassportShareCard', () => {
  beforeEach(() => {
    getActiveShares.mockResolvedValue({ data: [], error: null })
  })

  it('genera un enlace y lo muestra en la lista', async () => {
    createPassportShare.mockResolvedValueOnce({
      data: { id: 's1', hash: 'xyz', expires_at: '2030-01-01T00:00:00Z' },
      error: null,
    })
    const wrapper = mount(PassportShareCard, { props: { petId: 'p1' } })

    // Abre el panel y genera.
    await wrapper.find('button.toggle').trigger('click')
    await flushPromises()
    await wrapper
      .findAll('button')
      .find((b) => b.text().includes('Generar'))!
      .trigger('click')
    await flushPromises()

    expect(createPassportShare).toHaveBeenCalledWith('p1', 7)
    const url = wrapper.find('input.url').element as HTMLInputElement
    expect(url.value).toContain('/passport/xyz')
  })

  it('revoca un enlace activo', async () => {
    getActiveShares.mockResolvedValueOnce({
      data: [{ id: 's9', hash: 'rev', expires_at: '2030-01-01T00:00:00Z' }],
      error: null,
    })
    const wrapper = mount(PassportShareCard, { props: { petId: 'p1' } })
    await wrapper.find('button.toggle').trigger('click')
    await flushPromises()

    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Revocar')!
      .trigger('click')
    await flushPromises()

    expect(deletePassportShare).toHaveBeenCalledWith('s9')
    expect(wrapper.text()).toContain('No hay enlaces activos')
  })
})
