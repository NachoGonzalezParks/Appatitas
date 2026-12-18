// Validación de fechas de formulario (inputs <input type="date">).
//
// Problema que resuelve: un <input type="date"> admite años de hasta 6 dígitos
// (p.ej. el usuario tipea "202111" → value "202111-01-01"), y ese valor inválido
// se guardaba sin que nada lo frenara (QA Sprint 2). Estas funciones cortan ese
// caso y acotan la fecha a un rango razonable.

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

export interface IsoDateOptions {
  /** Fecha mínima permitida, en ISO yyyy-mm-dd (inclusive). */
  min?: string
  /** Fecha máxima permitida, en ISO yyyy-mm-dd (inclusive). */
  max?: string
}

/** Fecha de hoy en ISO yyyy-mm-dd (zona local del navegador). */
export function todayIso(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/**
 * Valida que `value` sea una fecha ISO yyyy-mm-dd real, con año de 4 dígitos,
 * y dentro del rango [min, max] si se indican. Un string vacío es inválido.
 */
export function isValidIsoDate(value: string, opts: IsoDateOptions = {}): boolean {
  if (!ISO_DATE.test(value)) return false

  const [y, m, d] = value.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  // Rechaza fechas de calendario imposibles (p.ej. 2026-02-31, que JS normaliza).
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    return false
  }
  // Comparación lexicográfica: válida para ISO con año de 4 dígitos (garantizado arriba).
  if (opts.min && value < opts.min) return false
  if (opts.max && value > opts.max) return false
  return true
}
