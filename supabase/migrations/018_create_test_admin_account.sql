-- ============================================================================
-- E-INSTITUTE: CREATE DEDICATED ADMIN TEST ACCOUNT & AUTO-SYNC TRIGGER
-- Migration: 018_create_test_admin_account.sql
-- Date: 2026-11-29
-- ============================================================================

DO $$
DECLARE
  v_user_id uuid;
  v_encrypted_pw text;
  v_email text := 'admin.test@amrit.edu.in';
  -- Temporary Password: Amrit@Admin#2026!Secure
  v_plain_pw text := 'Amrit@Admin#2026!Secure';
BEGIN
  -- 1. Generate standard bcrypt password hash via pgcrypto
  v_encrypted_pw := extensions.crypt(v_plain_pw, extensions.gen_salt('bf'));

  -- 2. Check if the user already exists in auth.users
  SELECT id INTO v_user_id
  FROM auth.users
  WHERE lower(email) = lower(v_email);

  IF v_user_id IS NULL THEN
    v_user_id := gen_random_uuid();
    
    INSERT INTO auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at
    ) VALUES (
      '00000000-0000-0000-0000-000000000000',
      v_user_id,
      'authenticated',
      'authenticated',
      v_email,
      v_encrypted_pw,
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"role":"ADMIN"}'::jsonb,
      now(),
      now()
    );

    -- 3. Insert matching auth identity (id is uuid)
    INSERT INTO auth.identities (
      id,
      user_id,
      identity_data,
      provider,
      provider_id,
      last_sign_in_at,
      created_at,
      updated_at
    ) VALUES (
      v_user_id,
      v_user_id,
      format('{"sub":"%s","email":"%s"}', v_user_id, v_email)::jsonb,
      'email',
      v_user_id::text,
      now(),
      now(),
      now()
    )
    ON CONFLICT (provider, provider_id) DO NOTHING;
  ELSE
    -- If user already exists in auth.users, update password and ensure email is confirmed
    UPDATE auth.users
    SET encrypted_password = v_encrypted_pw,
        email_confirmed_at = coalesce(email_confirmed_at, now()),
        updated_at = now()
    WHERE id = v_user_id;

    -- Ensure identity exists
    INSERT INTO auth.identities (
      id,
      user_id,
      identity_data,
      provider,
      provider_id,
      last_sign_in_at,
      created_at,
      updated_at
    ) VALUES (
      v_user_id,
      v_user_id,
      format('{"sub":"%s","email":"%s"}', v_user_id, v_email)::jsonb,
      'email',
      v_user_id::text,
      now(),
      now(),
      now()
    )
    ON CONFLICT (provider, provider_id) DO NOTHING;
  END IF;

  -- 4. Create or cleanly map corresponding record in public.profiles
  INSERT INTO public.profiles (id, email, role)
  VALUES (v_user_id, v_email, 'ADMIN')
  ON CONFLICT (id) DO UPDATE SET
    role = 'ADMIN',
    email = v_email;

END $$;

-- 5. Auto-sync trigger so future auth accounts automatically get a profile
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email, role)
  VALUES (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'role', 'STUDENT')
  )
  ON CONFLICT (id) DO UPDATE SET
    email = excluded.email,
    role = coalesce(public.profiles.role, excluded.role);
  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 6. Refresh PostgREST schema cache
NOTIFY pgrst, 'reload schema';
