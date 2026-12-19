import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/stores/auth.store', () => ({ authStore: { user: null } })) // anónimo

const { createLostReport, createLocation } = vi.hoisted(() => ({
  createLostReport: vi.fn().mockResolvedValue({ data: { id: 'r1' }, error: null }),
  createLocation: vi.fn().mockResolvedValue({ data: { id: 'loc1' }, error: null }),
}))
vi.mock('@/bc04-community/services/lost-report.service', () => ({ createLostReport, createLocation }))

import FoundPetFormPage from '@/bc04-community/pages/FoundPetFormPage.vue'

const stubs = { global: { stubs: { RouterLink: RouterLinkStub, LocationPicker: true } } }

describe('FoundPetFormPage (HU-014)', () => {
  it('envía un reporte de encontrada con type=found y muestra agradecimiento', async () => {
    const wrapper = mount(FoundPetFormPage, stubs)
    await wrapper.find('input[type="tel"]').setValue('3511234567')
    await flushPromises()

    await wrapper.find('form').trigger('submit.prevent')
    await flushPromises()

    expect(createLostReport).toHaveBeenCalled()
    expect(createLostReport.mock.calls[0][0].type).toBe('found')
    expect(wrapper.text()).toContain('¡Gracias por ayudar!')
  })
})
