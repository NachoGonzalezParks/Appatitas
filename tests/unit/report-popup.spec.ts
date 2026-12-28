import { describe, expect, it } from 'vitest'
import { buildReportPopup } from '@/bc04-community/utils/report-popup'

const report = {
  id: 'r1',
  name: 'Firu',
  species: 'perro',
  breed: 'Mestizo',
  color: null,
  sex: null,
  incident_date: '2026-12-01',
  behavior: null,
  contact_phone: '351 123-4567',
  reward_ars: null,
  photo_url: null,
  neighborhood: null,
  lat: -31.4,
  lng: -64.1,
  distance_m: 812.4,
}

describe('buildReportPopup', () => {
  it('muestra los datos y el link de WhatsApp', () => {
    const el = buildReportPopup(report)
    expect(el.textContent).toContain('Firu')
    expect(el.textContent).toContain('01/12/2026')
    expect(el.textContent).toContain('812 m')
    expect(el.querySelector('a')?.href).toBe('https://wa.me/543511234567')
  })

  it('no interpreta HTML cargado por el usuario (XSS)', () => {
    const payload = '<img src=x onerror=alert(1)>'
    const el = buildReportPopup({ ...report, name: payload, species: payload, breed: payload })
    expect(el.querySelector('img')).toBeNull()
    expect(el.querySelector('strong')?.textContent).toBe(payload)
  })
})
