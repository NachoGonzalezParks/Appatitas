import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'

vi.mock('vue-router', () => ({
  useRoute: () => ({ params: { hash: 'abc' } }),
}))

const { getPassportByHash } = vi.hoisted(() => ({ getPassportByHash: vi.fn() }))
vi.mock('@/bc03-health/services/passport.service', () => ({ getPassportByHash }))

import PassportPage from '@/bc03-health/pages/PassportPage.vue'

const stubs = { global: { stubs: { RouterLink: RouterLinkStub } } }

describe('PassportPage (público)', () => {
  it('muestra "no disponible" si el enlace expiró o no existe', async () => {
    getPassportByHash.mockResolvedValueOnce({ data: null, error: null })
    const wrapper = mount(PassportPage, stubs)
    await flushPromises()

    expect(wrapper.text()).toContain('Enlace no disponible')
  })

  it('renderiza el pasaporte con la mascota y su historial', async () => {
    getPassportByHash.mockResolvedValueOnce({
      data: {
        share: { id: 's1', hash: 'abc', expires_at: '2030-01-01T00:00:00Z' },
        pet: {
          id: 'p1',
          name: 'Baco',
          species: 'perro',
          breed: 'Mestizo',
          birth_date: '2021-05-10',
          sex: 'macho',
          weight_kg: 12,
          color_marks: null,
          microchip_id: null,
          photo_url: null,
        },
        healthRecords: [
          {
            id: 'r1',
            pet_id: 'p1',
            type: 'vaccination',
            vaccine_type: 'Antirrábica',
            applied_date: '2026-01-01',
            next_due_date: '2026-12-01',
            vet_name: 'Dra. Pérez',
          },
        ],
      },
      error: null,
    })
    const wrapper = mount(PassportPage, stubs)
    await flushPromises()

    expect(wrapper.text()).toContain('Baco')
    expect(wrapper.text()).toContain('Antirrábica')
    expect(wrapper.text()).toContain('Historial de salud')
  })
})
