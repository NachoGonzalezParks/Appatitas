-- 041_endurecimiento_seguridad.sql
-- Cierra huecos de seguridad encontrados al revisar las reglas de acceso (RLS).
-- Es idempotente: se puede volver a correr.
--
-- La RLS decide qué FILAS ve o toca cada usuario, pero no qué COLUMNAS. Con la policy
-- "el dueño edita su fila", el dueño podía cambiar también columnas que solo debe
-- tocar el Admin o el servidor. Además, varias policies de INSERT/UPDATE eran más
-- abiertas de lo que el flujo necesita.
--
-- Los disparadores solo restringen a los roles de la API (anon y authenticated). El
-- SQL Editor, las Edge Functions (service_role) y las funciones de Auth no se ven
-- afectados.

-- ─────────────────────────────────────────────
-- 1) providers: el proveedor no puede aprobarse ni inflar su reputación
-- ─────────────────────────────────────────────
-- Antes: un proveedor podía hacer UPDATE de status, onboarding_status, verified o
-- rating_avg sobre su propia fila (o insertarse ya como activo), salteando la
-- aprobación del Admin (HU-020).
CREATE OR REPLACE FUNCTION public.proteger_campos_provider()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user NOT IN ('anon', 'authenticated') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.status := 'pending_approval';
    NEW.onboarding_status := 'pending';
    NEW.verified := false;
    NEW.rating_avg := 0;
    NEW.mp_user_id := NULL;
    RETURN NEW;
  END IF;

  IF has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;

  IF NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.status IS DISTINCT FROM OLD.status
     OR NEW.onboarding_status IS DISTINCT FROM OLD.onboarding_status
     OR NEW.verified IS DISTINCT FROM OLD.verified
     OR NEW.rating_avg IS DISTINCT FROM OLD.rating_avg
     OR NEW.mp_user_id IS DISTINCT FROM OLD.mp_user_id THEN
    RAISE EXCEPTION 'No tenés permiso para modificar esos campos del proveedor';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS providers_proteger_campos ON public.providers;
CREATE TRIGGER providers_proteger_campos
  BEFORE INSERT OR UPDATE ON public.providers
  FOR EACH ROW EXECUTE FUNCTION public.proteger_campos_provider();

-- ─────────────────────────────────────────────
-- 2) users: nadie cambia su id, email ni email_verified desde la API
-- ─────────────────────────────────────────────
-- email_verified lo sincroniza el trigger de Auth (020). Antes, un usuario podía
-- marcarse como verificado o cambiar su email en esta tabla sin pasar por Auth.
CREATE OR REPLACE FUNCTION public.proteger_campos_users()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user NOT IN ('anon', 'authenticated') THEN
    RETURN NEW;
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.email IS DISTINCT FROM OLD.email
     OR NEW.email_verified IS DISTINCT FROM OLD.email_verified THEN
    RAISE EXCEPTION 'No tenés permiso para modificar esos campos del usuario';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS users_proteger_campos ON public.users;
CREATE TRIGGER users_proteger_campos
  BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.proteger_campos_users();

-- ─────────────────────────────────────────────
-- 3) lost_reports: no se puede reportar "en nombre de" otro usuario
-- ─────────────────────────────────────────────
-- Antes el INSERT era WITH CHECK (true): se podía enviar user_id de otra persona (y su
-- pet_id), o status distinto de 'lost'. Ahora un anónimo solo crea reportes sin dueño,
-- y un usuario logueado solo a su nombre y con sus propias mascotas.
-- Se borran las dos versiones (015 y 030): al ser policies permisivas, con que
-- quedara una abierta no serviría de nada.
DROP POLICY IF EXISTS "lost_reports_insert" ON public.lost_reports;
DROP POLICY IF EXISTS "lost_reports_insert_any" ON public.lost_reports;
DROP POLICY IF EXISTS "lost_reports_insert_checked" ON public.lost_reports;
CREATE POLICY "lost_reports_insert_checked" ON public.lost_reports
  FOR INSERT WITH CHECK (
    user_id IS NOT DISTINCT FROM auth.uid()
    AND status = 'lost'
    AND (
      pet_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.pets
        WHERE pets.id = lost_reports.pet_id AND pets.user_id = auth.uid()
      )
    )
  );

-- ─────────────────────────────────────────────
-- 4) passport_shares: los enlaces solo se crean con la función
-- ─────────────────────────────────────────────
-- Antes el tutor podía insertar un enlace con el hash y el vencimiento que quisiera,
-- salteando el hash aleatorio y el tope de 7 días. create_passport_share (027) corre
-- como definer y no necesita esta policy.
DROP POLICY IF EXISTS "passport_shares_insert" ON public.passport_shares;
DROP POLICY IF EXISTS "passport_shares_insert_own" ON public.passport_shares;

-- ─────────────────────────────────────────────
-- 5) bookings y booking_status_events: sin escritura directa del cliente
-- ─────────────────────────────────────────────
-- Antes el tutor podía crear una reserva ya 'confirmed' y con el monto que quisiera, o
-- cambiarlas después, sin pagar. Y cualquiera podía insertar eventos en el historial
-- inmutable de reservas ajenas. Hasta que el Sprint 5 defina el ciclo de vida
-- (GAP-007), solo se pueden leer. El Sprint 5 las va a crear con funciones
-- (create_booking, etc.) que fijan estado y monto del lado del servidor.
DROP POLICY IF EXISTS "bookings_insert" ON public.bookings;
DROP POLICY IF EXISTS "bookings_update" ON public.bookings;
DROP POLICY IF EXISTS "booking_status_events_insert" ON public.booking_status_events;

-- ─────────────────────────────────────────────
-- 6) Funciones que requieren sesión: fuera del alcance de anon
-- ─────────────────────────────────────────────
REVOKE EXECUTE ON FUNCTION public.soft_delete_pet(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.soft_delete_pet(uuid) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.snooze_health_record(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.snooze_health_record(uuid) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.create_passport_share(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_passport_share(uuid, integer) TO authenticated, service_role;
