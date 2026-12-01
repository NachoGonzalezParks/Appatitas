import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'

vi.mock('vue-router', () => ({
  useRoute: () => ({ params: { petId: 'p1' } }),
  useRouter: () => ({ push: vi.fn() }),
}))

const { getPet } = vi.hoisted(() => ({
  getPet: vi.fn().mockResolvedValue({ data: { id: 'p1', name: 'Baco' }, error: null }),
}))
vi.mock('@/bc02-profiles/services/pet.service', () => ({ getPet, PET_SPECIES: [] }))

const { getHealthRecords, deleteHealthRecord } = vi.hoisted(() => ({
  getHealthRecords: vi.fn(),
  deleteHealthRecord: vi.fn().mockResolvedValue({ error: null }),
}))
vi.mock('@/bc03-health/services/health.service', () => ({ getHealthRecords, deleteHealthRecord }))

import PetHealthPage from '@/bc03-health/pages/PetHealthPage.vue'

const stubs = { global: { stubs: { RouterLink: RouterLinkStub } } }

const record = {
  id: 'r1',
  pet_id: 'p1',
  type: 'vaccination',
  vaccine_type: 'Antirrábica',
  applied_date: '2026-01-01',
  next_due_date: '2026-12-01',
  vet_name: 'Dra. Pérez',
}

describe('PetHealthPage', () => {
  it('muestra los registros de salud de la mascota', async () => {
    getHealthRecords.mockResolvedValueOnce({ data: [record], error: null })
    const wrapper = mount(PetHealthPage, stubs)
    await flushPromises()

    expect(wrapper.text()).toContain('Salud de Baco')
    expect(wrapper.text()).toContain('Antirrábica')
    expect(wrapper.text()).toContain('01/01/2026') // fecha formateada
  })

  it('muestra el estado vacío cuando no hay registros', async () => {
    getHealthRecords.mockResolvedValueOnce({ data: [], error: null })
    const wrapper = mount(PetHealthPage, stubs)
    await flushPromises()

    expect(wrapper.text()).toContain('Todavía no hay registros')
  })

  it('elimina un registro tras confirmar', async () => {
    getHealthRecords.mockResolvedValueOnce({ data: [record], error: null })
    const wrapper = mount(PetHealthPage, stubs)
    await flushPromises()

    await wrapper.findAll('button').find((b) => b.text() === 'Eliminar')!.trigger('click')
    await wrapper.findAll('button').find((b) => b.text() === 'Sí')!.trigger('click')
    await flushPromises()

    expect(deleteHealthRecord).toHaveBeenCalledWith('r1')
    expect(wrapper.text()).toContain('Todavía no hay registros')
  })
})
