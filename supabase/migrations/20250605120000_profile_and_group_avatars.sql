-- Profile bios + avatar storage paths; public WebP avatar buckets

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS bio text;

ALTER TABLE public.chat_conversations
  ADD COLUMN IF NOT EXISTS avatar_url text;

COMMENT ON COLUMN public.profiles.avatar_url IS 'Storage path e.g. {user_id}/avatar.webp in profile-avatars bucket';
COMMENT ON COLUMN public.chat_conversations.avatar_url IS 'Storage path e.g. {conversation_id}/avatar.webp in group-avatars bucket';

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('profile-avatars', 'profile-avatars', true, 32768, ARRAY['image/webp']::text[]),
  ('group-avatars', 'group-avatars', true, 32768, ARRAY['image/webp']::text[])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Authenticated users can read any profile row (display name, avatar, bio for chat)
DROP POLICY IF EXISTS profiles_select_chat ON public.profiles;
CREATE POLICY profiles_select_chat ON public.profiles
  FOR SELECT TO authenticated
  USING (true);

-- Profile avatars: public read; owner folder write
DROP POLICY IF EXISTS profile_avatars_select ON storage.objects;
CREATE POLICY profile_avatars_select ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'profile-avatars');

DROP POLICY IF EXISTS profile_avatars_insert ON storage.objects;
CREATE POLICY profile_avatars_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'profile-avatars'
    AND (storage.foldername(name))[1] = (auth.uid())::text
  );

DROP POLICY IF EXISTS profile_avatars_update ON storage.objects;
CREATE POLICY profile_avatars_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'profile-avatars'
    AND (storage.foldername(name))[1] = (auth.uid())::text
  );

DROP POLICY IF EXISTS profile_avatars_delete ON storage.objects;
CREATE POLICY profile_avatars_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'profile-avatars'
    AND (storage.foldername(name))[1] = (auth.uid())::text
  );

-- Group avatars: public read; writes via service role (chat-api) only
DROP POLICY IF EXISTS group_avatars_select ON storage.objects;
CREATE POLICY group_avatars_select ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'group-avatars');
