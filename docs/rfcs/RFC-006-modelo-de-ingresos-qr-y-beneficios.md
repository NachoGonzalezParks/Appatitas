# RFC-006: Modelo de ingresos — QR de identificación, chapita y red de beneficios

**Estado:** Propuesta (en revisión)
**Autor:** Ale (dev3)
**Fecha:** 2026-12-20
**Reemplaza:** el alcance de producto de la PR #60 (planes de Sprint 6 y 7). Esos planes se reescriben después de aprobar esta RFC.

> **Cómo leer esta RFC.** Las secciones "Decisión" registran lo acordado en la reunión del equipo de diciembre de 2026. Lo marcado **[IA]** es una propuesta de diseño del asistente para completar los huecos y se debe validar. La sección "Pendiente de definir" junta lo que falta resolver con la PO.

---

## Resumen

Bafri suma tres cosas al modelo actual (marketplace con comisión):

1. **QR de identificación por mascota**, virtual (en la app) e impreso en una **chapita** tercerizada.
2. **Red de beneficios**: descuentos de los negocios para los usuarios de Bafri.
3. **Nuevas fuentes de ingreso**: venta de chapitas, tarifa por canje confirmado y abono/destacado para negocios, además de la comisión.

El marketplace **se mantiene**. La red de beneficios se integra con él: en los servicios con turno, **el descuento sólo se aplica si se paga por Bafri**, y Bafri cobra la comisión sobre ese pago. El objetivo es reducir la fuga de clientes: que el tutor tenga un motivo para volver a pagar por la app después del primer contacto con el proveedor.

---

## Motivación

### 1. La comisión sola cobra una vez
El flujo de valor (§2.1 del SDD) cobra comisión por cada servicio pagado en la app. En servicios que se repiten (veterinaria, peluquería, paseos), después del primer turno tutor y proveedor tienden a arreglar por fuera y Bafri deja de cobrar. Un descuento que sólo existe pagando por Bafri le da al tutor un motivo para volver.

### 2. Hay negocios que no tienen turnos
Los pet shops venden productos; Bafri no. Hoy no hay forma de sumarlos ni de cobrarles. La red de beneficios con cupón presencial y el abono/destacado les dan un lugar en Bafri.

### 3. "Mascota perdida" depende de que los dos tengan la app
HU-012 a HU-015 avisan a usuarios de Bafri cercanos. Si quien encuentra a la mascota no tiene la app, no hay contacto. Un QR en el collar lo puede escanear cualquier celular, sin instalar nada.

### 4. La PR #60 propone esto sin modelar el cobro ni pasar por RFC
- Declara que la red de beneficios "no genera ingresos en esta versión".
- La validación del canje es visual, así que no se puede medir.
- Usa números ya tomados: HU-021 (Moderación de reportes) y RN-026 (publicación automática al cerrar un reporte).
- Agrega HU, RN, un bounded context y tablas con el SDD bloqueado (`SDD_LOCK.md`).

---

## Decisión

### A. Fuentes de ingreso

| Fuente | Quién paga | Cuándo se cobra |
|---|---|---|
| **Comisión por servicio** (existente, RN-001) | Proveedor (se descuenta del pago) | Al completarse un servicio reservado y pagado en la app |
| **Tarifa por canje** | Negocio | Por cada cupón presencial **confirmado** por el negocio |
| **Abono / destacado** | Negocio | Mensual, por aparecer destacado o por un plan de herramientas |
| **Venta de chapitas** | Tutor (online) o negocio (compra por lote) | Al comprar |

**Regla de no doble cobro [IA]:** un beneficio aplicado a una reserva pagada en Bafri genera **sólo comisión**, no tarifa por canje. La tarifa por canje aplica únicamente a los cupones presenciales (compras fuera de la app).

### B. Dos tipos de beneficio

| Tipo | Para qué negocios | Cómo se usa | Qué cobra Bafri |
|---|---|---|---|
| **Beneficio en turno** | Con turnos (veterinaria, peluquería, paseos, guardería, adiestramiento) | Se aplica automáticamente al pagar la reserva en la app (HU-017). Si el tutor arregla por fuera, no hay descuento. | Comisión sobre el monto pagado |
| **Cupón presencial** | Sin turnos (pet shops) o compras en el local | El tutor obtiene un código o QR de cupón; el negocio lo **confirma en la app**. | Tarifa por canje confirmado |

Un mismo negocio puede ofrecer los dos tipos.

### C. QR de identificación

- Cada mascota tiene un **QR virtual** que el tutor ve en la app y puede descargar o imprimir.
- Cada QR apunta a una **página pública** (`/q/:codigo`) que se abre en cualquier celular sin instalar la app ni iniciar sesión.
- **Diseño del código [IA]:** el QR no apunta directamente a la mascota sino a un **código** (`pet_tags`) que se vincula a una mascota. Así sirve igual para:
  - el QR virtual (un código que se crea automáticamente con la mascota);
  - las chapitas personalizadas (un código creado al hacer el pedido);
  - las chapitas pre-impresas (códigos creados por lote, sin mascota hasta que se activan).
  Si se pierde la chapita, se desactiva ese código y se vincula otro, sin tocar la mascota.
- **Integración con mascota perdida [IA]:** si la mascota tiene un reporte `lost` activo (HU-012), la página pública lo muestra destacado y ofrece avisar al tutor.

### D. Chapita impresa (fabricación y envío tercerizados)

Dos modalidades:

| | Pre-impresa | Personalizada |
|---|---|---|
| Fabricación | Por lote, todas iguales salvo el código | Una por pedido, con el nombre de la mascota |
| Canal | Venta online y mostradores de negocios de la red | Pedido desde la app |
| Activación | El tutor la escanea y la vincula a su mascota | Ya sale vinculada |
| Seguimiento en la app | Lotes y códigos (asignado a qué negocio, activado o no) | Pedido con estados: pagado → en producción → enviado → entregado |

- **Cobro de la chapita:** es una **venta propia de Bafri**, no una operación de marketplace. Se cobra con Checkout Pro desde la cuenta de Mercado Pago de Bafri, sin reparto.
- **Proveedor externo:** recibe los pedidos y los lotes, fabrica y envía. **[IA]** Para empezar, el traspaso al proveedor puede ser manual (el Admin exporta los pedidos); una integración automática queda para cuando el volumen lo justifique.

### E. Confirmación del canje

- El tutor obtiene el cupón en la app y recibe un **código único** con su QR.
- El negocio abre "Validar cupón" en su panel, escanea o tipea el código y confirma.
- El canje queda registrado con fecha, negocio y quién confirmó. Es la base de la tarifa por canje y de las estadísticas.

**Riesgo de incentivo [IA]:** si el negocio paga por cada canje confirmado, tiene un motivo para no confirmarlos. Mitigaciones posibles:
- el descuento sólo vale si se confirma (el tutor lo va a exigir);
- el tutor puede marcar "no me lo confirmaron" y el Admin lo revisa;
- seguimiento por negocio de cupones emitidos contra confirmados.

### F. Abono y destacado

- **Destacado:** el negocio aparece primero en su zona en la búsqueda (HU-016) y en el listado de beneficios, **siempre rotulado como destacado**.
- **Abono:** plan mensual para negocios. Qué incluye queda pendiente (ver más abajo).
- **[IA] Para la primera versión:** el Admin marca un negocio como destacado hasta una fecha y el cobro se hace fuera de la app (factura manual). El cobro automático por suscripción de Mercado Pago se suma después, si el volumen lo justifica.

### G. Negocios sin turnos

Hoy todo proveedor tiene categorías de servicio con turnos. **[IA]** Se suma la categoría **Pet shop / Tienda**, y un indicador de si el negocio **acepta reservas**. Un negocio que no acepta reservas aparece en la red de beneficios y en la búsqueda, pero no se puede reservar con él.

---

## Historias de usuario

### Nuevas
La numeración sigue la última existente (HU-021). Los números de la PR #60 quedan sin efecto.

| HU | Actor | Título |
|---|---|---|
| HU-022 | Tutor | QR de identificación de la mascota (ver, descargar, imprimir, desactivar) |
| HU-023 | Cualquier persona (anónimo) | Página pública del QR: ver datos mínimos y contactar al tutor |
| HU-024 | Tutor | Activar una chapita pre-impresa y vincularla a una mascota |
| HU-025 | Tutor | Comprar una chapita personalizada y seguir el pedido |
| HU-026 | Admin | Gestionar lotes de chapitas, pedidos y su envío al proveedor externo |
| HU-027 | Proveedor | Publicar y administrar beneficios (en turno o cupón presencial) |
| HU-028 | Tutor | Explorar beneficios cerca y obtener un cupón |
| HU-029 | Proveedor | Validar y confirmar un cupón presencial |
| HU-030 | Admin | Destacados y liquidación de tarifas por canje y abonos |

### Modificadas

| HU | Cambio |
|---|---|
| HU-005 | Categoría Pet shop / Tienda; indicador "acepta reservas" |
| HU-016 | Mostrar beneficios activos y destacados en la búsqueda; filtro "con beneficio" |
| HU-017 | Aplicar un beneficio en turno al pagar; la comisión se calcula sobre el monto pagado |
| HU-019 | Panel con canjes, pedidos de chapitas y destacados |
| HU-012 / HU-015 | La página pública del QR refleja si la mascota está reportada como perdida |

---

## Reglas de negocio

### Nuevas [IA] (redacción a validar)
La numeración sigue la última existente (RN-026).

| RN | Regla |
|---|---|
| RN-027 | Cada código QR es único, aleatorio y no deducible (no secuencial). Una mascota puede tener varios códigos activos: el virtual y una o más chapitas. |
| RN-028 | La página pública del QR muestra sólo los datos que el tutor habilitó. Nunca muestra la dirección ni el historial de salud. |
| RN-029 | Una chapita pre-impresa se activa una sola vez. Sólo el tutor de la mascota vinculada puede desactivarla. |
| RN-030 | Al dar de baja una mascota (RN-003), sus códigos QR pasan a inactivos y la página pública deja de mostrar sus datos. |
| RN-031 | Un beneficio en turno se aplica sólo a reservas pagadas en la app. La comisión se calcula sobre el monto efectivamente pagado, con el descuento ya aplicado. |
| RN-032 | Un cupón presencial es único por tutor y beneficio, tiene vencimiento y sólo lo puede confirmar el negocio que lo emitió. |
| RN-033 | La tarifa por canje se devenga sólo por cupones presenciales confirmados. Un beneficio aplicado a una reserva pagada no genera tarifa por canje. |
| RN-034 | Cada beneficio tiene vigencia, cupo total opcional y límite de usos por tutor. |
| RN-035 | Sólo los proveedores en estado `active` (RN-002) pueden publicar beneficios. |
| RN-036 | Todo resultado destacado se muestra rotulado como tal. |

### Modificadas

| RN | Cambio |
|---|---|
| RN-001 | Aclarar que la base de la comisión es el monto pagado (con el descuento ya aplicado) y que es una de varias fuentes de ingreso. |

---

## Tablas afectadas [IA] (esquema a detallar con dev1)

### Nuevas

| Tabla | Propósito | Columnas principales |
|---|---|---|
| `pet_tags` | Códigos QR (virtuales y chapitas) | `code` (único, aleatorio), `kind` (`virtual` \| `preprinted` \| `custom`), `pet_id` (nullable hasta la activación), `batch_id`, `status` (`unassigned` \| `active` \| `disabled`), `activated_at` |
| `tag_batches` | Lotes de chapitas pre-impresas | `quantity`, `supplier`, `assigned_provider_id` (negocio que las vende), `created_at` |
| `tag_orders` | Pedidos de chapitas personalizadas | `tutor_id`, `pet_id`, `tag_id`, `status`, `amount`, `payment_ref`, `shipping_address`, `tracking_code` |
| `benefits` | Beneficios publicados | `provider_id`, `kind` (`booking` \| `in_store`), `discount_type`, `discount_value`, `valid_from`, `valid_until`, `max_total`, `max_per_tutor`, `status` |
| `benefit_redemptions` | Cupones emitidos y canjes | `benefit_id`, `tutor_id`, `code`, `status` (`issued` \| `confirmed` \| `expired`), `booking_id` (nullable), `confirmed_by`, `confirmed_at` |
| `provider_charges` | Lo que se le factura a cada negocio | `provider_id`, `concept` (`redemption_fee` \| `subscription` \| `featured`), `amount`, `period`, `reference_id`, `status` |

### Modificadas

| Tabla | Cambio |
|---|---|
| `providers` | `accepts_bookings` (boolean), `featured_until` (timestamp), categoría Pet shop / Tienda |
| `bookings` | `benefit_redemption_id`, monto original y monto pagado (relacionado con GAP-002 y GAP-007) |
| `pets` | Opciones de qué datos muestra la página pública del QR |

### Seguridad
- **[IA]** La página pública del QR lee datos mediante una **RPC `SECURITY DEFINER`** que devuelve sólo los campos permitidos, en vez de abrir `pets` a `anon`. Es el mismo criterio que se propuso para el pasaporte (handoff de Nacho, 1.A).
- Limitar intentos de lectura por código para evitar que se recorran códigos al azar.
- Sólo el negocio emisor puede confirmar sus cupones (RLS por `provider_id`).

---

## Bounded contexts

- **QR y chapitas:** dentro de BC-02 (Perfiles/Mascotas), con dependencia de BC-04 (Comunidad) por el estado de mascota perdida. **[IA]** Alternativa: un contexto propio "Identificación" si crece la parte de pedidos.
- **Beneficios:** un contexto nuevo, **BC-06 Beneficios**, que depende de BC-02 (proveedores) y de BC-05 (reservas y pagos) para el beneficio en turno.

---

## Integraciones (dev3)

| Necesidad | Cómo |
|---|---|
| Cobro de chapitas | Checkout Pro con la cuenta propia de Bafri (sin reparto) + webhook de confirmación |
| Beneficio en turno | `mp-create-payment` (Sprint 5) calcula el monto con el descuento y la comisión sobre ese monto |
| Abono (más adelante) | Suscripciones de Mercado Pago o cobro manual en la primera versión |
| Generación del QR | En el cliente (librería de QR) o en una Edge Function que devuelva el PNG |
| Pedidos al proveedor de chapitas | Manual en la primera versión (exportación desde el panel Admin) |
| Avisos | Push al tutor cuando se escanea el QR de una mascota perdida; mail al confirmar un pedido |

---

## Documentos a actualizar

| Documento | Cambio |
|---|---|
| `docs/SDD_MASTER.md` | §2.1 Flujo de valor (varias fuentes de ingreso), §2.2 actores (negocio sin turnos), §3 roadmap, HU nuevas y modificadas |
| `docs/business-rules.md` | RN-027 a RN-036; ajuste de RN-001 |
| `docs/architecture/database.md` | Tablas nuevas y columnas nuevas |
| `docs/architecture/security.md` | RPC pública del QR, RLS de beneficios y canjes |
| `docs/domain-map.md` | BC-06 Beneficios; QR en BC-02 |
| `docs/traceability.md` | HU → RN → tablas → UI de todo lo nuevo |
| `docs/system-architecture.md` | Flujos de QR público, canje y compra de chapita |
| `docs/technical-backlog.md` | Orden de desarrollo |
| `docs/GAP_ANALYSIS.md` | GAP-002 sigue abierto; registrar los nuevos pendientes de definición |
| `docs/SDD_LOCK.md` | Sumar RFC-006 al corpus |
| `docs/sprint-6-plan.md`, `docs/sprint-7-plan.md` (PR #60) | Reescribir sobre esta RFC |
| ADR-004 (Mercado Pago) | Nota: además del marketplace, Bafri cobra ventas propias (chapitas) y eventualmente abonos |

---

## Orden de implementación sugerido [IA]

| Etapa | Alcance | Depende de |
|---|---|---|
| 1 | QR virtual + página pública (HU-022, HU-023) | Nada; se puede hacer ya |
| 2 | Chapita pre-impresa: lotes y activación (HU-024, parte de HU-026) | Etapa 1; proveedor de chapitas |
| 3 | Beneficios con cupón presencial y confirmación (HU-027 a HU-029) | Proveedores activos (HU-020) |
| 4 | Reservas y pagos con beneficio en turno (HU-017 + RN-031) | Sprint 5; figura fiscal y cuenta de Mercado Pago |
| 5 | Chapita personalizada con pago (HU-025) | Cuenta de Mercado Pago propia de Bafri |
| 6 | Destacados, abono y liquidación (HU-030) | Volumen de negocios |

Las etapas 1 a 3 **no dependen de Mercado Pago ni de lo fiscal**. Se pueden construir mientras se destraban los pagos.

---

## Pendiente de definir (PO y equipo)

| # | Tema | Pregunta |
|---|---|---|
| 1 | Comisión (GAP-002) | ¿Qué porcentaje? ¿Igual para clientes nuevos y recurrentes? |
| 2 | Tarifa por canje | ¿Monto fijo o porcentaje del descuento? ¿Cómo se le cobra al negocio? |
| 3 | Abono | ¿Qué incluye y cuánto sale? ¿Se lanza junto con el destacado o después? |
| 4 | Chapita | Proveedor, material, costo unitario, precio de venta, margen del negocio que la revende |
| 5 | Página pública del QR | ¿Qué datos puede mostrar el tutor? (nombre, foto, teléfono, WhatsApp, "necesita medicación") ¿Contacto directo o mediado por Bafri? |
| 6 | Cupones | Vencimiento por defecto, límites, qué pasa si el negocio no confirma |
| 7 | Quién financia el descuento | Sólo el negocio, o parte Bafri (saldo a favor) |
| 8 | Fiscal | Facturar venta de bienes (chapitas) y servicios a negocios (tarifas y abonos) requiere figura fiscal; consultar con el contador |
| 9 | Legal | Venta a distancia de chapitas: arrepentimiento, garantía, envíos |

---

## Riesgos

| Riesgo | Mitigación |
|---|---|
| El negocio no confirma canjes para no pagar la tarifa | Descuento atado a la confirmación; reclamo del tutor; seguimiento de emitidos contra confirmados |
| Negocio y tutor arreglan un descuento mayor por fuera | Comisión moderada en clientes recurrentes; herramientas que hagan conveniente quedarse (agenda, recordatorios, cobros) |
| Lectura masiva de páginas públicas recorriendo códigos | Códigos aleatorios largos; límite de lecturas; datos mínimos |
| Exposición de datos del tutor en la página pública | Datos opcionales y configurables; contacto mediado como opción |
| Logística de chapitas (pérdidas, devoluciones) | Tercerizar; empezar por la pre-impresa, que se vende en mostradores |
| Alcance grande | Implementación por etapas; las etapas 1 a 3 no dependen de los pagos |
| Todo cobro depende de la figura fiscal | Tratarlo como prerrequisito del lanzamiento con cobro |

---

## ADR requerido

- **ADR-009 (propuesto):** códigos QR desacoplados de la mascota (`pet_tags`) y lectura pública mediante RPC.
- **Nota en ADR-004:** Mercado Pago también para ventas propias de Bafri (chapitas), además del marketplace.

*(El ADR-008 queda reservado para la plataforma de despliegue, RFC-005.)*
