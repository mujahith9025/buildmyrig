-- =============================================================================
-- BuildMyRig Phase 27: Customer Enquiry Tracking, Deduplicated Notifications &
-- Safe Realtime Support
-- =============================================================================

ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS dedupe_key VARCHAR(160),
  ADD COLUMN IF NOT EXISTS destination_url VARCHAR(255),
  ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}'::jsonb;

-- Prevent duplicate notifications for the same user + event key
CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_user_dedupe_key
  ON public.notifications (user_id, dedupe_key)
  WHERE user_id IS NOT NULL AND dedupe_key IS NOT NULL;

-- Fast lookup for customer unread badge & Notification Center feed
CREATE INDEX IF NOT EXISTS idx_notifications_customer_unread
  ON public.notifications (user_id, created_at DESC)
  WHERE user_id IS NOT NULL AND read_at IS NULL;

-- Enroll notifications and enquiries in supabase_realtime if the publication exists;
-- existing PostgreSQL RLS policies ensure authorized row-level delivery only.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'notifications'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'enquiries'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.enquiries;
    END IF;
  END IF;
END
$$;
