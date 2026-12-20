# Handoff dev3 → dev1: RPC para reporte de mascota encontrada con ubicación (anónimo)

> **De:** dev3 (Ale) · **Para:** dev1 (Trini) · **Fecha:** 2026-12-20
> **HU:** HU-014 · **Origen:** revisión de la PR #65 (front de comunidad, Sprint 3)

## El problema

El formulario de mascota encontrada (`FoundPetFormPage.vue`, PR #65) guarda el reporte en dos pasos:
primero inserta en `locations` y después en `lost_reports` con ese `location_id`. Las dos tablas
tienen reglas distintas:

- `lost_reports` acepta inserciones anónimas (`030_rls_lost_reports.sql`, `WITH CHECK (true)`).
- `locations` sólo acepta usuarios logueados (`locations_insert_authenticated` en `015_rls.sql`,
  `auth.uid() IS NOT NULL`).

Entonces, quien encuentra una mascota y no tiene cuenta no puede guardar la ubicación, y el
formulario se corta ahí. Si no marca ubicación, el reporte se guarda, pero `found-pet-match` no
puede buscar coincidencias en 3 km.

## Lo que pido

Una RPC `SECURITY DEFINER` que cree la ubicación y el reporte juntos, en una sola transacción. Por
ejemplo, `create_found_report`:

- **Parámetros:**
  - ubicación: `p_lat`, `p_lng`, y opcionales `p_address` y `p_neighborhood`;
  - datos del reporte: `p_name`, `p_species`, `p_incident_date`, `p_contact_phone` (obligatorios)
    y `p_breed`, `p_color`, `p_sex`, `p_behavior`, `p_photo_url` (opcionales).
- **Qué hace:**
  1. Valida los datos: lat/lng en rango, campos obligatorios presentes, fecha no futura y largos
     razonables.
  2. Inserta en `locations` (`SRID=4326;POINT(lng lat)`, ciudad Córdoba por defecto).
  3. Inserta en `lost_reports` con `type = 'found'` fijo y `user_id = auth.uid()` (queda `NULL` si
     es anónimo).
  4. Devuelve el `id` del reporte.
- **Permisos:** `EXECUTE` para `anon` y `authenticated`, sin acceso a `PUBLIC`. Con `SET search_path`
  fijo.

Prefiero esta opción a abrir `locations` a inserciones anónimas. Así la tabla sigue cerrada, se
valida todo en un solo lugar y no quedan ubicaciones sueltas si falla el reporte.

## Para tener en cuenta

- El webhook de `found-pet-match` escucha el `INSERT` en `lost_reports`, así que se dispara igual
  aunque la inserción la haga la RPC. Del lado de las Edge Functions no hay que cambiar nada.
- Si te parece, la RPC puede servir también para los reportes de pérdida, con un parámetro `p_type`
  y exigiendo sesión cuando sea `'lost'`. Hoy esos reportes funcionan porque requieren login; sería
  sólo para tener un único camino.
- Una inserción anónima puede recibir reportes basura. No lo resolvería ahora, pero conviene tenerlo
  anotado (límite por IP o un captcha más adelante).
- Esto se suma a los pedidos de dev2 hacia dev1: 1.A (pasaporte, ver
  `docs/handoff-dev2-to-dev1-passport-anon-rls.md`), 1.B (RPC del mapa) y 1.C (bucket de fotos,
  que también es una carga anónima).

## Al resolver

dev2 cambia `createLocation` + `createLostReport` por una llamada a la RPC en el formulario de
encontrada.
