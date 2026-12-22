-- 037_get_passport_by_hash.sql
-- Lectura pública del pasaporte de salud compartido (HU-011, RN-009).
--
-- Antes el front anónimo hacía 3 consultas (passport_shares, pets, health_records) y
-- las dos últimas quedaban bloqueadas por RLS. Esta RPC valida el enlace y devuelve
-- todo en una sola llamada, sin abrir pets ni health_records al rol anon.
--
-- Devuelve NULL si el hash no existe, venció o la mascota está dada de baja.
-- No expone user_id ni ningún dato del tutor.

CREATE OR REPLACE FUNCTION public.get_passport_by_hash(p_hash text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_share passport_shares%ROWTYPE;
  v_pet   pets%ROWTYPE;
BEGIN
  IF p_hash IS NULL OR length(p_hash) NOT BETWEEN 20 AND 128 THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_share
  FROM passport_shares
  WHERE hash = p_hash AND expires_at > now();
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_pet
  FROM pets
  WHERE id = v_share.pet_id AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  RETURN jsonb_build_object(
    'share', jsonb_build_object(
      'hash',       v_share.hash,
      'expires_at', v_share.expires_at
    ),
    'pet', jsonb_build_object(
      'id',           v_pet.id,
      'name',         v_pet.name,
      'species',      v_pet.species,
      'breed',        v_pet.breed,
      'birth_date',   v_pet.birth_date,
      'sex',          v_pet.sex,
      'weight_kg',    v_pet.weight_kg,
      'color_marks',  v_pet.color_marks,
      'microchip_id', v_pet.microchip_id,
      'photo_url',    v_pet.photo_url
    ),
    'health_records', COALESCE(
      (SELECT jsonb_agg(to_jsonb(hr) - 'pet_id' ORDER BY hr.applied_date DESC)
       FROM health_records hr
       WHERE hr.pet_id = v_pet.id),
      '[]'::jsonb
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_passport_by_hash(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_passport_by_hash(text) TO anon, authenticated, service_role;

-- La policy pública de 024 dejaba a cualquiera listar los hashes de todos los enlaces
-- activos. Con la RPC el hash es el secreto, así que se elimina. El tutor sigue
-- gestionando sus enlaces con las policies *_own.
DROP POLICY IF EXISTS "passport_shares_read_public" ON public.passport_shares;
