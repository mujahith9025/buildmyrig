-- BuildMyRig Phase 40: Private storage bucket for Build Now branded PDF reports
-- Sent via short-lived HMAC-signed server download links inside Shop WhatsApp handoff.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'build-reports',
  'build-reports',
  false,
  10485760,
  ARRAY['application/pdf']::text[]
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;
