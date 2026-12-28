# RFC-006: Modelo de ingresos — QR de identificación, chapita y red de beneficios

**Estado:** Propuesta (en revisión)
**Autor:** Ale (dev3)
**Fecha:** 2026-12-20 · **Actualizada:** 2026-12-28
**Reemplaza:** el alcance de producto de la PR #60 (planes de Sprint 6 y 7), cerrada sin mergear el 22/12. Esos planes se reescriben después de aprobar esta RFC.

> **Cómo leer esta RFC.** La sección "Decisión" reúne lo acordado en la reunión del equipo de diciembre de 2026 y las definiciones que Ale agregó el 28/12 (valores, cupones, zonas, datos del QR y orden de implementación), ya aprobadas por la PO. Falta la revisión de dev1 y dev2. Lo marcado **[IA]** es una propuesta de diseño del asistente para completar los huecos y se debe validar. La sección "Pendiente de definir" junta lo que falta resolver con la PO.

---

## Resumen

Bafri suma tres cosas al modelo actual (marketplace con comisión):

1. **QR de identificación por mascota**, virtual (en la app) e impreso en una **chapita** tercerizada.
2. **Red de beneficios**: descuentos de los negocios para los usuarios de Bafri.
3. **Nuevas fuentes de ingreso**: venta de chapitas, tarifa por canje confirmado y abono destacado para negocios, además de la comisión.

El marketplace **se mantiene**. La red de beneficios se integra con él: en los servicios con turno, **el descuento sólo se aplica si se paga por Bafri**, y Bafri cobra una comisión configurable. El objetivo es reducir la fuga de clientes: que el tutor tenga un motivo para volver a pagar por la app después del primer contacto con el proveedor.

---

## Motivación

### 1. La comisión sola cobra una vez
El flujo de valor (§2.1 del SDD) cobra comisión por cada servicio pagado en la app. En servicios que se repiten (veterinaria, peluquería, paseos), después del primer turno tutor y proveedor tienden a arreglar por fuera y Bafri deja de cobrar. Un descuento que sólo existe pagando por Bafri le da al tutor un motivo para volver.

### 2. Hay negocios que no tienen turnos
Los pet shops venden productos; Bafri no. Hoy no hay forma de sumarlos ni de cobrarles. La red de beneficios con cupón presencial y el abono destacado les dan un lugar en Bafri.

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
| **Abono destacado** (opcional) | Negocio | Mensual, por aparecer entre los primeros 5 de su rubro y zona |
| **Venta de chapitas** | Tutor (online) o negocio (compra por lote) | Al comprar |

**Regla de no doble cobro [IA]:** un beneficio aplicado a una reserva pagada en Bafri genera **sólo comisión**, no tarifa por canje. La tarifa por canje aplica únicamente a los cupones presenciales (compras fuera de la app).

### B. Dos tipos de beneficio

| Tipo | Para qué negocios | Cómo se usa | Qué cobra Bafri |
|---|---|---|---|
| **Beneficio en turno** | Con turnos (veterinaria, peluquería, paseos, guardería, adiestramiento) | Se aplica automáticamente al pagar la reserva en la app (HU-017). Si el tutor arregla por fuera, no hay descuento. | Comisión, según el acuerdo del proveedor |
| **Cupón presencial** | Sin turnos (pet shops) o compras en el local | El tutor obtiene un código o QR de cupón; el negocio lo **confirma en la app**. | Tarifa por canje confirmado |

Un mismo negocio puede ofrecer los dos tipos.

**Forma del descuento:** porcentaje o monto fijo, con condiciones opcionales. Ejemplos:

| Ejemplo | Descuento | Condiciones |
|---|---|---|
| Pet shop | 5% | Compra mayor a $50.000 en alimento balanceado |
| Peluquería | 10% | Corte de pelo, de lunes a jueves |
| Pet shop | $10.000 | Productos de la marca XXX |
| Paseador | 10% | Paseos, durante enero |
| Guardería | $20.000 | Estadía mayor a 10 días, durante febrero |

**[IA]** En los turnos, la app comprueba las condiciones (servicio, día, fecha, duración). En los locales las comprueba el negocio al confirmar, porque Bafri no conoce la compra.

### C. QR de identificación

- Cada mascota tiene un **QR virtual** que el tutor ve en la app y puede **descargar e imprimir gratis** por su cuenta. La chapita es un opcional con costo.
- El tutor decide qué se muestra: nombre de la mascota, foto (opcional) y una o varias formas de contacto (teléfono, WhatsApp, Instagram, Facebook, mail).
- **[IA] Activación:** el código se crea con la mascota, pero la página no se publica hasta que el tutor elige al menos un contacto. Las mascotas ya cargadas también reciben su código.
- **[IA] Contactos:** se guardan aparte de los datos de la cuenta. El mail de registro no se muestra salvo que el tutor lo elija.
- **[IA] Qué ve quien escanea:** datos y contacto si está activo; "chapita sin activar" si es una pre-impresa libre; un mensaje neutro si está desactivado o no existe.
- **[IA] Primera versión:** contacto directo (llamar, WhatsApp, redes, mail). El aviso al tutor con la ubicación de quien escanea queda para después: necesita consentimiento, límite de envíos y una tabla propia.
- **Condición previa:** el QR impreso lleva la dirección web, así que el **dominio definitivo** tiene que estar antes de entregar el primero.
- Cada QR apunta a una **página pública** (`/q/:codigo`) que se abre en cualquier celular sin instalar la app ni iniciar sesión.
- **Diseño del código [IA]:** el QR no apunta directamente a la mascota sino a un **código** (`pet_tags`) que se vincula a una mascota. Así sirve igual para:
  - el QR virtual (un código que se crea automáticamente con la mascota);
  - las chapitas personalizadas (un código creado al hacer el pedido);
  - las chapitas pre-impresas (códigos creados por lote, sin mascota hasta que se activan).
  Si se pierde la chapita, se desactiva ese código y se vincula otro, sin tocar la mascota.
- **Integración con mascota perdida [IA]:** si la mascota tiene un reporte `lost` activo (HU-012), la página pública lo muestra destacado, junto con los contactos del tutor. Se consideran sólo reportes con `type = 'lost'` y `status = 'lost'`: los de mascota encontrada también usan ese estado.

### D. Chapita impresa (fabricación y envío tercerizados)

Dos modalidades:

| | Pre-impresa | Personalizada |
|---|---|---|
| Fabricación | Por lote, todas iguales salvo el código | Una por pedido, con el nombre de la mascota |
| Canal | Venta online al principio; mostradores cuando haya negocios en la red (etapa B) | Pedido desde la app |
| Activación | El tutor la escanea y la vincula a su mascota | Ya sale vinculada |
| Seguimiento en la app | Lotes y códigos (asignado a qué negocio, activado o no) | Pedido con estados: pagado → en producción → enviado → entregado |

- **[IA] Clave de activación:** la pre-impresa trae, dentro del envase, una clave distinta del QR. Sin eso, cualquiera que escanee una chapita exhibida podría activarla antes de que se venda.
- **[IA] Prueba de impresión:** comprobar que el QR se lea en el tamaño real de la chapita, con desgaste y con celulares comunes, antes de encargar un lote.
- **Cobro de la chapita:** es una **venta propia de Bafri**, no una operación de marketplace. Se cobra con Checkout Pro desde la cuenta de Mercado Pago de Bafri, sin reparto.
- **Proveedor externo:** recibe los pedidos y los lotes, fabrica y envía. **[IA]** Para empezar, el traspaso al proveedor puede ser manual (el Admin exporta los pedidos); una integración automática queda para cuando el volumen lo justifique.

### E. Confirmación del canje

- El tutor obtiene el cupón en la app y recibe un **código único** con su QR.
- El negocio abre "Validar cupón" en su panel, escanea o tipea el código y confirma.
- Cada cupón es de **un solo uso** y con duración configurable. Estados: emitido, reservado (pago de un turno en curso), usado, vencido, anulado.
- **[IA]** El código del cupón se puede tipear, así que es corto (8 caracteres o más). Es seguro porque sólo lo confirma el negocio emisor con sesión iniciada y con límite de intentos. No aplica al código del QR, que es público y tiene que ser largo.
- **[IA] Cupo:** cuentan los cupones emitidos vigentes y los usados. Los vencidos o anulados sin usar liberan su lugar.
- Se puede **anular**, y queda registrado quién, cuándo y por qué.
- **Renovación:** después de usar un cupón, o como promoción semanal o mensual, el tutor puede recibir uno nuevo. Cantidad, frecuencia y descuento se acuerdan antes con el negocio.
- El canje queda registrado con fecha, negocio, quién confirmó y la **operación** en la que se usó (la reserva, o los datos de la compra en el local). Es la base de la tarifa por canje y de las estadísticas.

**Riesgo de incentivo [IA]:** si el negocio paga por cada canje confirmado, tiene un motivo para no confirmarlos. Mitigaciones posibles:
- el descuento sólo vale si se confirma (el tutor lo va a exigir);
- el tutor puede marcar "no me lo confirmaron" y el Admin lo revisa;
- seguimiento por negocio de cupones emitidos contra confirmados.

El mismo incentivo existe para **informar una compra menor** a la real cuando el descuento es un porcentaje. Mitigación: el tutor ve en su app el monto y el descuento registrados, y puede reclamar.

### F. Abono destacado

Destacado y abono pasan a ser **un solo producto**: un abono mensual que incluye la posición destacada.

- El negocio aparece entre los **primeros 5** de su rubro en su zona, siempre rotulado como publicidad.
- Cupo: 5 por rubro y zona. Con el cupo completo no se vende más.
- **Zonas iniciales:** Córdoba Capital es una sola; cada localidad (Alta Gracia, Carlos Paz, Monte Cristo, etc.) es otra. Dividir Capital queda para cuando haya volumen.
- **[IA]** La zona es la del tutor que busca, no la dirección del negocio.
- **[IA]** Los 5 rotan entre sí; no se vende una posición fija. Sólo aparecen si cumplen los filtros de la búsqueda.
- **[IA]** Antes de pagar, el negocio ve rubro, zona, fechas, precio y qué no se garantiza.
- **[IA]** Posibles agregados al abono: estadísticas de vistas y cupones, y cupones sin tarifa.
- **[IA]** Al principio el Admin lo carga a mano y se cobra fuera de la app.

### G. Negocios sin turnos

Hoy todo proveedor tiene categorías de servicio con turnos. **[IA]** Se suma la categoría **Pet shop / Tienda**, y un indicador de si el negocio **acepta reservas**. Un negocio que no acepta reservas aparece en la red de beneficios y en la búsqueda, pero no se puede reservar con él.

### H. Acuerdos comerciales por proveedor

- Comisión, tarifa por canje y abono destacado tienen un **valor por defecto configurable** y pueden tener **condiciones propias por proveedor**.
- Las condiciones se pueden renegociar e ir por tramos (ejemplo: 3 meses al 5% y 9 meses al 10%).
- **Tarifa por canje inicial: 10% del descuento otorgado.** Se puede bajar, subir o dejar en cero por un período. También admite un monto fijo.
- Si el descuento es un porcentaje, el negocio informa el monto de la compra al confirmar; si es un monto fijo, no hace falta.
- **Comisión por turno:** también configurable, sobre **lo pagado** o sobre **el descuento**, según el acuerdo.
  - Ejemplo con un turno de $20.000, 10% de descuento y 10% de comisión: sobre lo pagado son $1.800; sobre el descuento, $200.
  - Sobre el descuento, un turno **sin beneficio no deja comisión**. **[IA]** Por eso se propone "sobre lo pagado" como valor por defecto.
- **[IA]** Cada operación guarda el valor vigente en ese momento; los cambios no son retroactivos. Al vencer el último tramo rige el valor por defecto, con aviso previo.
- **[IA]** La comisión puede distinguir cliente nuevo de recurrente.

---

## Historias de usuario

### Nuevas
La numeración sigue la última existente (HU-021). Los números de la PR #60 quedan sin efecto.

| HU | Actor | Título |
|---|---|---|
| HU-022 | Tutor | QR de identificación de la mascota (ver, elegir datos visibles, descargar, imprimir, desactivar) |
| HU-023 | Cualquier persona (anónimo) | Página pública del QR: ver datos mínimos y contactar al tutor |
| HU-024 | Tutor | Activar una chapita pre-impresa y vincularla a una mascota |
| HU-025 | Tutor | Comprar una chapita personalizada y seguir el pedido |
| HU-026 | Admin | Gestionar lotes de chapitas, pedidos y su envío al proveedor externo |
| HU-027 | Proveedor | Publicar y administrar beneficios (en turno o cupón presencial) |
| HU-028 | Tutor | Explorar beneficios cerca y obtener un cupón |
| HU-029 | Proveedor | Validar y confirmar un cupón presencial |
| HU-030 | Admin | Abonos destacados (zonas, cupos, períodos) y liquidación mensual a los negocios |
| HU-031 | Admin | Configurar valores por defecto y acuerdos comerciales por proveedor |

### Criterios de aceptación: QR gratis [IA]

Se detallan las dos primeras historias que se van a programar. Las demás se completan antes de empezar cada etapa.

**HU-022 · QR de identificación de la mascota (tutor)**
- Cada mascota tiene un QR que el tutor puede ver, descargar e imprimir gratis, incluidas las mascotas ya cargadas.
- El tutor elige qué mostrar: nombre, foto (opcional) y uno o varios contactos (teléfono, WhatsApp, Instagram, Facebook, mail).
- La página no se publica hasta que haya al menos un contacto elegido.
- El mail de la cuenta no se muestra salvo que el tutor lo elija.
- Los cambios se reflejan sin volver a imprimir el QR.
- El tutor puede desactivar el QR y volver a activarlo.
- Si la mascota se da de baja o se elimina la cuenta, la página deja de mostrar sus datos.

**HU-023 · Página pública del QR (cualquier persona)**
- Se abre en `/q/:codigo` desde cualquier celular, sin instalar la app ni iniciar sesión.
- Muestra sólo lo que eligió el tutor, con botones de contacto directo.
- Nunca muestra la dirección ni el historial de salud.
- Si la mascota tiene un reporte de pérdida activo, lo destaca.
- Un código inexistente, desactivado o sin publicar muestra un mensaje neutro, sin datos.
- Los buscadores no la indexan.

### Modificadas

| HU | Cambio |
|---|---|
| HU-005 | Categoría Pet shop / Tienda; indicador "acepta reservas" |
| HU-016 | Mostrar beneficios activos y destacados en la búsqueda; filtro "con beneficio" |
| HU-017 | Aplicar un beneficio en turno al pagar; la comisión se calcula según el acuerdo vigente (RN-038) |
| HU-019 | Panel con canjes, pedidos de chapitas y destacados |
| HU-012 / HU-015 | La página pública del QR refleja si la mascota está reportada como perdida |

---

## Reglas de negocio

### Nuevas [IA] (redacción a validar)
La numeración sigue la última existente (RN-026).

| RN | Regla |
|---|---|
| RN-027 | Cada código QR es único, aleatorio (16 bytes o más) y no secuencial. Una mascota puede tener varios códigos activos: el virtual y una o más chapitas. |
| RN-028 | La página pública se publica recién cuando el tutor elige al menos un contacto. Muestra sólo los datos que el tutor habilitó. Nunca muestra la dirección ni el historial de salud. |
| RN-029 | Una chapita pre-impresa se activa una sola vez, con su clave de activación. Sólo el tutor de la mascota vinculada puede desactivarla. |
| RN-030 | Al dar de baja una mascota (RN-003) o eliminar la cuenta, sus códigos QR pasan a inactivos y la página pública deja de mostrar sus datos. Un código nunca vuelve a quedar libre. |
| RN-031 | Un beneficio en turno se aplica sólo a reservas pagadas en la app. La comisión se calcula sobre lo efectivamente pagado o sobre el descuento, según el acuerdo vigente. |
| RN-032 | Cada cupón es de un solo uso y tiene vencimiento. El presencial sólo lo puede confirmar el negocio que ofrece el beneficio. El tutor puede obtener otro cupón del mismo beneficio según la frecuencia acordada. |
| RN-033 | La tarifa por canje se devenga sólo por cupones presenciales confirmados. Un beneficio aplicado a una reserva pagada no genera tarifa por canje. |
| RN-034 | Cada beneficio tiene vigencia, cantidad de cupones, frecuencia de renovación por tutor y condiciones de uso. Los cupones vencidos o anulados sin usar no cuentan para el cupo. |
| RN-035 | Sólo los proveedores en estado `active` (RN-002) pueden publicar beneficios. Si dejan de estarlo, sus beneficios no se muestran ni emiten cupones. |
| RN-036 | Todo resultado destacado se muestra rotulado como publicidad. |
| RN-037 | Hay como máximo 5 destacados simultáneos por rubro y zona. Con el cupo completo no se vende otro. |
| RN-038 | Comisión, tarifa por canje y abono destacado usan el acuerdo vigente del proveedor; si no hay, el valor por defecto. |
| RN-039 | Cada operación conserva el valor vigente al realizarse. Los cambios de condiciones no son retroactivos. |
| RN-040 | Un cupón anulado o vencido no se puede usar. Toda anulación registra autor, fecha y motivo. |
| RN-041 | Un cupón queda reservado mientras el pago del turno está pendiente. Si el pago no se completa, o si se cancela una reserva pagada con cupón, vuelve a estar disponible si no venció. |

### Modificadas

| RN | Cambio |
|---|---|
| RN-003 | La baja de una mascota también desactiva sus códigos QR (`soft_delete_pet`). |
| RN-001 | Aclarar que el porcentaje y la base (lo pagado o el descuento) son configurables, y que es una de varias fuentes de ingreso. Se mantiene que sólo se cobra sobre servicios completados. |

---

## Tablas afectadas [IA] (esquema a detallar con dev1)

### Nuevas

| Tabla | Propósito | Columnas principales |
|---|---|---|
| `pet_tags` | Códigos QR (virtuales y chapitas) | `code` (único, aleatorio), `kind` (`virtual` \| `preprinted` \| `custom`), `pet_id` (nullable hasta la activación), `batch_id`, `status` (`unassigned` \| `active` \| `disabled`), clave de activación (sólo su hash), `activated_at` |
| `tag_batches` | Lotes de chapitas pre-impresas | `quantity`, `supplier`, `assigned_provider_id` (negocio que las vende), `created_at` |
| `pet_contacts` | Contactos que muestra el QR | `pet_id`, `kind` (`phone` \| `whatsapp` \| `instagram` \| `facebook` \| `email`), `value`, `visible` |
| `tag_orders` | Pedidos de chapitas (pre-impresas y personalizadas) | `tutor_id`, `kind`, `pet_id` (nullable), `tag_id` (nullable), `status`, `amount`, `payment_ref`, `shipping_address`, `tracking_code` |
| `benefits` | Beneficios publicados | `provider_id`, `kind` (`booking` \| `in_store`), `discount_type`, `discount_value`, `valid_from`, `valid_until`, `max_total`, `renewal_frequency`, `conditions` (servicio o producto, marca, días, compra mínima, duración mínima), `status` |
| `benefit_redemptions` | Cupones emitidos y canjes | `benefit_id`, `tutor_id`, `code`, descuento y condiciones al emitirse, `status` (`issued` \| `reserved` \| `confirmed` \| `expired` \| `cancelled`), `expires_at`, `booking_id` (nullable), `purchase_amount` (nullable), `confirmed_by`, `confirmed_at`, `cancelled_by`, `cancelled_at`, `cancel_reason`, `dispute_status` |
| `provider_agreements` | Valores por defecto y acuerdos por proveedor | `provider_id` (nullable = por defecto), `concept`, `value_type` (`fixed` \| `percent`), `base` (`discount` \| `paid_amount`), `value`, `valid_from`, `valid_until`, `created_by` |
| `zones` | Zonas en las que se venden destacados | `name`, localidad y, más adelante, barrios que incluye; `status` |
| `featured_slots` | Destacados vendidos | `provider_id`, `category`, `zone_id`, `starts_at`, `ends_at`, `price` |
| `provider_charges` | Lo que se le factura a cada negocio | `provider_id`, `concept` (`redemption_fee` \| `featured_plan`), `amount`, `period`, `redemption_id` o `featured_slot_id` según el concepto (sólo agregado, sin edición) |
| `provider_statements` | Liquidación mensual | `provider_id`, `period`, `total`, `status` |

### Modificadas

| Tabla | Cambio |
|---|---|
| `providers` | `accepts_bookings` (boolean), categoría Pet shop / Tienda |
| `bookings` | `benefit_redemption_id`, monto original, monto pagado, comisión aplicada y duración o fecha de fin (hoy sólo hay `scheduled_at`; una estadía la necesita). Relacionado con GAP-002 y GAP-007 |
| `pets` | Si la página pública muestra el nombre y la foto. El bucket `pets` es privado: mostrar la foto requiere una URL firmada |

### Seguridad
- **[IA]** La página pública del QR lee datos mediante una **RPC `SECURITY DEFINER`** que devuelve sólo los campos permitidos, en vez de abrir `pets` a `anon`. Es el mismo criterio del pasaporte (`get_passport_by_hash`). Comprueba al leer que la mascota no esté dada de baja.

De la revisión de dev1 en esta PR (22/12):
- **Activar una chapita:** RPC atómica (`claim_tag`) que asigna sólo si el código está libre y la mascota es de quien llama. Los códigos sin mascota los ve sólo el Admin.
- **Emitir un cupón:** RPC que cuenta y bloquea en una sola operación, para no superar la cantidad acordada.
- **Confirmar un cupón:** RPC idempotente que verifica el negocio emisor y que el cupón siga emitido.
- **Pedidos de chapitas:** la dirección la leen sólo el tutor y el Admin; monto y estado los escribe sólo el servidor.
- **Cargos a negocios:** sólo agregado, accesibles por Admin y servidor.
- **Destacados y acuerdos comerciales:** sólo los escribe el Admin (`featured_slots`, `provider_agreements`).
- **Reservas:** se crean del lado del servidor (la migración 041 cerró la escritura directa).

Agregados después de revisar todo junto **[IA]**:
- **Baja de cuenta:** las tablas actuales borran en cascada desde `users`. Los códigos impresos tienen que quedar desactivados, y los pedidos y cargos se conservan por obligación contable.
- **Estado de un código libre:** la RPC pública sólo informa que está sin activar; no expone lote ni negocio.
- **Clave de activación:** `claim_tag` limita los intentos fallidos.
- **Límite por tutor:** la RPC de emisión controla también la frecuencia por tutor, no sólo el cupo total.
- **Destacados:** la venta controla los 5 lugares con bloqueo, por el mismo riesgo que los cupones, y un negocio no ocupa dos lugares del mismo rubro y zona en el mismo período.
- **Acuerdos:** la base rechaza períodos superpuestos para el mismo proveedor y concepto; los cambios quedan en `admin_audit_log`.
- **Cargos:** un canje genera como máximo un cargo. Las correcciones son otro cargo, no una edición.
- **Vencimiento:** se comprueba con `expires_at` al confirmar, sin depender del proceso que actualiza el estado.
- **Webhook de chapitas:** verifica la firma y el monto contra Mercado Pago, y procesa cada pago una sola vez.
- **Ruta pública nueva:** `/q/:codigo` se suma a las tres que fija `security.md` §2.3, y se marca para que los buscadores no la indexen.

---

## Bounded contexts

- **QR y chapitas:** dentro de BC-02 (Perfiles/Mascotas), con dependencia de BC-04 (Comunidad) por el estado de mascota perdida. **[IA]** Alternativa: un contexto propio "Identificación" si crece la parte de pedidos.
- **Beneficios:** un contexto nuevo, **BC-06 Beneficios**, que depende de BC-02 (proveedores) y de BC-05 (reservas y pagos) para el beneficio en turno.

---

## Integraciones (dev3)

| Necesidad | Cómo |
|---|---|
| Cobro de chapitas | Checkout Pro con la cuenta propia de Bafri (sin reparto) + webhook de confirmación |
| Beneficio en turno | `mp-create-payment` (Sprint 5) calcula el monto con el descuento y la comisión según el acuerdo vigente |
| Abono (más adelante) | Suscripciones de Mercado Pago o cobro manual en la primera versión |
| Generación del QR | En el cliente (librería de QR) o en una Edge Function que devuelva el PNG |
| Pedidos al proveedor de chapitas | Manual en la primera versión (exportación desde el panel Admin) |
| Avisos | Mail al confirmar un pedido de chapita. Aviso al tutor cuando se escanea el QR: en una versión posterior |
| Captcha | Turnstile, verificado en una Edge Function, para reportes y fotos anónimos. Es requisito de la salida al mercado |

---

## Documentos a actualizar

| Documento | Cambio |
|---|---|
| `docs/SDD_MASTER.md` | §4 dice que todo lo de la Fase 1 es gratuito: exceptuar la chapita. §2.1 Flujo de valor (varias fuentes de ingreso), §2.2 actores (negocio sin turnos), §3 roadmap, HU nuevas y modificadas |
| `docs/business-rules.md` | RN-027 a RN-041; ajustes de RN-001 y RN-003 |
| `docs/architecture/database.md` | Tablas nuevas y columnas nuevas |
| `docs/legal/` | Página pública del QR, que no vence como el pasaporte; datos de envío compartidos con el fabricante; eliminación de cuenta |
| `docs/architecture/security.md` | Ruta pública `/q/:codigo`, RPC pública del QR, RLS de beneficios y canjes |
| `docs/domain-map.md` | BC-06 Beneficios; QR en BC-02 |
| `docs/traceability.md` | HU → RN → tablas → UI de todo lo nuevo |
| `docs/system-architecture.md` | Flujos de QR público, canje y compra de chapita |
| `docs/technical-backlog.md` | Orden de desarrollo |
| `docs/GAP_ANALYSIS.md` | GAP-002 cambia: la comisión pasa a ser configurable (porcentaje y base) y falta el valor por defecto; registrar los nuevos pendientes de definición |
| `docs/SDD_LOCK.md` | Sumar RFC-006 al corpus |
| Planes de Sprint 6 y 7 | Escribir sobre esta RFC (la PR #60 se cerró). Los sprints 4 y 5 pasan después del QR |
| ADR-004 (Mercado Pago) | Nota: además del marketplace, Bafri cobra ventas propias (chapitas) y eventualmente abonos |

---

## Orden de implementación

Primero el producto para tutores, para salir a captar usuarios. Lo que depende de conseguir proveedores va después o en paralelo. Coincide con las fases del SDD (§3): Fase 1, usuarios; Fase 2, marketplace.

### Etapa A: MVP para tutores

| Paso | Alcance | Depende de |
|---|---|---|
| A1 | Cerrar lo pendiente de salud y comunidad (HU-007 a HU-015) | PR #65; avisos configurados en el entorno |
| A2 | QR gratuito y página pública (HU-022, HU-023) | Dominio definitivo |
| A3 | Admin mínimo: acceso y moderación (HU-018, HU-021) | — |
| A4 | Chapita pre-impresa: lotes y activación (HU-024, parte de HU-026) | A2; proveedor de chapitas |
| A5 | Venta de chapitas con pago: pre-impresa y personalizada (HU-025, resto de HU-026) | A4; figura fiscal y cuenta de Mercado Pago de Bafri |

**Salida al mercado con A1, A2 y A3, con el QR gratis.** La chapita es parte del MVP, pero A4 y A5 dependen de terceros (fabricante, figura fiscal, Mercado Pago). Se suman apenas estén, sin frenar la salida.

**[IA] Requisitos para abrir al público:**
- dominio, entorno de producción y mail con dominio propio;
- política de privacidad y borrado de datos publicados (hoy son borradores, y no contemplan el QR);
- una forma real de eliminar la cuenta, aunque al principio la ejecute el Admin;
- captcha en reportes y fotos anónimos, y limpieza de fotos sin reporte.

### Etapa B: proveedores

| Paso | Alcance | Depende de |
|---|---|---|
| B1 | Registro, perfil y aprobación (HU-005, HU-006, HU-020) | A3 |
| B2 | Beneficios con cupón presencial y acuerdos comerciales (HU-027 a HU-029, HU-031) | B1 |
| B3 | Reservas y pagos, con beneficio en turno (HU-016, HU-017, RN-031) | B1; Sprint 5; figura fiscal y Mercado Pago Marketplace |
| B4 | Abonos destacados y liquidación (HU-030) | B2; volumen de negocios |

**[IA] En paralelo con la etapa A:** entrevistas con negocios, figura fiscal y cuenta de Mercado Pago. Son trámites y conversaciones que no compiten con el desarrollo del MVP.

**[IA] Hasta que esté B1,** la app no ofrece el registro como proveedor ni secciones de servicios vacías.

---

## Pendiente de definir (PO y equipo)

| # | Tema | Pregunta |
|---|---|---|
| 1 | Comisión por turno | ¿Qué porcentaje por defecto? ¿Se acepta "sobre lo pagado" como base por defecto? |
| 2 | Abono destacado | ¿Cuánto sale por mes? |
| 3 | Mínimos | ¿Hasta dónde puede negociar el Admin sin consultar? |
| 4 | Chapita (estudio aparte, desde cero) | Proveedor, material, costo unitario, precio de venta, margen del negocio que la revende |
| 5 | Zonas | Lista de localidades iniciales; cuándo dividir Capital |
| 6 | Cupones | Duración por defecto, qué pasa si el negocio no confirma, si el cupo se libera al vencer |
| 7 | Quién financia el descuento | Sólo el negocio, o parte Bafri (saldo a favor) |
| 8 | Fiscal | Facturar venta de bienes (chapitas) y servicios a negocios (tarifas y abonos) requiere figura fiscal; consultar con el contador |
| 9 | Legal | Venta a distancia de chapitas: arrepentimiento, garantía, envíos |
| 10 | Resultado del MVP | Qué números indican que hay tutores suficientes para sumar negocios |
| 11 | Cambio de dueño | Qué pasa con el QR y la chapita si la mascota cambia de tutor |

---

## Riesgos

| Riesgo | Mitigación |
|---|---|
| El negocio no confirma canjes para no pagar la tarifa | Descuento atado a la confirmación; reclamo del tutor; seguimiento de emitidos contra confirmados |
| Negocio y tutor arreglan un descuento mayor por fuera | Comisión moderada en clientes recurrentes; herramientas que hagan conveniente quedarse (agenda, recordatorios, cobros) |
| Lectura masiva de páginas públicas recorriendo códigos | Códigos aleatorios de 16 bytes o más; datos mínimos |
| Exposición de datos del tutor en la página pública | Datos opcionales y configurables; contacto mediado como opción |
| Logística de chapitas (pérdidas, devoluciones) | Tercerizar; empezar por la pre-impresa, que se fabrica por lote |
| Alcance grande | Implementación por etapas; el MVP para tutores sale sin depender de proveedores |
| La venta de chapitas queda atada a trámites externos | Salir con el QR gratis y sumar la chapita después |
| Todo cobro depende de la figura fiscal | Tratarlo como prerrequisito del lanzamiento con cobro |

---

## ADR requerido

- **ADR-009 (propuesto):** códigos QR desacoplados de la mascota (`pet_tags`) y lectura pública mediante RPC.
- **Nota en ADR-004:** Mercado Pago también para ventas propias de Bafri (chapitas), además del marketplace.

*(El ADR-008 queda reservado para la plataforma de despliegue, RFC-005.)*
