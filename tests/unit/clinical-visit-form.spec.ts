import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'

vi.mock('vue-router', () => ({
  useRoute: () => ({ params: { petId: 'p1' } }),
  useRouter: () => ({ push: vi.fn() }),
}))

const {
  createHealthRecord,
  updateHealthRecord,
  getHealthRecord,
  uploadHealthAttachment,
  listHealthAttachments,
} = vi.hoisted(() => ({
  createHealthRecord: vi.fn().mockResolvedValue({ data: { id: 'r1' }, error: null }),
  updateHealthRecord: vi.fn().mockResolvedValue({ data: { id: 'r1' }, error: null }),
  getHealthRecord: vi.fn().mockResolvedValue({ data: null, error: null }),
  uploadHealthAttachment: vi.fn().mockResolvedValue({ path: 'ok', error: null }),
  listHealthAttachments: vi.fn().mockResolvedValue({ data: [], error: null }),
}))
vi.mock('@/bc03-health/services/health.service', () => ({
  createHealthRecord,
  updateHealthRecord,
  getHealthRecord,
  uploadHealthAttachment,
  listHealthAttachments,
}))

import ClinicalVisitFormPage from '@/bc03-health/pages/ClinicalVisitFormPage.vue'

const stubs = { global: { stubs: { RouterLink: RouterLinkStub } } }

describe('ClinicalVisitFormPage', () => {
  it('guarda la consulta con type "clinical_visit" y motivo', async () => {
    const wrapper = mount(ClinicalVisitFormPage, stubs)

    await wrapper.find('input[type="date"]').setValue('2026-03-10')
    await wrapper.find('input[type="text"]').setValue('Control anual') // motivo (primer text)

    await wrapper.find('form').trigger('submit.prevent')
    await flushPromises()

    expect(createHealthRecord).toHaveBeenCalledWith(
      expect.objectContaining({
        pet_id: 'p1',
        type: 'clinical_visit',
        applied_date: '2026-03-10',
        visit_reason: 'Control anual',
      }),
    )
  })

  it('no permite guardar sin motivo', async () => {
    const wrapper = mount(ClinicalVisitFormPage, stubs)
    const submit = wrapper.find('button[type="submit"]')
    expect(submit.attributes('disabled')).toBeDefined()
  })
})
