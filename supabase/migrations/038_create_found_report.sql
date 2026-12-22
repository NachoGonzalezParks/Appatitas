-- 038_create_found_report.sql
-- Alta de reporte de mascota encontrada con ubicación, también para ciudadanos sin
-- cuenta (HU-014).
--
-- lost_reports acepta INSERT anónimo (030) pero locations exige sesión (015), así que
-- quien encuentra una mascota sin cuenta no podía guardar la ubicación. Esta RPC crea
-- ubicación y reporte en una sola transacción y mantiene locations cerrada a anon.
--
-- user_id queda en NULL si quien llama es anónimo. El INSERT en lost_reports dispara el
-- webhook de found-pet-match igual que antes.

CREATE OR REPLACE FUNCTION public.create_found_report(
  p_name          text,
  p_species       text,
  p_incident_date date,
  p_contact_phone text,
  p_lat           double precision DEFAULT NULL,
  p_lng           double precision DEFAULT NULL,
  p_address       text DEFAULT NULL,
  p_neighborhood  text DEFAULT NULL,
  p_breed         text DEFAULT NULL,
  p_color         text DEFAULT NULL,
  p_sex           text DEFAULT NULL,
  p_behavior      text DEFAULT NULL,
  p_photo_url     text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name     text := btrim(p_name);
  v_phone    text := btrim(p_contact_phone);
  v_location uuid;
  v_report   uuid;
BEGIN
  IF v_name IS NULL OR v_name = '' OR length(v_name) > 100 THEN
    RAISE EXCEPTION 'Nombre inválido';
  END IF;
  IF p_species IS NULL OR p_species NOT IN ('perro', 'gato', 'otro') THEN
    RAISE EXCEPTION 'Especie inválida';
  END IF;
  IF v_phone IS NULL OR v_phone = '' OR length(v_phone) > 30 THEN
    RAISE EXCEPTION 'Teléfono de contacto inválido';
  END IF;
  IF p_incident_date IS NULL OR p_incident_date > current_date THEN
    RAISE EXCEPTION 'Fecha inválida';
  END IF;
  IF length(coalesce(p_breed, ''))        > 100
     OR length(coalesce(p_color, ''))     > 100
     OR length(coalesce(p_sex, ''))       > 30
     OR length(coalesce(p_address, ''))   > 200
     OR length(coalesce(p_neighborhood, '')) > 100
     OR length(coalesce(p_behavior, ''))  > 1000 THEN
    RAISE EXCEPTION 'Algún campo supera el largo permitido';
  END IF;
  IF p_photo_url IS NOT NULL
     AND (p_photo_url !~ '^https://' OR length(p_photo_url) > 500) THEN
    RAISE EXCEPTION 'URL de foto inválida';
  END IF;

  IF (p_lat IS NULL) <> (p_lng IS NULL) THEN
    RAISE EXCEPTION 'Latitud y longitud deben informarse juntas';
  END IF;

  IF p_lat IS NOT NULL THEN
    IF p_lat NOT BETWEEN -90 AND 90 OR p_lng NOT BETWEEN -180 AND 180 THEN
      RAISE EXCEPTION 'Coordenadas fuera de rango';
    END IF;

    INSERT INTO locations (coordinates, address, neighborhood, city)
    VALUES (
      ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography,
      NULLIF(btrim(p_address), ''),
      NULLIF(btrim(p_neighborhood), ''),
      'Córdoba'
    )
    RETURNING id INTO v_location;
  END IF;

  INSERT INTO lost_reports (
    user_id, type, status, name, species, breed, color, sex,
    incident_date, location_id, behavior, contact_phone, photo_url
  )
  VALUES (
    auth.uid(), 'found', 'lost', v_name, p_species,
    NULLIF(btrim(p_breed), ''), NULLIF(btrim(p_color), ''), NULLIF(btrim(p_sex), ''),
    p_incident_date, v_location, NULLIF(btrim(p_behavior), ''), v_phone, p_photo_url
  )
  RETURNING id INTO v_report;

  RETURN v_report;
END;
$$;

REVOKE ALL ON FUNCTION public.create_found_report(
  text, text, date, text, double precision, double precision,
  text, text, text, text, text, text, text
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_found_report(
  text, text, date, text, double precision, double precision,
  text, text, text, text, text, text, text
) TO anon, authenticated, service_role;
