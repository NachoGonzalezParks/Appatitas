# Handoff dev2 → dev1 · Comunidad (Sprint 3): RPC geoespacial del mapa + bucket de fotos

**Estado:** 🟢 CERRADO (2026-12-28) · **Sprint:** 3 · **De:** dev2 (Nacho) · **Para:** dev1 (DB/seguridad)
**Fecha:** 2026-12-19 · **Rama dev2:** `feature/S3-comunidad-frontend`

El frontend de Comunidad (HU-012/013/014/015) quedó entregado. Dos cosas de la capa de
datos lo dejan a medias; ninguna lo bloquea del todo (hay fallback).

## 1. RPC geoespacial para el mapa (HU-013) — lo más importante

`locations.coordinates` es `GEOGRAPHY(POINT,4326)` **sin columnas lat/lng planas**, así que el
front no puede pintar pines ni filtrar por radio desde el cliente. El `lost-report.service.ts` ya
preveía un `getByRadiusRpc` que no existe.

**Pido una RPC** (nombre sugerido `lost_reports_near`) expuesta a `anon` (el mapa es público,
RLS §2.3), que devuelva los reportes activos (`status='lost'`, `type='lost'`) **con lat/lng**:

```sql
-- firma sugerida
lost_reports_near(
  p_lat double precision,
  p_lng double precision,
  p_radius_m integer,
  p_species text default null,
  p_since date default null
)
-- devuelve: id, name, species, breed, color, sex, incident_date, behavior,
--           contact_phone, reward_ars, photo_url, neighborhood,
--           lat (ST_Y), lng (ST_X), distance_m (ST_Distance)
```

Mientras tanto HU-013 se entrega como **lista filtrable** (especie + fecha) usando el
`getLostReports` que ya existe. Al llegar la RPC: cambio el service a llamarla y agrego el mapa
(Leaflet) con pines por radio. **No hace falta tocar el frontend hasta entonces.**

## 2. Bucket de fotos de reportes (HU-012/014)

No hay bucket para fotos de reportes (hoy: `avatars`, `pets`, `providers`, `health-records`), y la
"encontrada" es **anónima**. Hoy el frontend:
- Reporte de perdida **vinculado a una mascota registrada** → reusa `pets.photo_url` (ya subida). ✅
- Reporte "de cero" o "encontrada" → **sin foto** (diferida).

**Pido** un bucket (sugerido `community` o `reports`) **público** con política de **INSERT para
`anon`** (acotar por tamaño/MIME como en `health-records`). Cuando exista, sumo la subida de foto a
ambos formularios.

## Contexto verificado por dev2
- RLS de `lost_reports` (030) ya es correcta y anon-friendly (SELECT público `status='lost'`,
  INSERT `WITH CHECK (true)`, UPDATE solo dueño). **No se toca.**
- Crear `locations` desde el cliente ya funciona (EWKT), reutilizado en `createLocation`.
- `type-check` + `build` + tests (55) verdes; smoke del mapa y del form público OK.

## Al resolver
Avisá y: (1) apunto el service a `lost_reports_near` + agrego el mapa Leaflet; (2) sumo la subida de
foto; (3) cierro este handoff.

---

## 🟢 Cierre (2026-12-28)

dev1 entregó las tres piezas y dev2 ya las consume (commit `11d9113`):

| Pedido | Entregado | Uso en el front |
|---|---|---|
| RPC geoespacial | `039_lost_reports_near.sql` | `getLostReportsNear` + mapa Leaflet con pines y radio 5/10/20 km |
| Bucket de fotos | `040_storage_reports_bucket.sql` (`reports`, INSERT anon) | `uploadReportPhoto` en los formularios de perdida y encontrada |
| *(extra)* reporte anónimo con ubicación | `038_create_found_report.sql` | `createFoundReport` en HU-014 |

El tercero salió del review de la PR de Sprint 3: `createLocation` no sirve para el visitante
anónimo porque la policy de INSERT de `locations` exige sesión (`015_rls.sql`), así que el reporte
quedaba sin punto y el motor de matches no tenía contra qué calcular los 3 km.

Verificado anónimo contra staging: `lost_reports_near` responde OK y `create_found_report` es
ejecutable por `anon` (rechaza especie inválida sin insertar).
