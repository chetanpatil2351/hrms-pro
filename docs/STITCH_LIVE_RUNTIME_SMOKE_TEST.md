# HRMS Pro — Live Runtime Smoke Test Report

**Date:** 2026-12-06  
**Status:** **STOPPED (Safety Gate Triggered)**

---

## 1. Configuration & Database Safety Check

- **Active Profile (`application.yml:5`)**: `${SPRING_PROFILES_ACTIVE:dev}` (defaults to `dev`).
- **Configured Datasource (`application-dev.yml:3`)**: `${DB_URL:jdbc:postgresql://localhost:5432/hrms_db}` (defaults to **`hrms_db`**).
- **Flyway (`application-dev.yml:17`)**: `enabled: true`.
- **Safety Decision**: **STOPPED** before starting the backend. Starting the backend with default `dev` configuration would connect to `hrms_db` and trigger Flyway, violating the strict safety rule that `hrms_db` must remain untouched.

---

## 2. Startup & Test Status

| Component | Status | Notes |
|---|---|---|
| **Backend** | **STOPPED / NOT STARTED** | Default `dev` profile targets `hrms_db` with `flyway.enabled=true`; `mvnw.cmd` is also blocked in sandbox. |
| **Web (`web/`)** | **NOT STARTED** | Stopped because backend was not started; `npm run build` (2,705 modules) and `npm test` (12/12) previously passed. |
| **Mobile (`mobile/`)** | **NOT STARTED** | Stopped because backend was not started; `npx tsc --noEmit` (0 errors) previously passed. |
| **Routes / APIs / RBAC** | **NOT TESTED** | Pending safe local/QA runtime startup. |

---

## 3. Pending APIs (Unchanged)
- Tenant-wide Audit Logs (`hrms_pro_audit_logs`)
- OTP Verification (`hrms_pro_mobile_otp_verification`)
- Forgot Password (`hrms_pro_mobile_forgot_password`)
- Notification Preferences (`hrms_pro_mobile_notification_preferences`)

---

## 4. Exact Next Steps (Manual Safe Execution in PowerShell)

1. Point `DB_URL` explicitly to `hrms_qa` (never `hrms_db`), set `SPRING_FLYWAY_ENABLED=false` (if migrations are already applied or managed separately), and set `JWT_SECRET`:
   ```powershell
   cd "C:\Users\Chetan Patil\Desktop\hrms-pro\backend"
   $env:SPRING_PROFILES_ACTIVE = "dev"
   $env:DB_URL = "jdbc:postgresql://localhost:5432/hrms_qa"
   $env:SPRING_FLYWAY_ENABLED = "false"
   $env:JWT_SECRET = "<your-local-dev-jwt-secret>"
   .\mvnw.cmd spring-boot:run
   ```
2. Start `web/` in a second terminal:
   ```powershell
   cd "C:\Users\Chetan Patil\Desktop\hrms-pro\web"
   npm run dev
   ```
3. Start `mobile/` in a third terminal:
   ```powershell
   cd "C:\Users\Chetan Patil\Desktop\hrms-pro\mobile"
   npx expo start
   ```
