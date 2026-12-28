import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/stores/auth.store', () => ({ authStore: { user: { id: 'owner1' } } }))

const { closeLostReport } = vi.hoisted(() => ({
  closeLostReport: vi.fn().mockResolvedValue({ error: null }),
}))
vi.mock('@/bc04-community/services/lost-report.service', () => ({ closeLostReport }))

import ReportCard from '@/bc04-community/components/ReportCard.vue'

const report = {
  id: 'r1',
  user_id: 'owner1',
  name: 'Firu',
  species: 'perro',
  incident_date: '2026-12-01',
  contact_phone: '351 123-4567',
  locations: null,
  photo_url: null,
  breed: null,
  color: null,
  reward_ars: null,
  behavior: null,
}

describe('ReportCard', () => {
  it('arma el link de WhatsApp normalizado (54 + dígitos)', () => {
    const wrapper = mount(ReportCard, { props: { report: report as never } })
    expect(wrapper.find('a.wa').attributes('href')).toBe('https://wa.me/543511234567')
  })

  it('el dueño puede marcar encontrada y emite closed', async () => {
    const wrapper = mount(ReportCard, { props: { report: report as never } })
    await wrapper.find('button.close-btn').trigger('click')
    await flushPromises()

    expect(closeLostReport).toHaveBeenCalledWith('r1')
    expect(wrapper.emitted('closed')).toBeTruthy()
  })
})
