# Sprint 7 — Red de Beneficios
**Fuente:** `docs/Comparación Amygo vs Bafri.pdf` · análisis competitivo vs Amygo
**Duración estimada:** 2 semanas
**Bounded Context:** BC-06 (Red de Beneficios) — nuevo
**HU cubiertas:** HU-022 · HU-023 (nuevas)

Sprint de crecimiento: se ejecuta mientras Sprint 5 está bloqueado por GAPs de negocio. No depende de Mercado Pago ni de decisiones fiscales. **No genera ingresos directos para Bafri en esta versión** — es un motor de adquisición de negocios y usuarios. La monetización llega cuando los pagos estén activos (Sprint 5): el descuento solo aplica si se reserva y paga por Bafri, convirtiendo el beneficio en anzuelo para meter la transacción adentro.

**Motivación (análisis competitivo):** Amygo usa una red de descuentos para atraer negocios sin fricción — sin pagos, sin configuración técnica. Bafri puede hacer lo mismo como "paso 1" para traer veterinarias, peluquerías y pet shops a la plataforma antes de pedirles que activen los pagos.

---

## 1. Impact Analysis

### 1.1 Qué desbloquea Sprint 7

| Tarea | Rol en el sistema |
|---|---|
| **S7-01** Panel de negocios para publicar beneficios | Atrae negocios sin fricción (sin MP ni fiscal) |
| **S7-02** Descubrimiento de beneficios por zona | Da a los usuarios un motivo para abrir la app regularmente |
| **S7-03** Flujo de canje | Registra la relación negocio–usuario; base para cobrar por cliente traído |
| **S7-04** Notificación push de beneficio nuevo | Reenganche pasivo sin acción del usuario |

### 1.2 Cómo encaja con el modelo de negocio

```
Sprint 7 (hoy):
  Negocio crea beneficio gratis → Usuario lo canjea → Bafri registra el canje
  → Bafri puede cobrarle al negocio por cliente traído (tarifa futura)

Sprint 5 (cuando los pagos estén activos):
  El descuento solo aplica si se reserva y paga por Bafri
  → El beneficio se convierte en anzuelo para meter la transacción adentro
  → Bafri cobra comisión automáticamente
```

### 1.3 Dependencias previas requeridas

- S1-01 completo: usuarios con `location_id` para descubrimiento geolocalizado.
- S4-01 completo: proveedores registrados como negocios en la plataforma.
- Índice GIST en `locations.coordinates` (migración 016) para búsqueda por zona.

### 1.4 Reglas de negocio

| RN | Descripción |
|---|---|
| RN-031 | Solo proveedores con perfil activo pueden publicar beneficios |
| RN-032 | Un beneficio tiene fecha de vencimiento opcional |
| RN-033 | Un usuario puede canjear el mismo beneficio una sola vez |
| RN-034 | El canje se registra mostrando un cupón en la app; el negocio lo valida visualmente |
| RN-035 | Los beneficios activos son visibles sin sesión para atraer nuevos usuarios |
| RN-036 | El negocio puede desactivar un beneficio en cualquier momento |

### 1.5 Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| Fuga: usuario canjea y sigue sin la app | Alta | Medio | El cupón vive en la app — sin app no hay cupón. El pasaporte de salud anclado en Bafri refuerza la retención. |
| Negocios que no son proveedores quieren publicar | Media | Bajo | En esta versión solo proveedores registrados. La apertura a negocios sin perfil completo es Fase 2. |
| Abuso: un usuario canjea múltiples veces | Media | Bajo | RN-033: UNIQUE (benefit_id, user_id) a nivel de base de datos. |
| Spam de notificaciones si hay muchos beneficios nuevos | Media | Medio | Limitar a 1 push por usuario por día de tipo 'new_benefit'. |

---

## 2. Diseño Técnico

### 2.1 S7-01 — Tablas de beneficios

**Tabla `benefits`:**

```sql
CREATE TABLE public.benefits (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id     uuid NOT NULL REFERENCES public.providers(id) ON DELETE CASCADE,
  title           text NOT NULL,
  description     text,
  discount_text   text NOT NULL,  -- "10% de descuento", "2x1 en baño"
  category        text NOT NULL CHECK (category IN (
                    'veterinaria', 'peluqueria', 'petshop', 'paseador', 'pension', 'otro'
                  )),
  valid_until     timestamptz,    -- NULL = sin vencimiento
  active          boolean NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
```

**Tabla `benefit_canjes`:**

```sql
CREATE TABLE public.benefit_canjes (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  benefit_id      uuid NOT NULL REFERENCES public.benefits(id) ON DELETE CASCADE,
  user_id         uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  canjed_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (benefit_id, user_id)   -- un canje por usuario (RN-033)
);
```

### 2.2 S7-02 — Búsqueda de beneficios por zona

```sql
SELECT b.*, p.business_name, pu.avatar_url,
       ST_Distance(loc.coordinates,
         ST_MakePoint({user_lng}, {user_lat})::geography) AS distance_m
FROM benefits b
JOIN providers p ON p.id = b.provider_id
JOIN users pu ON pu.id = p.user_id
JOIN locations loc ON loc.id = pu.location_id
WHERE b.active = true
  AND (b.valid_until IS NULL OR b.valid_until > now())
  AND ST_DWithin(loc.coordinates,
        ST_MakePoint({user_lng}, {user_lat})::geography, {radio_m})
ORDER BY distance_m ASC
LIMIT 20
```

**Filtros disponibles:**
- Categoría (veterinaria, peluquería, pet shop, paseador, pensión, otro).
- Radio: 2 / 5 / 10 km.

### 2.3 S7-03 — Flujo de canje

```
Usuario ve el beneficio → toca "Canjear"
  ↓
RPC claim_benefit(p_benefit_id) SECURITY DEFINER
  → Verifica benefit activo y no vencido
  → Verifica que auth.uid() no tiene canje previo (UNIQUE constraint)
  → INSERT benefit_canjes
  → Retorna canje_id
  ↓
App muestra BenefitCouponPage:
  - Nombre del beneficio y descuento
  - ID del canje (legible, para que el negocio lo anote si quiere)
  - "Mostrá esta pantalla en el negocio"
  ↓
Negocio valida visualmente (sin acción técnica en esta versión)
```

### 2.4 S7-04 — Notificación push de beneficio nuevo cerca

**Edge Function `benefit-notify`** disparada por webhook en INSERT en `benefits`:

```
Recibe: nuevo benefit con provider_id
  → JOIN providers → users → locations para obtener la ubicación del negocio
  → Busca push_subscriptions de usuarios dentro de 5km (patrón de lost-pet-notify)
  → Envía push: "Nuevo beneficio cerca: {discount_text} en {business_name}"
  → Payload: { type: 'new_benefit', benefit_id }
  → Pruning de suscripciones muertas (mismo patrón que las otras Edge Functions)
```

---

## 3. Archivos nuevos en este sprint

```
src/
├── bc06-benefits/                      — Bounded Context nuevo
│   ├── pages/
│   │   ├── BenefitsDiscoveryPage.vue   — HU-022: listado de beneficios por zona
│   │   ├── BenefitDetailPage.vue       — Detalle completo + botón canjear
│   │   ├── BenefitCouponPage.vue       — Pantalla de cupón para mostrar en el negocio
│   │   └── BenefitsManagerPage.vue     — HU-023: panel del negocio para gestionar beneficios
│   ├── components/
│   │   ├── BenefitCard.vue             — Tarjeta en el listado (título, descuento, distancia)
│   │   ├── BenefitCategoryFilter.vue   — Filtro por categoría y radio
│   │   └── BenefitForm.vue             — Formulario para que el negocio cree/edite un beneficio
│   └── services/
│       └── benefit.service.ts          — getBenefitsNear, getBenefitById, claimBenefit,
│                                          createBenefit, updateBenefit, toggleActive
│
supabase/
├── functions/
│   └── benefit-notify/
│       └── index.ts                    — Push a usuarios cercanos cuando se publica un beneficio
└── migrations/
    ├── 039_benefits.sql                — Tablas benefits + benefit_canjes + RPC claim_benefit
    └── 040_rls_benefits.sql            — RLS: público lee activos, proveedor escribe los suyos
```

---

## 4. Plan de implementación

```
DÍA 1
├── Dev 1: Migración 039: tablas benefits + benefit_canjes
│          RPC claim_benefit (SECURITY DEFINER): valida activo, no vencido, no duplicado
└── Dev 3: BenefitsDiscoveryPage: listado con filtro de categoría y radio
           BenefitCard: tarjeta con título, descuento, distancia, foto del negocio

DÍA 2
├── Dev 1: Migración 040: RLS benefits (público lee activos, proveedor escribe los suyos)
│          RLS benefit_canjes (usuario ve sus propios canjes, proveedor ve canjes de sus beneficios)
│          Actualizar supabase.types.ts con tablas nuevas y RPC claim_benefit
└── Dev 3: BenefitDetailPage: descripción completa + botón "Canjear"
           BenefitsManagerPage: listado de beneficios del negocio con toggle activo/inactivo

DÍA 3
├── Dev 1: benefit.service.ts: getBenefitsNear (PostGIS), getBenefitById, claimBenefit,
│          createBenefit, updateBenefit, toggleActive
└── Dev 3: BenefitForm: formulario para crear/editar beneficio (título, descuento, categoría,
           valid_until)
           BenefitCouponPage: pantalla de cupón post-canje con canje_id visible

DÍA 4
├── Dev 2: Edge Function benefit-notify
│          Webhook en INSERT de benefits (Database Webhooks → benefit-notify)
│          Reutiliza patrón geoespacial de lost-pet-notify
│          Cargar secret si aplica (reutiliza WEBHOOK_SECRET existente)
└── Dev 3: Integración completa: crear beneficio → notificación → ver en listado → canjear → cupón

DÍA 5
├── Dev 1: Verificar anti-duplicado de canjes (UNIQUE constraint + RPC)
│          Verificar que beneficios vencidos no aparecen en la búsqueda
│          Verificar RLS: proveedor A no puede editar beneficios del proveedor B
└── Dev 3: Prueba e2e completa del flujo
           Verificar que usuarios sin sesión ven los beneficios (RN-035)
           Verificar que usuarios autenticados pueden canjear y ver el cupón
```

### Criterios de aceptación del Sprint 7

- [ ] Un proveedor activo puede crear, editar y desactivar beneficios desde su panel.
- [ ] Los beneficios activos son visibles por zona sin necesidad de sesión.
- [ ] Un usuario autenticado puede canjear un beneficio y ver el cupón en pantalla.
- [ ] El mismo usuario no puede canjear el mismo beneficio dos veces.
- [ ] Los beneficios vencidos no aparecen en el listado.
- [ ] Al publicar un beneficio, los usuarios cercanos reciben una notificación push.
- [ ] Un proveedor solo puede crear y editar sus propios beneficios (RLS).
- [ ] La RLS permite acceso anónimo a la lectura de beneficios activos.
