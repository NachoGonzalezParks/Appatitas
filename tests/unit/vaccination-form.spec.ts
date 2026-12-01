import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'

// Aislamos el router y el servicio de salud (igual patrón que login-page.spec).
vi.mock('vue-router', () => ({
  useRoute: () => ({ params: { petId: 'p1' } }),
  useRouter: () => ({ push: vi.fn() }),
}))

const { createHealthRecord, updateHealthRecord, getHealthRecord } = vi.hoisted(() => ({
  createHealthRecord: vi.fn().mockResolvedValue({ data: { id: 'r1' }, error: null }),
  updateHealthRecord: vi.fn().mockResolvedValue({ data: { id: 'r1' }, error: null }),
  getHealthRecord: vi.fn().mockResolvedValue({ data: null, error: null }),
}))
vi.mock('@/bc03-health/services/health.service', () => ({
  createHealthRecord,
  updateHealthRecord,
  getHealthRecord,
}))

import VaccinationFormPage from '@/bc03-health/pages/VaccinationFormPage.vue'

const stubs = { global: { stubs: { RouterLink: RouterLinkStub } } }

describe('VaccinationFormPage', () => {
  it('renderiza el formulario de vacuna con los tipos sugeridos', () => {
    const wrapper = mount(VaccinationFormPage, stubs)
    expect(wrapper.text()).toContain('Nueva vacuna')
    const options = wrapper.find('select').findAll('option').map((o) => o.text())
    expect(options).toContain('Antirrábica')
  })

  it('guarda la vacuna con type "vaccination" y el pet_id de la ruta', async () => {
    const wrapper = mount(VaccinationFormPage, stubs)
    const dates = wrapper.findAll('input[type="date"]')
    await dates[0].setValue('2026-01-01') // fecha de aplicación
    await wrapper.find('select').setValue('Antirrábica')
    await dates[1].setValue('2026-12-01') // próximo vencimiento

    await wrapper.find('form').trigger('submit.prevent')
    await flushPromises()

    expect(createHealthRecord).toHaveBeenCalledWith(
      expect.objectContaining({
        pet_id: 'p1',
        type: 'vaccination',
        vaccine_type: 'Antirrábica',
        applied_date: '2026-01-01',
        next_due_date: '2026-12-01',
      }),
    )
  })
})
