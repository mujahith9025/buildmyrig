# Phase 00 – MCP Servers & Tools Audit

**Audit Date:** 2026-12-11  
**Project:** BuildMyRig  
**MCP Configuration Sources Inspected:**
- `C:\Users\Mujahith\.gemini\config\mcp_config.json`
- `C:\Users\Mujahith\.gemini\config\plugins\coderabbit\mcp_config.json`
- `C:\Users\Mujahith\.gemini\antigravity\mcp\`

---

## 1. Configured MCP Servers Overview

| Server Name | Source | Transport / Endpoint | Connection Status (Verified) | Tool Schema Count | Auth Requirement |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`rea`** | `mcp_config.json` (`rea-agents` v`7.0.0`) | `stdio` (`node.exe .../rea-agents/scripts/rea.mjs mcp`) | **Connected & Operational** (verified via `binary_session`) | **274** tools | None for web/browser tools (`JAVA_HOME` configured) |
| **`coderabbit_coderabbit`** (`coderabbit`) | `coderabbit` plugin (`plugins/coderabbit/mcp_config.json`) | Hosted HTTP MCP (`https://mcp.coderabbit.ai/`) | **Pending Sign-In** (verified via `list_plugin_accounts`) | **179** tool schemas | OAuth / CodeRabbit account sign-in + GitHub org link |

### Unregistered Global MCP Packages Found on Disk
The global npm prefix (`C:\Users\Mujahith\AppData\Roaming\npm`) also contains two MCP binaries that are **installed globally via npm, but NOT configured in `mcp_config.json`** and therefore **NOT active MCP servers**:
- `@playwright/mcp` (`0.0.86`)
- `chrome-devtools-mcp` (`1.14.0`)

### Absent MCP Servers (Explicitly Verified Not Configured)
None of the following MCP servers are configured in this environment:
- GitHub MCP
- Supabase MCP / PostgreSQL MCP
- 21st.dev MCP (`21st-video` / `search` / `get_component`)
- Context7 MCP
- Vercel / Cloudflare / Netlify / Stripe / WhatsApp MCP
- Blender / Three.js MCP

---

## 2. Server 1: `rea` (`rea-agents` v`7.0.0`)

- **Purpose:** Comprehensive reverse engineering, browser/CDP inspection, V8 execution coverage, script extraction, and reconstruction verification engine.
- **Runtime Identity (Verified via `binary_session`):**
  - Package: `rea-agents` v`7.0.0` (SDK `2.4.0`, MCP protocol `2026-07-28`)
  - Catalog: `274` MCP tools, `217` CLI commands, `6` MCP prompts
  - Max retained evidence memory: ~`534.6 MB` (`534,667,878` bytes)
- **Authentication Requirements:** None for web/browser inspection.

### Complete Verified Capability & Tool Breakdown (`274` Tools)

#### A. Operational on This Windows Host (Web, Browser, Verification & Evidence — `44` tools)

| Category | Tools (`44`) | Description & Potential Use in BuildMyRig |
| :--- | :--- | :--- |
| **Browser Observation & Capture (`11`)** | `list_browser_targets`, `inspect_web_page`, `capture_web_screenshot`, `capture_browser_scenario`, `observe_web_session`, `observe_web_execution`, `inspect_web_event_listeners`, `discover_webmcp_tools`, `compare_web_captures`, `compare_web_screenshots`, `inspect_playwright_trace` | Inspect live BuildMyRig pages over CDP, capture desktop/mobile scenario flows, run visual regression screenshot diffs (`compare_web_screenshots`), profile V8 JS coverage (`observe_web_execution`), and verify WebMCP/accessibility trees. |
| **Script Export & ESM Trace (`2`)** | `export_web_scripts`, `trace_web_module_imports` *(default `sources-without-literal-imports` mode works; `native-literal-resolution` requires `REA_BROWSER_EXECUTABLE`)* | Extract bundled scripts or inspect NukePC reference JS exports in `nukepc-reverse-engineering/11_assets/exported_scripts/`. |
| **Session, Evidence & Unknowns (`14`)** | `binary_session`, `open_binary`, `open_bundle_resources`, `close_binary`, `reset_investigation`, `inspect_analysis_settings`, `update_analysis_settings`, `inspect_analysis_view`, `get_evidence_bundle`, `export_evidence_bundle`, `import_evidence_bundle`, `list_unknowns`, `record_unknown`, `update_unknown`, `verify_unknown_resolution` *(15 items above; `open_binary` needs supported target)* | Import existing NukePC `rea_phase*_bundle.json` evidence bundles (`import_evidence_bundle`) to cross-check BuildMyRig against NukePC specifications. |
| **Guidance (`3`)** | `guided_workflows`, `search_guidance`, `read_guidance_section` | Look up REA verification workflows. |
| **API Contract & Reconstruction Verification (`9`)** | `inspect_api_contract`, `export_environment_bundle`, `verify_reconstruction`, `build_reconstruction_obligation_ledger`, `evaluate_reconstruction_coverage`, `compare_application_versions`, `compare_javascript_export_shapes`, `compare_bundles`, `compare_artifacts` | **High value for BuildMyRig:** Validate OpenAPI/REST contracts (`inspect_api_contract`), build requirement coverage ledgers (`build_reconstruction_obligation_ledger`), and verify BuildMyRig parity against NukePC reference captures (`verify_reconstruction`, `evaluate_reconstruction_coverage`). |
| **Electron / Node V8 Runtime (`7` — conditional)** | `list_electron_targets`, `inspect_electron_page`, `capture_electron_scenario`, `inspect_electron_fuses`, `reconcile_javascript_runtime`, `list_javascript_runtime_targets`, `observe_javascript_runtime` | Profile BuildMyRig Node.js backend V8 runtime if Node inspector is enabled. |

#### B. Blocked at Runtime on This Windows Host (`11` Web/JS AST Tools)
Windows Application Control (Smart App Control) blocks `rea-windows-x64.node`, and Linux-only providers are missing:
- **Blocked by `rea-windows-x64.node`:** `analyze_javascript_application`, `analyze_web_bundle`, `trace_web_source_location`, `inspect_web_network_capture`, plus dependent tools (`trace_application_feature`, `trace_javascript_semantics`, `compare_source_to_bundle`, `compare_static_and_observed_endpoints`).
- **Unsupported Host / Missing Provider:** `recover_javascript_sources` (Linux x64 + Wakaru), `inspect_wasm_artifact` (requires WABT via `REA_WABT_BIN_DIRECTORY`).

#### C. Out-of-Scope / Unavailable Native, Mobile, Firmware, Packet & Build Computer Tools (`219` Tools)
- **Ghidra / Native Disassembly (`59`):** Requires `open_binary` + `GHIDRA_INSTALL_DIR` / Hopper / IDA / Kuna and blocked `.node` native controls.
- **Native Debuggers / Frida / Rizin (`20`):** GDB/Rizin debug sessions Linux-only; Frida/Cutter unconfigured.
- **macOS Native & Apple Bundles (`16`):** `unsupported_host` on Windows (`inspect_macho`, `inspect_plist`, `demangle_swift`, `inspect_asset_catalog`, etc., plus `decode_interface_builder`, `inspect_keyed_archive`, `trace_dylib_resolution` via `rea-artifact-graph`).
- **Android / ADB / Apktool / JEB (`34`):** `inspect_android_*` missing native controls; `*_adb_*` missing `REA_ADB_PATH`; `apktool`/`jeb` unconfigured.
- **.NET Managed (`7`):** `inspect_managed_*` available via `rea-dotnet-static` (not needed for BuildMyRig TypeScript/Web stack).
- **Standalone Binary/Package Inspectors (`57`):** e.g., `inspect_sqlite_database`, `inspect_oci_image_layout`, `inspect_v8_code_cache`, `audit_release_exposure`, `inspect_yara_matches` (mostly irrelevant to BuildMyRig except `inspect_sqlite_database` or `audit_release_exposure` if shipping artifacts).
- **Packet / Signal / Firmware (`10`):** Linux-only `tshark`, `sigrok-cli`, `binwalk`, `unblob`.
- **Cross-Binary Comparison (`5`) & Desktop Build Computer (`10`):** Not needed for BuildMyRig web platform.

---

## 3. Server 2: `coderabbit_coderabbit` (CodeRabbit Hosted MCP)

- **Purpose:** Cloud governance, PR review management, Deep Scan security triage, Verify end-to-end user-journey testing, and organization/repository configuration for CodeRabbit.
- **Connection Status:** **Waiting on user sign-in** (reported by `list_plugin_accounts`: *"The plugin 'coderabbit' needs the user to sign in"*).
- **Authentication Requirements:** User sign-in via CodeRabbit plugin card/OAuth + connected GitHub repository/organization (and Verify/Deep Scan credits where applicable).
- **Tool Catalog (`179` tool schemas in `C:\Users\Mujahith\.gemini\antigravity\mcp\coderabbit_coderabbit\`):**

| Tool Domain | Representative Verified Tools | Potential Use in BuildMyRig |
| :--- | :--- | :--- |
| **Connection & Account (`11`)** | `connection_status`, `get_me`, `get_credits`, `get_usage`, `get_usage_budget`, `list_connections`, `list_connection_requests`, `submit_connection_request`, `complete_connection_requests`, `delete_connection`, `patch_connection_metadata` | Verify CodeRabbit org connection, credits, and GitHub linkage. |
| **PR & Code Review (`14`)** | `list_repositories`, `get_repository`, `list_linked_repositories`, `list_pull_requests`, `get_pull_request`, `get_pull_request_review_status`, `get_pull_request_review_summary`, `list_pull_request_review_findings`, `list_pull_request_review_thread_comments`, `get_pull_request_change_stack`, `get_pull_request_change_stack_layer_diff`, `request_pull_request_review`, `start_code_review`, `get_code_review`, `present_local_review` | Automate PR reviews and retrieve structured review threads for BuildMyRig PRs. |
| **Security / Deep Scan (`5`)** | `start_security_scans`, `list_security_scans`, `list_security_findings`, `update_security_finding`, `get_security_posture` | Scan BuildMyRig repo for vulnerabilities, auth/RBAC flaws, and leaked secrets. |
| **CodeRabbit Verify — E2E Journey Testing (`29`)** | `register_verify_repository`, `configure_verify_repository`, `start_verify_setup`, `configure_verify_setup`, `publish_verify_setup`, `create_verify_journey`, `map_verify_journeys`, `execute_verify_journeys`, `start_local_verify`, `get_local_verify`, `start_verify_pull_request`, `list_verify_findings`, `get_verify_evidence`, `read_verify_evidence` | Cloud sandbox E2E user-journey testing on BuildMyRig PRs and local changes (requires repository setup & plan eligibility). |
| **Repository & Org Configuration (`12`)** | `get_repository_configuration`, `set_repository_configuration`, `preview_repository_configuration`, `get_effective_repository_configuration`, `set_repository_configuration_source`, `get_organization_configuration`, `set_organization_configuration`, `get_workspace_configuration`, `set_workspace_configuration_defaults` | Enforce BuildMyRig review rules remotely. |
| **Coding Tasks, Environments & Autofix (`30+`)** | `create_code_task`, `get_code_task`, `get_code_task_patch`, `set_code_autofix`, `get_code_autofix`, `create_code_environment`, `list_code_environments` | Remote CodeRabbit coding tasks & PR autofix orchestration. |
| **Learnings, Knowledge, Architecture, Triage, Reports, Tickets (`70+`)** | `list_learnings`, `create_learnings`, `get_architecture_tree`, `get_architecture_document`, `connect_knowledge_repository`, `create_ticket`, `list_triage_changes`, `create_automation`, `list_reports`, `list_audit_logs`, `list_users`, `manage_seats` | Persisting team review learnings, Jira/Linear/GitHub ticketing, and org reporting. |

---

## 4. Capability Matrix Against Required BuildMyRig Domains

| Capability Area | Available via Installed MCP? | Exact Verified Provider / Gap |
| :--- | :---: | :--- |
| **Website Research** | **Yes** | `rea` (`capture_browser_scenario`, `inspect_web_page`, `export_web_scripts`, `observe_web_execution`) — already used for `nukepc-reverse-engineering/`. |
| **Browser Automation** | **Partial (REA CDP + CLI)** | `rea` (`capture_browser_scenario`) is live; `@playwright/cli` works via shell; `@playwright/mcp` and `chrome-devtools-mcp` are installed globally on disk but **not** registered in `mcp_config.json`. |
| **UI Component Discovery** | **No MCP** | No 21st.dev MCP or shadcn MCP installed. Handled via `@21st-dev/cli` (`21st`), `@astryxdesign/cli` (`astryx`), and `ui-ux-pro-max` CLI. |
| **GitHub** | **No MCP** | No GitHub MCP server installed. Handled via authenticated `gh` CLI (`v2.103.0`, account `mujahith9025`). |
| **Database Management / Supabase** | **No MCP** | No Supabase MCP, Postgres MCP, or SQLite MCP configured (only `rea`'s `inspect_sqlite_database` for static inspection). |
| **Code Review** | **Pending Auth** | `coderabbit_coderabbit` MCP (`179` schemas) + `coderabbit` CLI (`0.9.9`) both installed; both require user sign-in. |
| **Testing** | **Partial** | `rea` (`capture_browser_scenario`, `compare_web_screenshots`, `verify_reconstruction`) works; `coderabbit` Verify MCP requires sign-in + repo setup; local E2E uses `playwright-cli` / project-local Playwright & Vitest. |
| **Deployment** | **No MCP** | No Vercel, Cloudflare, Netlify, AWS, or Firebase MCP installed. |
| **3D Visualization** | **No MCP** | No Blender/Three.js MCP installed (`blender` binary also missing). |
