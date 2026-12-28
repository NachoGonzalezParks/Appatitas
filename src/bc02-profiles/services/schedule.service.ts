import { supabase } from '@/lib/supabase'

// Horarios semanales del Proveedor (HU-006 · RN-018: bloques de 30 minutos).
// `schedules.blocks` guarda [{ start: '09:00', end: '09:30' }, …], ordenados.
// El último bloque del día termina en '24:00'.
export interface ScheduleBlock {
  start: string
  end: string
}

export interface DaySchedule {
  day: number // 0 = domingo … 6 = sábado (migración 006)
  isClosed: boolean
  blocks: ScheduleBlock[]
}

const BLOCK_MINUTES = 30

function toTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

export const ALL_BLOCKS: ScheduleBlock[] = Array.from({ length: 48 }, (_, i) => ({
  start: toTime(i * BLOCK_MINUTES),
  end: toTime((i + 1) * BLOCK_MINUTES),
}))

export function blocksBetween(from: string, to: string): ScheduleBlock[] {
  return ALL_BLOCKS.filter((b) => b.start >= from && b.end <= to)
}

// Une bloques contiguos para mostrarlos: "09:00–13:00, 16:00–20:00".
export function summarize(blocks: ScheduleBlock[]): string {
  const ranges: ScheduleBlock[] = []
  for (const b of blocks) {
    const last = ranges[ranges.length - 1]
    if (last && last.end === b.start) last.end = b.end
    else ranges.push({ ...b })
  }
  return ranges.map((r) => `${r.start}–${r.end}`).join(', ')
}

// Siempre devuelve los 7 días; los que no están cargados figuran cerrados.
export async function getWeek(
  providerId: string,
): Promise<{ data: DaySchedule[] | null; error: Error | null }> {
  const { data, error } = await supabase
    .from('schedules')
    .select('day_of_week, is_closed, blocks')
    .eq('provider_id', providerId)
  if (error) return { data: null, error }

  const byDay = new Map(data.map((row) => [row.day_of_week, row]))
  const week = Array.from({ length: 7 }, (_, day) => {
    const row = byDay.get(day)
    const saved = Array.isArray(row?.blocks) ? (row.blocks as unknown as ScheduleBlock[]) : []
    const starts = new Set(saved.map((b) => b?.start))
    return {
      day,
      isClosed: row?.is_closed ?? true,
      blocks: ALL_BLOCKS.filter((b) => starts.has(b.start)),
    }
  })
  return { data: week, error: null }
}

// Guarda la semana en un solo upsert: se guardan los 7 días o ninguno.
export async function saveWeek(
  providerId: string,
  week: DaySchedule[],
): Promise<{ error: Error | null }> {
  const { error } = await supabase.from('schedules').upsert(
    week.map((d) => ({
      provider_id: providerId,
      day_of_week: d.day,
      is_closed: d.isClosed,
      blocks: d.isClosed ? [] : d.blocks.map(({ start, end }) => ({ start, end })),
      updated_at: new Date().toISOString(),
    })),
    { onConflict: 'provider_id,day_of_week' },
  )
  return { error }
}
