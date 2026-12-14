# 05 — QA Authentication Account Provisioning Report

**Programme:** Build My Rig — NukePC Fidelity Reconstruction Programme  
**Phase:** 10 (Stage 05)  
**Date:** 2026-12-14

## Objective

Provision dedicated non-production QA users (`CUSTOMER`, `SHOP_OWNER`, `SUPER_ADMIN`) plus secondary isolated tenant data (`Shop B`) exclusively inside `buildmyrig-staging` (`izdveqmcwmjuvwgytpoj`), and store credentials securely inside GitHub Actions Secrets without exposing passwords in code, docs, or logs.

## Scope

- `buildmyrig-staging` (`izdveqmcwmjuvwgytpoj`) `auth.users`, `public.profiles`, `public.shops`, `public.shop_members`
- GitHub Repository Secrets (`QA_CUSTOMER_*`, `QA_SHOP_*`, `QA_ADMIN_*`)

## Work Performed

1. Provisioned and password-rotated all 3 dedicated staging QA identities inside `izdveqmcwmjuvwgytpoj`:
   - **QA Customer:** `qa.customer.staging@buildmyrig.in` (`dd46ae8d-7500-4f97-a377-885db6d584dc`, `role='CUSTOMER'`, `account_status='ACTIVE'`)
   - **QA Shop Owner:** `qa.shop.staging@buildmyrig.in` (`99b64962-d3d4-480d-a44e-7889df881b65`, `role='SHOP_OWNER'`, `account_status='ACTIVE'`), owning approved `QA Staging Rig Hub` (`11111111-1111-4111-8111-111111111101`, slug `qa-staging-rig-hub`, active `OWNER` membership row)
   - **QA Super Admin (Staging Only):** `qa.admin.staging@buildmyrig.in` (`33333333-3333-4333-8333-333333333301`, `role='SUPER_ADMIN'`, `account_status='ACTIVE'`)
2. Provisioned secondary tenant shop (`QA Isolated Shop B`, ID `11111111-1111-4111-8111-111111111102`, slug `qa-isolated-shop-b`, owner `33333333-3333-4333-8333-333333333302`) for cross-tenant isolation testing.
3. Stored rotated credentials strictly via `gh secret set` into GitHub Secrets (`QA_CUSTOMER_EMAIL`, `QA_CUSTOMER_PASSWORD`, `QA_SHOP_EMAIL`, `QA_SHOP_PASSWORD`, `QA_ADMIN_EMAIL`, `QA_ADMIN_PASSWORD`) and cleaned temporary credential scratch files.

## Verification Method

- Confirmed user authentication in live GitHub Actions CI run `49288500651` against `https://izdveqmcwmjuvwgytpoj.supabase.co` across all 3 roles (`/login`, `/shop/login`, `/admin/login`).

## Actual Results

| QA Identity / Tenant | Provisioned Target | CI Secret Isolation | Live Sign-In Observed |
|---|---|---|---|
| `qa.customer.staging@buildmyrig.in` (`CUSTOMER`) | `izdveqmcwmjuvwgytpoj` only | GitHub Secret (`github.ref != 'refs/heads/main'`) | **PASS** (redirected to `/my-builds`) |
| `qa.shop.staging@buildmyrig.in` (`SHOP_OWNER`) | `izdveqmcwmjuvwgytpoj` only | GitHub Secret (`github.ref != 'refs/heads/main'`) | **PASS** (signed into `/shop/dashboard`) |
| `qa.admin.staging@buildmyrig.in` (`SUPER_ADMIN`) | `izdveqmcwmjuvwgytpoj` only | GitHub Secret (`github.ref != 'refs/heads/main'`) | **PASS** (signed into `/admin/dashboard` & `/admin/settings`) |
| `QA Isolated Shop B` | `izdveqmcwmjuvwgytpoj` only | Publicly queryable approved tenant fixture | **PASS** (visible on Preview `/api/v1/shops`) |

## Changes Made

- Provisioned isolated QA accounts and secondary tenant shop inside staging Supabase only; stored credentials strictly in GitHub Actions Secrets.

## Issues Discovered

- None in credential provisioning or CI secret isolation.

## Remaining Blockers

- None for QA user accounts (`QA_*`); remember to delete/rotate QA accounts or keep strictly out of production (`lcaavwhxeggboivzkhni` untouched).

## Completion Status

**PASS** — All 3 staging QA roles and isolated `Shop B` tenant provisioned and verified cleanly against live `buildmyrig-staging` Auth.
