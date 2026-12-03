# API Contracts: Notifications, Privacy Controls, Data Export/Deletion & Production Readiness

**Feature**: `005-notifications-privacy-and-production`  
**Base Path**: `/api`

---

## 1. Notifications
- `GET /api/notifications?unreadOnly=true` — List user's in-app notifications.
- `PATCH /api/notifications/[id]` — Mark notification as read or dismissed.
- `GET /api/notifications/preferences` / `PUT /api/notifications/preferences` — Read or update notification channels, quiet hours, and per-type toggles/lead times.
- `POST /api/notifications/dispatch` — Protected internal cron endpoint (authenticated via `CRON_SECRET`) evaluating pending triggers and dispatching in-app/email alerts idempotently.

## 2. Privacy, Export & Account Deletion
- `GET /api/account/export` — Rate-limited endpoint returning `application/json` attachment containing all user-owned academic, routine, schedule, readiness, and notification records.
- `DELETE /api/account` — Requires recent auth confirmation; purges private storage files under `academic-files/{userId}/`, deletes `auth.users` row (cascading all relational records), and clears session cookies.

## 3. Operations
- `GET /api/health` — Public lightweight health check returning `{ status: "ok", db: "ok", timestamp }` (`503` if DB unreachable).
