# Review notifications: decline reasons and a notification center

Date: 2026-11-29. Repos: Legal-Archive-API (Spring Boot, Neon Postgres, Flyway) and Legal-Archive-UI (React/TS/Vite, Tailwind, i18next en/ar with RTL).

## Why

When an approver declines a document today, it goes back to DRAFT. The approver's optional comment only reaches the audit log, so the uploader is never told why or what to fix. This feature lets the approver pick reasons from a checklist and add a comment. The uploader is then told, in the app and by email, why the document came back and what to do next.

## Goals

- When declining, the approver must tick at least one reason from a fixed checklist. A comment is optional, except that "Other" requires one.
- The uploader (`createdBy`) gets an in-app notification and an email. Both include the reasons, the comment and a link to edit the document.
- The uploader also gets a notification when their document is approved and published.
- There's a notification center: a header bell with an unread count, a short list on desktop, and a full `/notifications` page that mobile goes to directly.
- A declined draft card on the dashboard shows the latest feedback ("Returned: reasons · comment").

## Non-goals

- Push notifications, SMS and real-time sockets (polling is enough).
- Reasons that admins can edit (the list is fixed in code).
- Notification preferences and unsubscribe.
- Notifications about bulk import or unpublishing.
- Replies or discussion threads.

## Anti-goals (failures even if it "works")

- A decline fails or rolls back because the email failed.
- A user sees, or marks as read, someone else's notification.
- Email addresses appear in API responses or logs beyond what `EmailService` already logs.
- The bell adds heavy traffic on slow mobile connections. The poll only fetches the unread count.

## Constraints

- **Mobile first:** the layout must work at 390px with no horizontal overflow, and support RTL (Arabic).
- **Database change:** Flyway `V2__notifications.sql`. `V1__init.sql` is the only existing migration.
- **Recipient:** documents store `createdBy` as the **username**. Find the user with `UserRepository.findByUsername` to get their email.
- **Status changes:** they go through `PUT /api/v1/admin/{laws|judgments|legal-notices|decrees}/{id}/status` (admin only). Each `*Service.updateVerificationStatus(id, status, comment)` writes an audit entry. Today the body is `Map<String,String>`, so it can't carry a list.
- **Email:** `EmailService` uses `JavaMailSender` and already degrades gracefully. Mail credentials come from env (`MAIL_USERNAME` and related). Dev usually has none, so the email is logged instead of sent. Links are built from `app.frontend-url`.
- `@EnableAsync` is already on.

## Approaches considered

- **A. A dedicated `notifications` table, notification endpoints and a header bell. (Chosen.)** The most work, but approve, decline and future events can all use it, and it gives clean per-user read state.
- **B. Build the center from the audit log.** No new table, but the audit log isn't built for per-user lookups, read state still needs storing, and the reasons would end up in a text field.
- **C. Keep feedback on the document only and email it.** The simplest, but it isn't a notification center.

The user picked A.

## Design

### Decline reasons (shared codes)

| Code | English label |
|---|---|
| `PDF_PROBLEM` | Wrong, unreadable or corrupt PDF |
| `METADATA_INCORRECT` | Title or metadata is incorrect |
| `MISSING_GAZETTE` | Gazette details are missing |
| `WRONG_TYPE` | Wrong document type or category |
| `INCOMPLETE` | Document is incomplete (pages or sections missing) |
| `DUPLICATE` | Already exists in the archive |
| `OTHER` | Other (comment required) |

- **API:** the API holds the codes as a Java enum and validates against it.
- **UI:** the UI translates the labels in `src/i18n/en.json` and `ar.json`.
- **Email:** the email uses the English labels from the enum.

### API

1. **Status endpoint:** the request body becomes a small DTO `{ verificationStatus, comment?, reasons?: string[] }`. Existing callers that send only status and comment keep working.
   - **Decline** means UNDER_REVIEW → DRAFT. It requires `reasons` to be non-empty and valid, and `OTHER` requires a non-blank comment. Otherwise it returns `400 VALIDATION_ERROR`.
   - Other transitions ignore `reasons`.
   - The audit `details` also lists the reason codes.
2. **Migration `V2__notifications.sql`:** a `notifications` table with these columns:
   - `id`
   - `recipient_username`
   - `type`: `DOCUMENT_DECLINED` or `DOCUMENT_APPROVED`
   - `document_type`, `document_id`, `document_title`: the title is copied in, so it survives a later delete
   - `reasons`: text holding a JSON array of codes
   - `comment`
   - `actor_username`
   - `created_at`
   - `read_at`, which is null while unread
   - An index on `(recipient_username, read_at, created_at DESC)`.
3. **`NotificationService`:**
   - **When it runs:** status services call it after saving a decline, or after a move from UNDER_REVIEW to PUBLISHED.
   - **Skips:** no notification when the recipient is the actor, or when `createdBy` is blank or `system`.
   - **Saving:** the row is saved in the same transaction as the status change.
   - **Email:** sent after commit (`@TransactionalEventListener(AFTER_COMMIT)` plus `@Async`). The email has the reasons, the comment and a link to `{frontend-url}/admin/edit-{law|judgment|notice|decree}/{id}`.
   - **Email failures:** logged and never thrown. A user with no email address gets no email.
4. **New `NotificationController` at `/api/v1/notifications`:** any signed-in user, and every query is scoped to the caller's username.
   - `GET /` returns a page, newest first. `size` defaults to 20 and is capped at 50.
   - `GET /unread-count` returns `{ count }`.
   - `POST /{id}/read` marks one as read. It returns 404 when the notification isn't the caller's.
   - `POST /read-all`.
5. **`GET /editor/my-drafts`:** each draft also carries `lastReview: { reasons, comment, at } | null`. It comes from the newest `DOCUMENT_DECLINED` notification for that document, so the documents need no new columns.

### UI

- **Decline in `VerifyDocument.tsx`:** clicking Decline opens a reasons checklist (checkboxes) and a comment box inside the dialog. "Confirm decline" stays disabled until at least one reason is ticked, plus a comment when "Other" is ticked. The existing "Cancel" returns to the normal footer. `onAction` passes `reasons` through to the status call.
- **Header bell (`Header.tsx`):** shown only to editors and admins.
  - **Unread badge:** from `GET /notifications/unread-count` via React Query, every 60s and when the window regains focus.
  - **Desktop:** a dropdown with the latest 10 notifications and "See all".
  - **Mobile:** the bell links to `/notifications`.
- **`/notifications` page (protected route):**
  - **Each item:** an icon for declined or approved, the document title, the type, a relative time, the reasons as chips, the comment, and an "Edit document" action (for declines) or "View" (for approvals).
  - **Interaction:** clicking an item marks it read and opens the document. There's also "Mark all as read".
  - **Empty state:** "You're all caught up".
- **Draft cards:** a draft card with `lastReview` shows a red "Returned by reviewer" banner with the reasons and comment.
- **Refreshing:** after a decline or approval, refetch the notification queries, the same way the dashboard counts are refetched today.

### Testing

- **API integration tests:**
  - Decline validation: no reasons gives 400, "Other" without a comment gives 400, a valid decline gives 200 and creates a notification.
  - Approval creates a notification. Acting on your own document doesn't.
  - Ownership: another user's notification returns 404 on read and doesn't appear in the list.
  - A mail failure doesn't fail the decline.
- **UI:**
  - Fix the vitest config to exclude `e2e/`, a known issue from the handoff.
  - Check the flow manually with Playwright at 390px and on desktop, in both LTR and RTL.
- **Test account:** dev has only one admin account, so testing needs a second account (an editor) as the uploader.

## Calls made by Claude (not discussed)

- The reasons list and its wording.
- "Other" requires a comment.
- Approval also notifies the uploader.
- Unpublish and bulk import don't notify.
- The email is in English only.
- Polling every 60s instead of sockets.
- Feedback is copied from the notification onto the draft card, with no new document columns.
- Notifications are never deleted. There's no retention job.

## Left to the builder

- Exact component structure and styling, within the existing shadcn/Tailwind patterns.
- DTO names, and how the four status services share the notify call.
- Email wording.
