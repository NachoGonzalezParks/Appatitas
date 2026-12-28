import { describe, expect, it, vi } from 'vitest'

const { rows, upsert } = vi.hoisted(() => ({ rows: vi.fn(), upsert: vi.fn() }))
vi.mock('@/lib/supabase', () => ({
  supabase: { from: () => ({ select: () => ({ eq: rows }), upsert }) },
}))

import {
  ALL_BLOCKS,
  blocksBetween,
  getWeek,
  saveWeek,
  summarize,
} from '@/bc02-profiles/services/schedule.service'

describe('schedule.service (RN-018)', () => {
  it('divide el día en bloques de 30 minutos', () => {
    expect(ALL_BLOCKS).toHaveLength(48)
    expect(ALL_BLOCKS[0]).toEqual({ start: '00:00', end: '00:30' })
    expect(ALL_BLOCKS[47]).toEqual({ start: '23:30', end: '24:00' })
    expect(blocksBetween('09:00', '10:00').map((b) => b.start)).toEqual(['09:00', '09:30'])
  })

  it('resume franjas separadas sin modificar los bloques', () => {
    const blocks = [...blocksBetween('09:00', '13:00'), ...blocksBetween('16:00', '20:00')]
    expect(summarize(blocks)).toBe('09:00–13:00, 16:00–20:00')
    expect(blocks[0].end).toBe('09:30')
  })

  it('completa los 7 días y deja cerrados los no cargados', async () => {
    rows.mockResolvedValueOnce({
      data: [{ day_of_week: 1, is_closed: false, blocks: [{ start: '09:00', end: '09:30' }] }],
      error: null,
    })
    const { data } = await getWeek('pr1')
    expect(data).toHaveLength(7)
    expect(data![1]).toEqual({ day: 1, isClosed: false, blocks: [{ start: '09:00', end: '09:30' }] })
    expect(data![0].isClosed).toBe(true)
  })

  it('guarda la semana en un solo upsert y vacía los días cerrados', async () => {
    upsert.mockResolvedValueOnce({ error: null })
    await saveWeek('pr1', [{ day: 0, isClosed: true, blocks: blocksBetween('09:00', '10:00') }])
    expect(upsert).toHaveBeenCalledTimes(1)
    expect(upsert.mock.calls[0][0][0]).toMatchObject({ day_of_week: 0, is_closed: true, blocks: [] })
  })
})
