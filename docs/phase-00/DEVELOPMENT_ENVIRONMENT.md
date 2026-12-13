# Phase 00 – Development Environment Audit

**Audit Date:** 2026-12-11  
**Host OS:** Windows x64 (`win32` / `x64`)  
**Project:** BuildMyRig

---

## 1. Core Runtimes & Package Managers

| Tool | Status | Verified Version | Executable Path | Notes |
| :--- | :---: | :--- | :--- | :--- |
| **Node.js** | Installed | `v26.14.0` | `C:\Program Files\nodejs\node.exe` | Active LTS/Current; note Node 26 native behavior should be verified against Next.js/Prisma engine compatibility in Phase 01 |
| **npm** | Installed | `11.21.3` | `C:\Program Files\nodejs\npm.ps1` | Primary working JS package manager |
| **npx** | Installed | `11.21.3` | `C:\Program Files\nodejs\npx.ps1` | Available |
| **pnpm** | **Missing** | — | — | Not installed globally (recommended if adopting monorepo workspaces) |
| **yarn** | **Missing** | — | — | Not installed |
| **bun** | **Missing** | — | — | Not installed |
| **Python** | Installed | `3.11.9` | `C:\Users\Mujahith\AppData\Local\Programs\Python\Python311\python.exe` | Runs `ui-ux-pro-max` (`search.py`) and local static analysis scripts |
| **pip** | Installed | `24.0` | `python -m pip` (`Scripts\pip.exe` present; run via `python -m pip`) | Available |
| **uv** | **Missing** | — | — | Not installed |
| **Java (JDK)** | Installed | OpenJDK `21.0.12.1` LTS | `C:\Program Files\Microsoft\jdk-21.0.12.101-hotspot\bin\java.exe` | Configured as `JAVA_HOME` for `rea` MCP |

---

## 2. Version Control, TypeScript & Build Tooling

| Tool | Status | Verified Version | Details |
| :--- | :---: | :--- | :--- |
| **Git** | Installed | `2.55.0.windows.2` | `C:\Program Files\Git\cmd\git.exe`; Git Bash also available (`C:\Program Files\Git\bin\bash.exe`) |
| **GitHub CLI (`gh`)** | Installed & Auth | `2.103.0` | Authenticated as `mujahith9025` (`https`, scopes: `gist`, `read:org`, `repo`, `workflow`) |
| **TypeScript (`tsc`)** | **Missing Globally** | — | Not installed globally; project-local `typescript` (`~5.x`) is installed per repo (`node_modules/.bin/tsc`) in sibling projects |
| **Build Tools (Vite / Next.js / Tailwind)** | Project-Local Only | — | Not installed for BuildMyRig yet (no `package.json` at root). Proven working patterns exist in sibling repos (`Next.js 16.4.6` / `16.5.0`, `React 19.3.0`, `Tailwind 4.3.3`, `Three.js 0.187.0`, `Vitest 5.x`) |
| **WSL (Windows Subsystem for Linux)** | **Missing** | — | Not installed (`wsl --list` reports WSL not installed) |
| **Docker** | **Missing** | — | Neither `docker` nor Docker Compose CLI is installed on `PATH` |

---

## 3. Global npm Packages & Specialized CLIs

Inspected via `npm list -g --depth=0`:

| Package / CLI | Verified Version | Executable / Location | Status / Purpose |
| :--- | :--- | :--- | :--- |
| **`@21st-dev/cli`** (`21st`) | `1.18.1` | `C:\Users\Mujahith\AppData\Roaming\npm\21st.ps1` | Installed; logged out (`21st logo` works without login) |
| **`@astryxdesign/cli`** (`astryx`) | `0.7.21` | `C:\Users\Mujahith\AppData\Roaming\npm\astryx.ps1` | Installed (`0.7.23` update available) |
| **`@playwright/cli`** (`playwright-cli`) | `0.1.25` | `C:\Users\Mujahith\AppData\Roaming\npm\playwright-cli.ps1` | Installed & verified working |
| **`@playwright/mcp`** (`playwright-mcp`) | `0.0.86` | `C:\Users\Mujahith\AppData\Roaming\npm\playwright-mcp.ps1` | Installed globally, **not** enabled in `mcp_config.json` |
| **`chrome-devtools-mcp`** | `1.14.0` | `C:\Users\Mujahith\AppData\Roaming\npm\chrome-devtools-mcp.ps1` | Installed globally, **not** enabled in `mcp_config.json` |
| **`puppeteer-core`** | `26.1.0` | Global `node_modules` | Installed globally |
| **`ui-ux-pro-max-cli`** | `2.15.0` | Global `node_modules` | Installed globally |
| **`coderabbit` / `cr`** | `0.9.9` | `C:\Users\Mujahith\AppData\Local\Programs\coderabbit\coderabbit.exe` | Installed; **signed out** (`coderabbit auth login` required) |

---

## 4. Database, Browser Testing, 3D & Deployment Tools

| Domain | Tool Checked | Status | Details |
| :--- | :--- | :---: | :--- |
| **Databases** | `psql`, `sqlite3`, `supabase`, `prisma` | **All Missing Globally** | No local Postgres/SQLite/Supabase/Prisma CLI installed globally (`prisma` / `supabase` can be installed project-locally or via `npx`) |
| **Browsers** | Google Chrome | **Installed** | `v158.0.8127.109` (`C:\Program Files\Google\Chrome\Application\chrome.exe`) |
| **Browsers** | Microsoft Edge | **Installed** | `v158.0.4370.61` (`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`) |
| **Browser Testing** | `playwright` (full test runner) | **Missing Globally** | Use project-local `@playwright/test` + `vitest` when scaffolding BuildMyRig (`playwright-cli` `0.1.25` is global) |
| **3D / Modeling** | `blender` | **Missing** | Not installed (required only if automating `.glb` asset cleanup/mesh optimization locally via Blender) |
| **Deployment CLIs** | `vercel`, `netlify`, `firebase`, `wrangler` | **All Missing Globally** | Not installed globally (note `HabitFlow/` & `Streak & Spend/` carry local `firebase-tools` devDeps) |

---

## 5. Sibling Reference Stacks Already Proven on This Machine

Although BuildMyRig has no code yet, `d:\My Project` contains sibling projects demonstrating compatible local tooling (do not modify):
- `WebInspect AI/`: `Next.js 16.5.0`, `React 19.3.1`, `Tailwind 4.3.3`, `@supabase/ssr` + `@supabase/supabase-js`, `three 0.187.0`, `@playwright/test 1.65.2`, `vitest 5.1.2`, `zod 4.6.7`, `vercel.json`.
- `Safe Steps/`: `Next.js 16.4.6`, `React 19.3.0`, `@supabase/ssr`, `@sentry/nextjs`, `recharts`, `vitest 5.1.2`, `Dockerfile`.
- `Streak & Spend/`: `React 19.3.1`, `zustand 5.0.16`, `react-hook-form 7.90.0`, `zod 4.6.7`, `@axe-core/playwright`, `@playwright/test 1.64.1`, `vitest 5.0.5`.
