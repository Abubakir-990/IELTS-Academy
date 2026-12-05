-- =====================================================================
-- IELTS Academy — 0005 storage buckets and object policies.
-- All uploads are validated server-side (MIME type + size) before reaching
-- storage; bucket limits below are a second line of defence.
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('listening-audio', 'listening-audio', false, 52428800,
    array['audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/x-wav', 'audio/ogg', 'audio/webm', 'audio/aac']),
  ('speaking-recordings', 'speaking-recordings', false, 15728640,
    array['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/wav']),
  ('question-media', 'question-media', true, 5242880,
    array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'])
on conflict (id) do nothing;

-- Listening audio: any signed-in user may stream; only admins write.
create policy "listening audio: read" on storage.objects
  for select to authenticated using (bucket_id = 'listening-audio');
create policy "listening audio: admin write" on storage.objects
  for insert to authenticated with check (bucket_id = 'listening-audio' and public.is_admin());
create policy "listening audio: admin delete" on storage.objects
  for delete to authenticated using (bucket_id = 'listening-audio' and public.is_admin());

-- Speaking recordings: stored under "<user_id>/<session_id>/<file>". Owners read their own.
create policy "speaking recordings: read own" on storage.objects
  for select to authenticated using (
    bucket_id = 'speaking-recordings'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

-- Question media: public read, admin write.
create policy "question media: admin write" on storage.objects
  for insert to authenticated with check (bucket_id = 'question-media' and public.is_admin());
create policy "question media: admin delete" on storage.objects
  for delete to authenticated using (bucket_id = 'question-media' and public.is_admin());
