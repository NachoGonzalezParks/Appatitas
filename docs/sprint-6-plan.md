# Sprint 6 — QR de Identificación Permanente
**Fuente:** `docs/Comparación Amygo vs Bafri.pdf` · `docs/SDD_MASTER.md` v1.1
**Duración estimada:** 1 semana
**Bounded Context:** BC-03 (Salud y Pasaporte) · BC-04 (Comunidad)
**HU cubiertas:** HU-021 (nueva)

Sprint de oportunidad: se ejecuta mientras Sprint 5 está bloqueado por GAPs de negocio. No depende de Mercado Pago ni de decisiones fiscales.

**Motivación (análisis competitivo):** Amygo resuelve "mascota perdida" con un QR físico que cualquiera escanea sin instalar ninguna app. Bafri hoy requiere que las dos personas tengan la app instalada. Este sprint cierra ese agujero con una página pública permanente accesible desde la cámara del celular.

---

## 1. Impact Analysis

### 1.1 Qué desbloquea Sprint 6

| Tarea | Rol en el sistema |
|---|---|
| **S6-01** Página pública permanente de mascota | Cierra el agujero de "mascota perdida sin Bafri" |
| **S6-02** Generación de QR en la app | Permite imprimir el QR o colgarlo del collar |
| **S6-03** Configuración de privacidad del QR | El dueño controla qué ve el que escanea |

### 1.2 Diferencias con el pasaporte compartido existente

| | Pasaporte (HU-010) | QR permanente (HU-021) |
|---|---|---|
| Expiración | 1–7 días | Sin vencimiento |
| Contenido | Historial de salud completo | Solo contacto + datos de emergencia |
| Destino | Veterinario o co-tutor conocido | Cualquier persona que encuentre la mascota |
| Revocación | Automática al vencer | Manual por el dueño |

### 1.3 Dependencias previas requeridas

- S1-01 completo: perfil de mascota con nombre, especie, foto.
- S2-03 completo: modelo de pasaporte (hash único) ya existente como referencia de diseño.
- Tabla `pets` con `photo_url`.

### 1.4 Reglas de negocio

| RN | Descripción |
|---|---|
| RN-026 | Una mascota tiene como máximo un QR permanente activo |
| RN-027 | El dueño elige qué campos son visibles (nombre, teléfono, email, necesita medicación) |
| RN-028 | La página pública no requiere sesión de Bafri para verse |
| RN-029 | El dueño puede revocar el QR en cualquier momento (soft delete con `revoked_at`) |
| RN-030 | Hash generado con `gen_random_bytes(16)` — suficiente para identificación no sensible |

### 1.5 Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| Privacidad: datos del dueño expuestos sin querer | Media | Alto | El dueño elige explícitamente qué campos mostrar. Por defecto: solo nombre de la mascota y botón "contactar" sin exponer email/teléfono directamente. |
| QR difícil de imprimir en tamaño collar | Baja | Medio | Ofrecer descarga en tamaño carta + tamaño miniatura. La chapita física es decisión de producto separada. |

---

## 2. Diseño Técnico

### 2.1 S6-01 — Tabla y página pública permanente

**Nueva tabla `pet_qr_pages`:**

```sql
CREATE TABLE public.pet_qr_pages (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pet_id                uuid NOT NULL REFERENCES public.pets(id) ON DELETE CASCADE,
  hash                  text UNIQUE NOT NULL,
  show_name             boolean NOT NULL DEFAULT true,
  show_phone            boolean NOT NULL DEFAULT false,
  show_email            boolean NOT NULL DEFAULT false,
  show_needs_medication boolean NOT NULL DEFAULT true,
  custom_message        text,       -- "Si encontrás a Firulais, llamá a..." (opcional)
  revoked_at            timestamptz,  -- NULL = activo
  created_at            timestamptz NOT NULL DEFAULT now()
);
```

**RPC `create_pet_qr` (SECURITY DEFINER):**

```sql
-- 1. Verifica que pet_id pertenece a auth.uid()
-- 2. Revoca cualquier QR activo previo (UPDATE revoked_at = now())
-- 3. Genera hash con encode(gen_random_bytes(16), 'base64') urlsafe
-- 4. INSERT pet_qr_pages
-- 5. Retorna el hash creado
```

**Página pública `/qr/:hash` (sin auth):**

```
GET /qr/:hash
  → SELECT pqp.*, p.name, p.species, p.photo_url, p.color_marks
    FROM pet_qr_pages pqp
    JOIN pets p ON p.id = pqp.pet_id
    WHERE pqp.hash = :hash AND pqp.revoked_at IS NULL
  → Si no existe o está revocado: página "Este QR ya no está activo"
  → Si existe: mostrar campos según show_* + foto de la mascota
```

### 2.2 S6-02 — Generación del QR

La URL del QR es:

```
https://bafri.app/qr/{hash}
```

El QR se genera en el cliente con una librería JS (ej: `qrcode`). No hay Edge Function — es puro frontend.

**Opciones de descarga:**
- PNG tamaño carta (para imprimir en casa).
- PNG miniatura (para colgante o sticker).

### 2.3 S6-03 — Configuración de privacidad

Pantalla en la app donde el dueño:
1. Activa/desactiva el QR para cada mascota.
2. Elige qué campos mostrar (checkboxes).
3. Escribe un mensaje personalizado opcional.
4. Ve una preview de cómo verá el escáner la página.
5. Puede revocar el QR (UPDATE revoked_at = now()).

---

## 3. Archivos nuevos en este sprint

```
src/
├── bc03-health/
│   ├── pages/
│   │   ├── PetQRPage.vue               — Configuración del QR por mascota (auth requerida)
│   │   └── PetQRPublicPage.vue         — Página pública /qr/:hash (sin auth)
│   ├── components/
│   │   ├── QRCodeDisplay.vue           — Muestra el QR + botones de descarga PNG
│   │   └── QRPrivacySettings.vue       — Checkboxes de campos visibles + preview en tiempo real
│   └── services/
│       └── pet-qr.service.ts           — createQR, revokeQR, getQRByHash (público)
│
supabase/
└── migrations/
    ├── 037_pet_qr_pages.sql            — Tabla pet_qr_pages + RPC create_pet_qr
    └── 038_rls_pet_qr_pages.sql        — RLS: dueño gestiona, anon lee si no revocado
```

---

## 4. Plan de implementación

```
DÍA 1
├── Dev 1: Migración 037: tabla pet_qr_pages + RPC create_pet_qr (SECURITY DEFINER)
│          RLS básica: dueño puede INSERT/UPDATE; anon puede SELECT si revoked_at IS NULL
└── Dev 3: Ruta pública /qr/:hash en Vue Router (sin requiresAuth)
           PetQRPublicPage: layout de "encontré esta mascota" con datos de contacto

DÍA 2
├── Dev 1: Migración 038: RLS completa verificada
│          pet-qr.service.ts: createQR, revokeQR, getQRByHash
│          Actualizar supabase.types.ts con pet_qr_pages y RPC create_pet_qr
└── Dev 3: PetQRPage: activar/desactivar QR por mascota
           QRPrivacySettings: checkboxes + preview en tiempo real del lado público

DÍA 3
├── Dev 1: Verificar RLS: anon ve la página pública, solo el dueño puede revocar
│          Verificar que RPC revoca el QR previo antes de crear uno nuevo (RN-026)
└── Dev 3: QRCodeDisplay: generar QR con librería qrcode + descarga PNG (carta y miniatura)
           Integrar en PetQRPage con botón "Descargar QR"

DÍA 4
└── Dev 3: Prueba e2e: escanear QR generado con cámara del celular
           Verificar que /qr/:hash funciona sin sesión
           Verificar que un QR revocado devuelve la página de "ya no está activo"
```

### Criterios de aceptación del Sprint 6

- [ ] El dueño puede activar un QR permanente para cada mascota desde la app.
- [ ] El dueño elige qué información es visible (nombre, teléfono, email, necesita medicación, mensaje).
- [ ] La página `/qr/:hash` es accesible sin instalar Bafri ni tener sesión.
- [ ] El QR se puede descargar como PNG para imprimir.
- [ ] Un QR revocado muestra una página de "ya no está activo".
- [ ] Solo el dueño puede revocar o modificar su QR.
- [ ] Una mascota tiene como máximo un QR activo a la vez.
