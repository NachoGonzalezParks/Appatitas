-- 039_lost_reports_near.sql
-- Reportes de mascotas perdidas cerca de un punto, con lat/lng, para el mapa
-- comunitario público (HU-013).
--
-- locations.coordinates es GEOGRAPHY sin columnas lat/lng planas, así que el front no
-- puede dibujar pines ni filtrar por radio. Esta RPC resuelve ambas cosas.
--
-- SECURITY INVOKER a propósito: corre con los permisos de quien llama, por lo que sigue
-- mandando la RLS de lost_reports (030) y locations (015). No expone nada que anon no
-- pueda leer ya. Solo devuelve reportes activos de pérdida con ubicación.

CREATE OR REPLACE FUNCTION public.lost_reports_near(
  p_lat      double precision,
  p_lng      double precision,
  p_radius_m integer DEFAULT 5000,
  p_species  text DEFAULT NULL,
  p_since    date DEFAULT NULL
)
RETURNS TABLE (
  id            uuid,
  name          text,
  species       text,
  breed         text,
  color         text,
  sex           text,
  incident_date date,
  behavior      text,
  contact_phone text,
  reward_ars    numeric,
  photo_url     text,
  neighborhood  text,
  lat           double precision,
  lng           double precision,
  distance_m    double precision
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_center geography;
  v_radius integer;
BEGIN
  IF p_lat IS NULL OR p_lng IS NULL
     OR p_lat NOT BETWEEN -90 AND 90
     OR p_lng NOT BETWEEN -180 AND 180 THEN
    RAISE EXCEPTION 'Coordenadas inválidas';
  END IF;

  v_center := ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography;
  v_radius := LEAST(GREATEST(coalesce(p_radius_m, 5000), 100), 50000);

  RETURN QUERY
  SELECT t.id, t.name, t.species, t.breed, t.color, t.sex, t.incident_date,
         t.behavior, t.contact_phone, t.reward_ars, t.photo_url, t.neighborhood,
         t.lat, t.lng, t.distance_m
  FROM (
    SELECT lr.id            AS id,
           lr.name          AS name,
           lr.species       AS species,
           lr.breed         AS breed,
           lr.color         AS color,
           lr.sex           AS sex,
           lr.incident_date AS incident_date,
           lr.behavior      AS behavior,
           lr.contact_phone AS contact_phone,
           lr.reward_ars    AS reward_ars,
           lr.photo_url     AS photo_url,
           l.neighborhood   AS neighborhood,
           ST_Y(l.coordinates::geometry) AS lat,
           ST_X(l.coordinates::geometry) AS lng,
           ST_Distance(l.coordinates, v_center) AS distance_m
    FROM lost_reports lr
    JOIN locations l ON l.id = lr.location_id
    WHERE lr.status = 'lost'
      AND lr.type = 'lost'
      AND ST_DWithin(l.coordinates, v_center, v_radius)
      AND (p_species IS NULL OR lr.species = p_species)
      AND (p_since IS NULL OR lr.incident_date >= p_since)
  ) t
  ORDER BY t.distance_m
  LIMIT 200;
END;
$$;

REVOKE ALL ON FUNCTION public.lost_reports_near(
  double precision, double precision, integer, text, date
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lost_reports_near(
  double precision, double precision, integer, text, date
) TO anon, authenticated, service_role;
