import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'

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

import DewormingFormPage from '@/bc03-health/pages/DewormingFormPage.vue'

const stubs = { global: { stubs: { RouterLink: RouterLinkStub } } }

describe('DewormingFormPage', () => {
  it('calcula la próxima dosis (RN-010) y guarda con type "deworming"', async () => {
    const wrapper = mount(DewormingFormPage, stubs)

    await wrapper.find('input[type="date"]').setValue('2026-01-01')
    const selects = wrapper.findAll('select')
    await selects[0].setValue('interna') // tipo
    await selects[1].setValue('30') // frecuencia

    // next_due_date = 2026-01-01 + 30 días = 2026-01-31, mostrado en pantalla.
    expect(wrapper.text()).toContain('31/01/2026')

    await wrapper.find('form').trigger('submit.prevent')
    await flushPromises()

    expect(createHealthRecord).toHaveBeenCalledWith(
      expect.objectContaining({
        pet_id: 'p1',
        type: 'deworming',
        applied_date: '2026-01-01',
        next_due_date: '2026-01-31',
        frequency_days: 30,
        deworming_type: 'interna',
      }),
    )
  })
})
