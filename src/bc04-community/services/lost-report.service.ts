import { supabase } from '@/lib/supabase'
import type { Database } from '@/shared/types/supabase.types'

export type LostReport = Database['public']['Tables']['lost_reports']['Row']
export type LostReportInsert = Database['public']['Tables']['lost_reports']['Insert']

export interface LostReportWithLocation extends LostReport {
  locations: {
    coordinates: unknown
    address: string | null
    neighborhood: string | null
  } | null
}

// Crea una fila en `locations` desde el cliente a partir de lat/lng (solo HU-012).
// OJO: la policy de INSERT de `locations` exige sesion (015_rls.sql), asi que esto
// NO sirve para el visitante anonimo de HU-014 -> ahi va `createFoundReport` (RPC).
// Reutiliza el patrón EWKT de tutor.service (`SRID=4326;POINT(lng lat)`), que es
// lo que espera la columna GEOGRAPHY(POINT,4326). Devuelve el id para usar como
// `location_id` del reporte.
export async function createLocation(input: {
  lat: number
  lng: number
  address?: string | null
  neighborhood?: string | null
  city?: string | null
}): Promise<{ data: { id: string } | null; error: Error | null }> {
  const { data, error } = await supabase
    .from('locations')
    .insert({
      coordinates: `SRID=4326;POINT(${input.lng} ${input.lat})`,
      address: input.address ?? null,
      neighborhood: input.neighborhood ?? null,
      city: input.city ?? 'Córdoba',
    })
    .select('id')
    .single()
  return { data, error }
}

// Crea un reporte de pérdida o de mascota encontrada (HU-012, HU-014).
export async function createLostReport(
  input: LostReportInsert,
): Promise<{ data: LostReport | null; error: Error | null }> {
  const { data, error } = await supabase
    .from('lost_reports')
    .insert(input)
    .select('*')
    .single()
  return { data, error }
}

// Trae reportes activos (status='lost') dentro de un radio en metros (HU-013).
// Las coordenadas del centro se pasan como { lat, lng }.
// El filtrado geoespacial real se hace en una RPC (ver getByRadiusRpc).
// Este método es un fallback sin filtro geoespacial para cuando no hay coordenadas.
export async function getLostReports(filters?: {
  species?: string
  since?: string
}): Promise<{ data: LostReportWithLocation[]; error: Error | null }> {
  let query = supabase
    .from('lost_reports')
    .select('*, locations(coordinates, address, neighborhood)')
    .eq('status', 'lost')
    .eq('type', 'lost')
    .order('created_at', { ascending: false })

  if (filters?.species) query = query.eq('species', filters.species)
  if (filters?.since) query = query.gte('incident_date', filters.since)

  const { data, error } = await query
  return { data: (data as LostReportWithLocation[]) ?? [], error }
}

// Trae un reporte por id (para la pantalla de detalle, HU-015).
export async function getLostReportById(
  id: string,
): Promise<{ data: LostReportWithLocation | null; error: Error | null }> {
  const { data, error } = await supabase
    .from('lost_reports')
    .select('*, locations(coordinates, address, neighborhood)')
    .eq('id', id)
    .maybeSingle()
  return { data: data as LostReportWithLocation | null, error }
}

// Marca el reporte como encontrado (HU-015). Solo el propietario puede hacerlo (RLS).
export async function closeLostReport(
  id: string,
): Promise<{ error: Error | null }> {
  const { error } = await supabase
    .from('lost_reports')
    .update({ status: 'found', updated_at: new Date().toISOString() })
    .eq('id', id)
  return { error }
}

export type NearbyReport =
  Database['public']['Functions']['lost_reports_near']['Returns'][number]

// HU-013 — Reportes activos dentro de un radio, CON lat/lng para pintar pines.
// Usa la RPC `lost_reports_near` (migración 039). Es la única forma de obtener
// coordenadas: `locations.coordinates` es geography y no se puede leer como
// lat/lng desde el cliente. Expuesta a `anon` (el mapa es público, SDD §2.3).
export async function getLostReportsNear(
  lat: number,
  lng: number,
  radiusM = 5000,
  filters?: { species?: string; since?: string },
): Promise<{ data: NearbyReport[]; error: Error | null }> {
  const { data, error } = await supabase.rpc('lost_reports_near', {
    p_lat: lat,
    p_lng: lng,
    p_radius_m: radiusM,
    ...(filters?.species ? { p_species: filters.species } : {}),
    ...(filters?.since ? { p_since: filters.since } : {}),
  })
  return { data: data ?? [], error }
}

export interface FoundReportInput {
  name?: string
  species: string
  incidentDate: string
  contactPhone: string
  lat?: number | null
  lng?: number | null
  address?: string | null
  neighborhood?: string | null
  breed?: string | null
  color?: string | null
  sex?: string | null
  behavior?: string | null
  photoUrl?: string | null
}

// HU-014 — Crea el reporte de mascota encontrada en UNA sola llamada (RPC
// `create_found_report`, migración 038, SECURITY DEFINER, GRANT a `anon`).
// Es la única vía válida para un visitante anónimo: `locations` exige sesión
// para INSERT (015_rls), así que crear la ubicación desde el cliente fallaría
// y el reporte quedaría sin punto (sin punto no hay match de 3 km).
// La RPC crea ubicación + reporte juntos y valida los campos del lado servidor.
export async function createFoundReport(
  input: FoundReportInput,
): Promise<{ data: string | null; error: Error | null }> {
  const hasPoint = input.lat != null && input.lng != null
  const { data, error } = await supabase.rpc('create_found_report', {
    p_name: input.name?.trim() || 'Sin identificar',
    p_species: input.species,
    p_incident_date: input.incidentDate,
    p_contact_phone: input.contactPhone.trim(),
    ...(hasPoint ? { p_lat: input.lat as number, p_lng: input.lng as number } : {}),
    ...(input.address ? { p_address: input.address } : {}),
    ...(input.neighborhood ? { p_neighborhood: input.neighborhood } : {}),
    ...(input.breed ? { p_breed: input.breed } : {}),
    ...(input.color ? { p_color: input.color } : {}),
    ...(input.sex ? { p_sex: input.sex } : {}),
    ...(input.behavior ? { p_behavior: input.behavior } : {}),
    ...(input.photoUrl ? { p_photo_url: input.photoUrl } : {}),
  })
  return { data: data ?? null, error }
}

// HU-012/014 — Sube la foto de un reporte al bucket público `reports`
// (migración 040). La política exige ruta `{uuid}/{archivo}.{jpg|jpeg|png|webp}`
// con UNA sola carpeta, y admite `anon`. Devuelve la URL pública (https), que es
// lo que esperan `lost_reports.photo_url` y la validación de la RPC.
const REPORT_PHOTO_MAX = 3 * 1024 * 1024
const REPORT_PHOTO_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

export async function uploadReportPhoto(
  file: File,
): Promise<{ url: string | null; error: Error | null }> {
  const ext = REPORT_PHOTO_TYPES[file.type]
  if (!ext) return { url: null, error: new Error('Formato no admitido (JPG, PNG o WEBP).') }
  if (file.size > REPORT_PHOTO_MAX) return { url: null, error: new Error('La imagen supera los 3 MB.') }

  const path = `${crypto.randomUUID()}/foto.${ext}`
  const { error } = await supabase.storage
    .from('reports')
    .upload(path, file, { contentType: file.type })
  if (error) return { url: null, error }

  const { data } = supabase.storage.from('reports').getPublicUrl(path)
  return { url: data.publicUrl, error: null }
}
