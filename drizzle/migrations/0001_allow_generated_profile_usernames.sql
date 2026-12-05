CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  next_username text;
BEGIN
  next_username := lower(trim(coalesce(new.raw_user_meta_data->>'username', '')));
  IF next_username = '' THEN
    next_username := 'user_' || replace(left(new.id::text, 8), '-', '');
  ELSIF next_username !~ '^[a-z0-9_]{3,20}$' THEN
    RAISE EXCEPTION 'Username must be 3-20 characters using letters, numbers or underscores';
  END IF;
  INSERT INTO public.profiles (id, username)
  VALUES (new.id, next_username);
  RETURN new;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM public, anon, authenticated;