import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/stores/auth.store', () => ({ authStore: { user: null } })) // anónimo

const { createFoundReport, uploadReportPhoto } = vi.hoisted(() => ({
  createFoundReport: vi.fn().mockResolvedValue({ data: 'r1', error: null }),
  uploadReportPhoto: vi.fn().mockResolvedValue({ url: 'https://x/f.jpg', error: null }),
}))
vi.mock('@/bc04-community/services/lost-report.service', () => ({
  createFoundReport,
  uploadReportPhoto,
}))

import FoundPetFormPage from '@/bc04-community/pages/FoundPetFormPage.vue'
import LocationPicker from '@/bc04-community/components/LocationPicker.vue'

const stubs = { global: { stubs: { RouterLink: RouterLinkStub, LocationPicker: true } } }

describe('FoundPetFormPage (HU-014)', () => {
  it('envía el reporte por la RPC create_found_report y agradece', async () => {
    const wrapper = mount(FoundPetFormPage, stubs)
    await wrapper.find('input[type="tel"]').setValue('3511234567')
    await flushPromises()

    await wrapper.find('form').trigger('submit.prevent')
    await flushPromises()

    expect(createFoundReport).toHaveBeenCalled()
    expect(createFoundReport.mock.calls[0][0].contactPhone).toBe('3511234567')
    expect(wrapper.text()).toContain('¡Gracias por ayudar!')
  })

  it('manda lat/lng cuando el visitante marca la ubicación (reporte anónimo con punto)', async () => {
    createFoundReport.mockClear()
    const wrapper = mount(FoundPetFormPage, stubs)
    await wrapper.find('input[type="tel"]').setValue('3511234567')
    wrapper
      .findComponent(LocationPicker)
      .vm.$emit('update:location', { lat: -31.42, lng: -64.18, address: null, neighborhood: 'Centro' })
    await flushPromises()

    await wrapper.find('form').trigger('submit.prevent')
    await flushPromises()

    const payload = createFoundReport.mock.calls[0][0]
    expect(payload.lat).toBe(-31.42)
    expect(payload.lng).toBe(-64.18)
    expect(payload.neighborhood).toBe('Centro')
  })
})
