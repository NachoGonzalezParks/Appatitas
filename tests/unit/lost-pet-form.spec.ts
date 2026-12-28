import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'

vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@/stores/auth.store', () => ({ authStore: { user: { id: 'u1' } } }))
vi.mock('@/stores/pet.store', () => ({ petStore: { pets: [] }, loadPets: vi.fn() }))

const { createLostReport, createLocation, uploadReportPhoto } = vi.hoisted(() => ({
  createLostReport: vi.fn().mockResolvedValue({ data: { id: 'r1' }, error: null }),
  createLocation: vi.fn().mockResolvedValue({ data: { id: 'loc1' }, error: null }),
  uploadReportPhoto: vi.fn().mockResolvedValue({ url: 'https://x/f.jpg', error: null }),
}))
vi.mock('@/bc04-community/services/lost-report.service', () => ({
  createLostReport,
  createLocation,
  uploadReportPhoto,
}))

import LostPetFormPage from '@/bc04-community/pages/LostPetFormPage.vue'

const stubs = { global: { stubs: { RouterLink: RouterLinkStub, LocationPicker: true } } }

describe('LostPetFormPage (HU-012)', () => {
  it('publica un reporte de perdida con type=lost', async () => {
    const wrapper = mount(LostPetFormPage, stubs)
    await wrapper.find('input[type="text"]').setValue('Firulais') // nombre
    await wrapper.find('input[type="tel"]').setValue('3511234567') // teléfono
    await flushPromises()

    await wrapper.find('form').trigger('submit.prevent')
    await flushPromises()

    expect(createLostReport).toHaveBeenCalled()
    const payload = createLostReport.mock.calls[0][0]
    expect(payload.type).toBe('lost')
    expect(payload.name).toBe('Firulais')
    expect(payload.user_id).toBe('u1')
  })
})
