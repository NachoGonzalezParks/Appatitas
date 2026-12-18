import { describe, expect, it } from 'vitest'
import { isValidIsoDate, todayIso } from '@/shared/validation/date'

describe('isValidIsoDate', () => {
  it('acepta una fecha ISO válida', () => {
    expect(isValidIsoDate('2026-03-15')).toBe(true)
  })

  it('rechaza año de 6 dígitos (el bug de QA)', () => {
    expect(isValidIsoDate('202111-01-01')).toBe(false)
  })

  it('rechaza string vacío y formatos no ISO', () => {
    expect(isValidIsoDate('')).toBe(false)
    expect(isValidIsoDate('15/03/2026')).toBe(false)
    expect(isValidIsoDate('2026-3-5')).toBe(false)
  })

  it('rechaza fechas de calendario imposibles', () => {
    expect(isValidIsoDate('2026-02-31')).toBe(false)
    expect(isValidIsoDate('2026-13-01')).toBe(false)
  })

  it('respeta min y max', () => {
    expect(isValidIsoDate('2026-01-01', { min: '2026-02-01' })).toBe(false)
    expect(isValidIsoDate('2030-01-01', { max: '2026-12-31' })).toBe(false)
    expect(isValidIsoDate('2026-06-01', { min: '2026-01-01', max: '2026-12-31' })).toBe(true)
  })

  it('todayIso devuelve yyyy-mm-dd', () => {
    expect(todayIso()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})
