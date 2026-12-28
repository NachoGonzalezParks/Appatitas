# Handoff dev2 — Módulo de salud (Sprint 2)

**De:** Ale (cubriendo dev2 unos días) · **Para:** Nacho (dev2)
**Rama:** `feature/S2-health-forms` · **PR:** #61 (abierta, base `master`)
**Fecha:** 2026-12-13

Para retomar:

```sh
git fetch
git checkout feature/S2-health-forms
```

Estado: `npm run type-check` limpio y `npm run test` en verde (39 tests). Cada
pantalla tiene su test unitario.

---

## 1. Qué quedó hecho

| HU / tarea | Pantalla / archivo | Nota |
|---|---|---|
| HU-007 Vacunas | `src/bc03-health/pages/VaccinationFormPage.vue` | alta y edición |
| HU-008 Desparasitaciones | `src/bc03-health/pages/DewormingFormPage.vue` | cálculo automático de próxima dosis (RN-010/011), en UTC |
| HU-010 Visita clínica | `src/bc03-health/pages/ClinicalVisitFormPage.vue` | motivo / diagnóstico / tratamiento + adjuntos (3 máx, PDF/img, 5 MB — RN-023) |
| RN-022 alerta visual | `src/bc03-health/pages/PetHealthPage.vue` | "⚠️ Vence en X días" / "VENCIDA" |
| Historial / hub | `src/bc03-health/pages/PetHealthPage.vue` | ver / editar / eliminar los 3 tipos + navegación de retorno |
| HU-009 Panel de alertas | `src/bc03-health/pages/AlertsSettingsPage.vue` + `services/alerts.service.ts` | toggles sobre `users.alert_preferences` (el cron ya filtra por eso) |

Servicios: `health.service.ts` (CRUD + `uploadHealthAttachment`), `alerts.service.ts`
(get/save preferencias). Rutas en `src/router/index.ts`. Acceso a Salud desde la
tarjeta de mascota (`PetCard.vue` → 🩺 Salud) y a Alertas desde el inicio.

4 commits: `03eb5d5`, `a51b091`, `83ed8c0`, `0cb6d82`.

---

## 2. Qué falta de Sprint 2

- **HU-011 Pasaporte compartido** — 🟢 **FRONTEND HECHO** (Nacho, rama
  `feature/S2-passport-y-fixes`, commit `5b56000`): `PassportPage.vue` (vista
  pública `/passport/:hash` de solo lectura) + `PassportShareCard.vue` (el tutor
  genera/copia/revoca enlaces). Usa el `passport.service.ts` que ya existía. La
  migración `passport_shares` + RPC `create_passport_share` ya estaban.
  🟢 **Bloqueo resuelto (2026-12-28):** dev1 agregó la RPC `get_passport_by_hash`
  (`037_get_passport_by_hash.sql`, SECURITY DEFINER, GRANT a `anon`) y dev2 apuntó
  `getPassportByHash` a ella. La vista pública ya trae datos sin sesión. Ver
  `docs/handoff-dev2-to-dev1-passport-anon-rls.md` (cerrado). **HU-011 completa.**
- **Ver / descargar adjuntos clínicos** — 🟢 **HECHO** (commit `441e373`):
  `listHealthAttachments` genera signed URLs (10 min) y `ClinicalVisitFormPage`
  (edición) lista los adjuntos guardados como enlaces "ver".

---

## 3. Decisiones y desviaciones del plan (para que no te sorprendan)

- **Hub por mascota, no dashboard con selector.** Hice `PetHealthPage` (se entra
  desde la tarjeta de la mascota) en vez del `HealthDashboardPage` con selector +
  tabs que figuraba en el plan. Los registros van en **lista unificada**, sin tabs
  ni filtro por tipo todavía. Si querés volver al diseño del plan, es refactor de
  esa pantalla.
- **Editar consulta clínica:** sólo edita los campos de texto y permite sumar
  adjuntos nuevos. 🟢 **Actualizado (commit `441e373`):** ahora **lista** los
  adjuntos ya subidos con enlaces "ver" (signed URLs). Borrar adjuntos existentes
  sigue pendiente (menor).
- **Tipos de Supabase:** agregué `alert_preferences` a mano en
  `src/shared/types/supabase.types.ts` porque la migración 023 existía pero los
  tipos generados no estaban al día. Si regenerás los tipos, verificá que siga.
- **Cálculo de fechas en UTC** (desparasitación) a propósito, para que no se corra
  un día según la zona horaria del navegador.

---

## 4. Lo que vi probando la app (observaciones, NO están en la rama)

Esto lo detecté usando la app localmente. **No está implementado**; es para
priorizar/discutir, varias cosas son de equipo/SDD, no sólo de dev2. También está
en los borradores locales de Ale (`Correcciones UX y QA` y `Resumen diseño-marca y
listas`), pero lo dejo acá completo para que no dependa de pasártelo por fuera.

### 4.1 Bug de validación + falta plan de testing

- **Bug concreto:** el campo **Fecha de nacimiento** (alta de mascota) acepta un
  **año de 6 dígitos** (ej. `202111`) y lo **guarda así**. 🟢 **CORREGIDO**
  (commit `146630a`): validador reutilizable `src/shared/validation/date.ts`
  (`isValidIsoDate`: año de 4 dígitos, fecha real, rango min/max) aplicado en alta
  de mascota + los 3 forms de salud, con `:max` en los inputs, hint inline y gating
  del botón Guardar.
- **Falta validación de formularios en general:** años de 4 dígitos, rangos
  razonables (no fecha futura para nacimiento), pesos positivos, requeridos.
  *(Fechas cubiertas por el fix de arriba; pesos/requeridos ya tenían gating en
  `canSubmit`. El resto —p.ej. longitudes— queda como mejora futura.)*
- **Plan de testing en dos capas:**
  - Unit / componente (Vitest + Vue Test Utils): ya lo usamos, extender a
    validaciones.
  - End-to-end (Playwright o Cypress — a decidir): recorrer flujos completos
    (registro → cargar mascota → cargar vacuna → verla).
- Criterio sugerido: cada pantalla nueva viene con su validación + test.

### 4.2 Estética / marca

- La app todavía dice **"APPATITAS"** en el header y en varias pantallas → pasar a
  **Bafri** (nombre + logo) en toda la app.
- Falta **sistema visual**: paleta de colores real (ya hay variables CSS como base,
  falta definir los valores), tipografía, componentes base consistentes (botones,
  inputs, tarjetas, mensajes), estados (vacío / cargando / error).
- Falta **ícono/splash de PWA** con la marca.
- Es trabajo de equipo (no sólo dev2); conviene una pasada de diseño coordinada.

### 4.3 Listas "fijas" en el código — decidir de dónde salen

Varias listas que ve el usuario están hardcodeadas. Hay que decidir fuente y quién
las mantiene, por orden de urgencia:

- **Barrios / zona** (la urgente): lista fija de ~21 barrios en
  `src/bc02-profiles/data/cordoba-neighborhoods.ts` + "Otro / no listado". Está
  **incompleta** (faltan muchos; ni el barrio del que probó aparecía). La spec
  (`SDD_MASTER.md`) pide "lista de Córdoba Capital y Gran Córdoba". Además cada
  barrio tiene un centroide que **alimenta la búsqueda por cercanía**, así que no es
  sólo texto. Opciones: (a) completar la lista fija + dejar "Otro" como texto libre;
  (b) tabla en la base editable sin deploy; (c) sólo texto libre (ensucia datos y
  rompe la búsqueda). Sugerencia: (a) ahora, evaluar (b) después.
- **Tipos de vacuna:** lista sugerida fija (Antirrábica, Séxtuple, Bordetella,
  Leishmaniasis, Otra) en `VaccinationFormPage`. ¿Validar con criterio veterinario?
- **Desparasitación:** tipo (interna/externa/ambas) y frecuencias (15/30/60/90/180
  días) ya fijadas en la base (`008_health_records.sql`). Confirmar que son las
  correctas.
- **Especie** (perro/gato/otro) y **sexo** de mascota: menores, pero conviene
  unificar las opciones.

### 4.4 Navegación de retorno

- Falta un patrón global de "volver al inicio" / menú. Puse "volver" **locales** en
  salud ("← Mis mascotas", "← Volver a salud") y en el panel de alertas ("← Inicio"),
  pero el perfil del Tutor y otras pantallas siguen sin "volver". El patrón global es
  parte del rediseño (4.2).

---

## 5. Cómo probarlo local (recordatorio)

Desde la carpeta del repo (la que tiene `package.json` y `supabase/`):

```sh
supabase start
supabase db reset   # si hace falta recrear el esquema
npm run dev         # http://localhost:5173
```

Studio para ver los datos: http://localhost:54323 (tabla `health_records`,
`type` = `vaccination` / `deworming` / `clinical_visit`).
