# Phase 11 – Environment Configuration

## 1. Environment Files & Secret Hygiene

- `.env.example` provides the template for local setup without any populated secrets.
- `.gitignore` excludes `.env`, `.env.local`, `.env.*.local`, `.env.development.local`, `.env.production.local`, and test artifacts.
- **Browser Isolation:** Only variables prefixed with `NEXT_PUBLIC_` are readable on the client. `getServerSupabaseServiceRoleKey()` throws immediately if called in a browser context (`typeof window !== "undefined"`).

---

## 2. Environment Variables Defined in `.env.example` & `src/lib/env.ts`

| Variable | Scope | Validation | Status in Phase 11 |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Public / Server | `z.string().url()` (defaults to `http://localhost:3000`) | Defaulted safely |
| `NEXT_PUBLIC_SUPABASE_URL` | Public / Server | `z.string().url().optional()` | Awaiting user value |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public / Server | `z.string().min(1).optional()` | Awaiting user value |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only (`process.env`) | Loaded exclusively via `getServerSupabaseServiceRoleKey()` | Awaiting user value |
| `DATABASE_URL` | CLI Migrations Only | Not imported by Next.js runtime | Optional |
| `NEXT_PUBLIC_SENTRY_DSN` | Public / Server | `z.string().url().optional()` | Optional |
| `SENTRY_AUTH_TOKEN` | Build / CI Only | Optional | Optional |

---

## 3. Local Setup Commands

```powershell
Set-Location "d:\My Project\BuildMyRig"
Copy-Item .env.example .env.local
# Populate NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in .env.local
```
