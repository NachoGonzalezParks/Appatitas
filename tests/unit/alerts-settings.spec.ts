import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'

const { getAlertPreferences, saveAlertPreferences } = vi.hoisted(() => ({
  getAlertPreferences: vi
    .fn()
    .mockResolvedValue({ data: { vaccination: true, deworming: false }, error: null }),
  saveAlertPreferences: vi.fn().mockResolvedValue({ error: null }),
}))
vi.mock('@/bc03-health/services/alerts.service', () => ({
  getAlertPreferences,
  saveAlertPreferences,
  DEFAULT_PREFERENCES: { vaccination: true, deworming: true },
}))

import AlertsSettingsPage from '@/bc03-health/pages/AlertsSettingsPage.vue'

const stubs = { global: { stubs: { RouterLink: RouterLinkStub } } }

describe('AlertsSettingsPage', () => {
  it('carga las preferencias guardadas del Tutor', async () => {
    const wrapper = mount(AlertsSettingsPage, stubs)
    await flushPromises()

    const checkboxes = wrapper.findAll('input[type="checkbox"]')
    expect((checkboxes[0].element as HTMLInputElement).checked).toBe(true) // vacunas
    expect((checkboxes[1].element as HTMLInputElement).checked).toBe(false) // desparasitación
  })

  it('guarda las preferencias modificadas', async () => {
    const wrapper = mount(AlertsSettingsPage, stubs)
    await flushPromises()

    // Reactiva desparasitación y guarda.
    await wrapper.findAll('input[type="checkbox"]')[1].setValue(true)
    await wrapper.find('form').trigger('submit.prevent')
    await flushPromises()

    expect(saveAlertPreferences).toHaveBeenCalledWith({ vaccination: true, deworming: true })
    expect(wrapper.text()).toContain('Preferencias guardadas')
  })
})
