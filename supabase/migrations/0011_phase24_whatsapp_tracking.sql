-- =============================================================================
-- BuildMyRig Phase 24: WhatsApp Click-to-Chat Tracking Extensions
-- Extends existing public.enquiries without duplicating tables
-- =============================================================================

ALTER TABLE public.enquiries
  ADD COLUMN IF NOT EXISTS customer_confirmed_sent_at TIMESTAMPTZ;

COMMENT ON COLUMN public.enquiries.customer_confirmed_sent_at IS
  'Timestamp when customer manually reported sending the WhatsApp message (self-reported event, never treated as verified delivery).';
