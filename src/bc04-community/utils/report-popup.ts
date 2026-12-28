import type { NearbyReport } from '@/bc04-community/services/lost-report.service'

function waUrl(phone: string): string {
  let d = (phone || '').replace(/\D/g, '')
  if (!d) return ''
  if (!d.startsWith('54')) d = `54${d}`
  return `https://wa.me/${d}`
}

function formatDate(v: string): string {
  const [y, m, d] = v.split('-')
  return `${d}/${m}/${y}`
}

// Contenido del popup de un pin (HU-013). Se arma con nodos y `textContent`, NUNCA
// con un string HTML: Leaflet inserta los strings como HTML crudo y estos datos los
// carga cualquiera, incluso sin cuenta (un `name` con <img onerror> sería XSS).
export function buildReportPopup(r: NearbyReport): HTMLElement {
  const root = document.createElement('div')

  const title = document.createElement('strong')
  title.textContent = r.name
  root.append(title)

  const lines = [
    r.breed ? `${r.species} · ${r.breed}` : r.species,
    `Visto: ${formatDate(r.incident_date)}`,
    `${Math.round(r.distance_m)} m`,
  ]
  for (const text of lines) {
    const line = document.createElement('div')
    line.textContent = text
    root.append(line)
  }

  const wa = waUrl(r.contact_phone)
  if (wa) {
    const link = document.createElement('a')
    link.href = wa
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    link.textContent = '💬 Tengo información'
    root.append(link)
  }
  return root
}
