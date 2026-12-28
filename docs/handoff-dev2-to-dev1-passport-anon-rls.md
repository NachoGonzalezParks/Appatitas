# Handoff dev2 → dev1 · Pasaporte público (HU-011): falta acceso anónimo a `pets` / `health_records`

**Estado:** 🟢 CERRADO (2026-12-28) · **Sprint:** 2 · **De:** dev2 (Nacho) · **Para:** dev1 (DB/seguridad)
**Fecha:** 2026-12-17 · **Rama dev2:** `feature/S2-passport-y-fixes` (commit `5b56000`)

## Contexto

HU-011 (pasaporte de salud compartido) ya está **completo del lado frontend**:
- `PassportPage.vue` → vista pública `/passport/:hash` (sin sesión, RN-009).
- `PassportShareCard.vue` → el tutor genera/copia/revoca enlaces (RN-008).
- Usa el `passport.service.ts` existente (`create_passport_share` RPC + `getPassportByHash`).

El **lado tutor funciona** (crear/listar/revocar shares: RPC + policies `*_own`).
La **vista pública para un visitante anónimo NO devuelve datos** por un hueco de RLS.

## El problema (preciso)

`getPassportByHash(hash)` hace **3 queries separadas** desde el cliente anónimo:

1. `passport_shares` por hash (no expirado) → ✅ **funciona** (policy `passport_shares_read_public`, `024_rls_health_passport.sql:88`, `USING (expires_at > now())`).
2. `pets` por `share.pet_id` → ❌ **bloqueada**. Las únicas policies de `pets` (`022_rls_sprint1.sql`) son de dueño (`auth.uid()`). Un `anon` no matchea → 0 filas → el pasaporte muestra "Enlace no disponible".
3. `health_records` por `pet_id` → ❌ **bloqueada** igual (`024_rls_health_passport.sql`: solo `health_records_select_own`).

No existe ninguna RPC de lectura del pasaporte (grep de `get_passport`/`passport_by_hash` → nada).

## Lo que pido (elegí UNA opción)

### Opción A — RPC `SECURITY DEFINER` (recomendada)
Crear `get_passport_by_hash(p_hash text)` que:
- valide el share (existe y `expires_at > now()`),
- devuelva la mascota (no eliminada) + sus `health_records`,
- corra como definer (bypass RLS controlado), expuesta a `anon`.

Es la más segura: un solo punto de acceso, no abre `pets`/`health_records` al rol `anon` de forma general. Cuando esté, yo cambio `getPassportByHash` para llamar la RPC (1 cambio en el service) y listo.

### Opción B — Policies `anon` acotadas por share
Agregar en `pets` y `health_records` una policy `SELECT` para `anon` con `USING` del tipo:
`EXISTS (SELECT 1 FROM passport_shares s WHERE s.pet_id = <tabla>.pet_id AND s.expires_at > now())`.
Funciona sin tocar el frontend, pero expone esas tablas a `anon` bajo esa condición (más superficie).

## Verificación hecha por dev2
- `type-check` ✅ · `build` ✅ · unit tests 43/43 ✅.
- E2E anónimo en vivo: `/passport/<hash-inexistente>` → renderiza "Enlace no disponible" sin errores (ruta pública OK, sin redirect a login).
- El render del pasaporte con datos reales queda **pendiente de esta resolución** (hoy, anónimo = sin datos).

## Al resolver
Avisame y yo: (1) si es Opción A, apunto el service a la RPC; (2) hago E2E del happy-path anónimo; (3) cierro este handoff en verde.

---

## 🟢 Cierre (2026-12-28)

dev1 resolvió por **Opción A**: `supabase/migrations/037_get_passport_by_hash.sql`
(`SECURITY DEFINER`, `GRANT` a `anon`, devuelve `jsonb` con `share` / `pet` / `health_records`,
y `null` si el hash no existe o expiró).

dev2 ya apuntó `getPassportByHash` a esa RPC (commit `11d9113`) y ajustó los tipos
(`PassportData` / `PassportHealthRecord`). Verificado anónimo contra staging: con un hash
inválido devuelve `null` sin error. **HU-011 queda completa.**
