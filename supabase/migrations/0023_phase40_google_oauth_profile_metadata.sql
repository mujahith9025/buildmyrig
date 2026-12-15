-- =============================================================================
-- BuildMyRig: Support OAuth metadata fallback (`name` when `full_name` is
-- omitted by external OAuth providers such as Google) inside handle_new_user().
-- =============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (
    id,
    role,
    account_status,
    full_name,
    email,
    phone,
    default_city,
    default_state,
    default_pincode,
    accepted_terms_at,
    email_verified_at
  )
  VALUES (
    NEW.id,
    'CUSTOMER',
    'ACTIVE',
    COALESCE(
      NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''),
      NULLIF(TRIM(NEW.raw_user_meta_data ->> 'name'), ''),
      ''
    ),
    COALESCE(NEW.email, ''),
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'phone'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'default_city'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'default_state'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'default_pincode'), ''),
    CASE
      WHEN (NEW.raw_user_meta_data ->> 'accepted_terms_at') IS NOT NULL
      THEN (NEW.raw_user_meta_data ->> 'accepted_terms_at')::timestamptz
      ELSE NOW()
    END,
    NEW.email_confirmed_at
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
