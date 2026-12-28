import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/stores/auth.store', () => ({ authStore: { user: null } }))

const { getLostReports, getLostReportsNear } = vi.hoisted(() => ({
  getLostReports: vi.fn(),
  getLostReportsNear: vi.fn().mockResolvedValue({ data: [], error: null }),
}))
vi.mock('@/bc04-community/services/lost-report.service', () => ({ getLostReports, getLostReportsNear }))

import CommunityMapPage from '@/bc04-community/pages/CommunityMapPage.vue'

const stubs = { global: { stubs: { RouterLink: RouterLinkStub, ReportCard: true, CommunityMap: true } } }

const report = {
  id: 'r1',
  name: 'Firulais',
  species: 'perro',
  incident_date: '2026-12-01',
  locations: null,
}

describe('CommunityMapPage (HU-013)', () => {
  it('lista reportes activos', async () => {
    getLostReports.mockResolvedValueOnce({ data: [report], error: null })
    const wrapper = mount(CommunityMapPage, stubs)
    await flushPromises()

    expect(wrapper.text()).not.toContain('No hay reportes activos')
    expect(getLostReports).toHaveBeenCalled()
  })

  it('muestra estado vacío sin reportes', async () => {
    getLostReports.mockResolvedValueOnce({ data: [], error: null })
    const wrapper = mount(CommunityMapPage, stubs)
    await flushPromises()

    expect(wrapper.text()).toContain('No hay reportes activos')
  })
})
