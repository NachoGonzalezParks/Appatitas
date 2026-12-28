# Handoff dev2 → dev3 · Comunidad (Sprint 3): disparo de las Edge Functions

**Estado:** 🟢 CERRADO (2026-12-28) · **Sprint:** 3 · **De:** dev2 (Nacho) · **Para:** dev3 (integraciones)
**Fecha:** 2026-12-19 · **Rama dev2:** `feature/S3-comunidad-frontend`

El frontend de Comunidad ya crea los reportes en `lost_reports`. Necesito confirmar **quién
dispara** las Edge Functions, para no duplicar llamadas ni dejar huecos.

## Lo que hace hoy el frontend
- **HU-012 perdida**: inserta `lost_reports` (`type='lost'`). El SDD pide push a **5 km**
  (`lost-pet-notify`). Hoy el front **no invoca** la function.
- **HU-014 encontrada**: inserta `lost_reports` (`type='found'`). El SDD pide motor de **matches a
  3 km** (`found-pet-match`). Hoy el front **no invoca** la function.
- **HU-015 cierre**: `update status='found'`. El SDD pide post de agradecimiento al feed
  (`report-closed` / `feed_events`). Hoy el front **no invoca** la function.

Deliberadamente el front **no llama** a `supabase.functions.invoke(...)`: si ya hay un
trigger/webhook de base que las dispara, invocarlas también sería un doble disparo.

## Lo que necesito que me confirmes
1. ¿`lost-pet-notify`, `found-pet-match` y `report-closed` se disparan por **trigger/webhook de
   base de datos** (al INSERT/UPDATE de `lost_reports`)? → entonces el front no hace nada más. ✅
2. Si **no** hay disparo automático y el **frontend** debe invocarlas: pasame
   **nombre exacto** de cada function y el **payload** esperado, y las cableo con
   `supabase.functions.invoke('<nombre>', { body: {...} })` tras crear/cerrar el reporte.

No encontré en las migraciones ningún `pg_net`/webhook/trigger que las llame (puede estar
configurado como Database Webhook en el dashboard, fuera del repo) — por eso pregunto.

## Al resolver
Si es (2), cableo las invocaciones en `LostPetFormPage`, `FoundPetFormPage` y el cierre de
`ReportCard`, y cierro este handoff.

---

## 🟢 Cierre (2026-12-28)

dev3 respondió: las tres functions se disparan por **webhooks de base**; el frontend **no hace
nada más** (opción 1). Queda como estaba: no se invoca `supabase.functions.invoke(...)` desde el
front, para no duplicar el disparo. Sin cambios de código.
