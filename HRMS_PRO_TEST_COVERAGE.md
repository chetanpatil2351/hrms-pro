# HRMS Pro — Test Coverage & Verification Report

**Audit Date:** 2026-12-06  
**Rule:** Every check is marked `PASSED`, `FAILED`, `BLOCKED`, or `NOT RUN` based strictly on observed execution.

---

## Verification Results

| Component | Check | Command | Status | Details |
|-----------|-------|---------|--------|---------|
| `web/` | TypeScript Check | `npx tsc --noEmit` | **PASSED** | Exit code 0, 0 errors. |
| `web/` | Production Build | `npm run build` (`tsc -b && vite build`) | **PASSED** | Built 2,705 modules in 1.14s. |
| `web/` | Unit & Contract Tests | `npm test` (`node tests/run.mjs`) | **PASSED** | 10/10 tests passed across 5 suites. |
| `web/` | Linter | `npm run lint` (`oxlint`) | **PASSED** | 0 errors, 68 warnings across 90 files. |
| `mobile/` | TypeScript Check | `npx tsc --noEmit` | **PASSED** | Exit code 0, 0 errors. |
| `mobile/` | Unit Tests | `npm test` | **NOT RUN** | No `test` script defined in `mobile/package.json`. |
| `backend/` | Maven Compile | `.\mvnw.cmd compile -q` | **BLOCKED** | `mvn` not in PATH; `mvnw.cmd` hung in sandboxed environment (no network). |
| `backend/` | Maven Tests | `.\mvnw.cmd test` | **NOT RUN** | Blocked by Maven wrapper/network availability in sandbox; 44 test files exist in `backend/src/test`. |
