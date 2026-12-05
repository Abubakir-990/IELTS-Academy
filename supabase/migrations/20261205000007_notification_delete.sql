-- Students may delete their own notifications. The "notifications: delete own"
-- policy already limits rows to auth.uid(); the table privilege was missing.
grant delete on public.notifications to authenticated;
