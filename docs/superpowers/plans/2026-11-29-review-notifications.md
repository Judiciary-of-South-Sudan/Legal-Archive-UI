# Review Notifications Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** When declining a document, approvers tick reasons from a checklist and add a comment. Uploaders get an in-app notification and an email saying why it was declined (or that it was approved) and what to do next.

**Architecture:**
- A new `notifications` table (Flyway V2) is written by a `NotificationService` that the four `*Service.updateVerificationStatus` methods call inside their transaction.
- After commit, an async listener emails the uploader.
- A `/api/v1/notifications` controller serves the caller's own notifications.
- The UI adds a decline checklist, a header bell polling the unread count, a `/notifications` page, and a feedback banner on draft cards.

**Tech Stack:**
- **API:** Spring Boot 4.2, JPA/Hibernate, Flyway, Postgres (Testcontainers in tests), JavaMailSender.
- **UI:** React 18, TS, Vite, React Query, shadcn/Tailwind, i18next (en/ar, RTL), date-fns, vitest (new, logic tests only).

**Spec:** `docs/superpowers/specs/2026-11-29-review-notifications-design.md` (UI repo).

**Repos and branches:**
- **API:** `c:\Users\Munji\projects\Legal-Archive-API`, branch `feat/review-notifications`.
  - **Wait for #11:** API PR #11 (`feat/review-missing-metadata`) is still open, and it touches `AdminController`, `EditorController` and all four services.
  - **Before Task 1:** once #11 is merged, run `git checkout master && git pull && git checkout feat/review-notifications && git rebase master`. The branch has no commits yet, so this is trivial.
- **UI:** `c:\Users\Munji\projects\Legal-Archive-UI`, branch `feat/review-notifications` (already created from `main`).
- **Committing:** commit on these branches only, and never force-push.
- **Running API tests:** `mvn test` in the API repo (Docker must be running for Testcontainers). Write long output to a file and report only the failing tests.

## Global Constraints

- **Reason codes, exactly as written:**
  - `PDF_PROBLEM`
  - `METADATA_INCORRECT`
  - `MISSING_GAZETTE`
  - `WRONG_TYPE`
  - `INCOMPLETE`
  - `DUPLICATE`
  - `OTHER`
- **English labels (shared by the API enum, the UI `en.json` and the email):**
  - "Wrong, unreadable or corrupt PDF"
  - "Title or metadata is incorrect"
  - "Gazette details are missing"
  - "Wrong document type or category"
  - "Document is incomplete (pages or sections missing)"
  - "Already exists in the archive"
  - "Other"
- **Decline:** UNDER_REVIEW → DRAFT. It requires ≥1 valid reason, and `OTHER` requires a non-blank comment. Otherwise the API returns `400` with error code `VALIDATION_ERROR`.
- **Comment length:** comments are capped at **1000 characters**, which is Claude's call. Longer comments get `400 VALIDATION_ERROR`, and the UI textarea uses `maxLength={1000}`.
- **Notification types:** `DOCUMENT_DECLINED` (UNDER_REVIEW → DRAFT) and `DOCUMENT_APPROVED` (UNDER_REVIEW → PUBLISHED). Nothing else notifies.
- **No self or system notifications:** skip when `createdBy` is null or blank, equals `"system"`, or equals the actor.
- **Collection names:** `laws`, `judgments`, `notices`, `decrees`. These are the same as the public routes `/{collection}/{id}`.
- **Edit routes:**
  - `laws` → `/admin/edit-law/{id}`
  - `judgments` → `/admin/edit-judgment/{id}`
  - `notices` → `/admin/edit-notice/{id}`
  - `decrees` → `/admin/edit-decree/{id}`
- **Email:** in English. Email failures are logged and never thrown, and they never roll back the status change.
- **List size:** notification list `size` defaults to 20 and is capped at 50.
- **Unread polling:** `refetchInterval: 60_000` plus `refetchOnWindowFocus: true`, fetching only the count.
- **UI layout:** must not overflow horizontally at 390px, and must use logical spacing (`ms-`/`me-`/`ps-`/`pe-`) so RTL works.
- **No email addresses in responses:** API responses never contain email addresses. Notification JSON includes no recipient email.

## Review Focus

1. **The uploader has no email, or their account is gone:** the decline still succeeds and the notification row is still created. No email is sent, and a warning is logged. *Test in Task 4.*
2. **The document was deleted after the notification:** the item still shows the stored title. "Edit document" goes to the app's normal not-found handling, and the page doesn't crash. *Test in Task 5 (the list returns the row after the document is deleted).*
3. **Another user's notification id:** `POST /notifications/{id}/read` returns 404 and doesn't change the row. *Test in Task 5.*
4. **A comment over 1000 characters, or one that's only whitespace with `OTHER`:** returns 400, and the status is unchanged. *Test in Task 3.*
5. **Unread count after a decline (stale UI):** the count goes down after "mark read" or "mark all" without a page reload. The approver's own badge isn't affected by their own action. *Check manually in Task 10.*

---

### Task 1: Notification entity, reasons enum, migration, repository (API)

**Files:**
- Create: `src/main/resources/db/migration/V2__notifications.sql`
- Create: `src/main/java/com/legalarchive/model/DeclineReason.java`
- Create: `src/main/java/com/legalarchive/model/Notification.java`
- Create: `src/main/java/com/legalarchive/repository/NotificationRepository.java`
- Test: `src/test/java/com/legalarchive/NotificationIntegrationTest.java`. This is new, and it uses the same annotations and setup as `ReviewFixesIntegrationTest`.

**Interfaces:**
- **Produces `enum DeclineReason`:**
  - The seven codes above, each with `String label()`.
  - `static Optional<DeclineReason> parse(String code)`.
- **Produces `@Entity @Table(name="notifications") Notification`:**
  - Lombok `@Data @Builder`, with a UUID string id assigned in `@PrePersist` (same as `AuditLog`).
  - **Fields:**
    - `String id`
    - `String recipientUsername`
    - `String type`
    - `String documentCollection`
    - `String documentId`
    - `String documentTitle`
    - `List<String> reasons`, mapped with `@JdbcTypeCode(SqlTypes.ARRAY)` like `Judgment.citedLaws`. This uses `varchar[]`, matching existing columns, which differs slightly from the spec's "JSON text" (Claude's call).
    - `String comment`
    - `String actorUsername`
    - `LocalDateTime createdAt`, set in `@PrePersist` if null
    - `LocalDateTime readAt`
- **Produces `NotificationRepository extends JpaRepository<Notification,String>`:**
  - `Page<Notification> findByRecipientUsernameOrderByCreatedAtDesc(String u, Pageable p)`
  - `long countByRecipientUsernameAndReadAtIsNull(String u)`
  - `Optional<Notification> findByIdAndRecipientUsername(String id, String u)`
  - `Optional<Notification> findFirstByDocumentIdAndTypeOrderByCreatedAtDesc(String documentId, String type)`
  - `@Modifying @Query("update Notification n set n.readAt = :now where n.recipientUsername = :u and n.readAt is null") int markAllRead(String u, LocalDateTime now)`
- **The migration:** columns in snake_case (`recipient_username text not null`, `type text not null`, `document_collection text not null`, `document_id text not null`, `document_title text`, `reasons varchar[]`, `comment text`, `actor_username text`, `created_at timestamp not null`, `read_at timestamp`) and `id text primary key`.
  - `CREATE INDEX idx_notifications_recipient ON notifications (recipient_username, read_at, created_at DESC);`
  - `CREATE INDEX idx_notifications_document ON notifications (document_id, type, created_at DESC);`

- [ ] **Step 1: Write the failing test** `repository_persistsReasonsAndCountsUnread`. It saves two notifications for user `alice` (one with `readAt` set) and one for `bob`, then asserts:
  - `countByRecipientUsernameAndReadAtIsNull("alice") == 1`
  - reloading returns `reasons == List.of("PDF_PROBLEM","OTHER")`
  - `findByIdAndRecipientUsername(aliceId, "bob")` is empty
  - `markAllRead("alice", now) == 1`
- [ ] **Step 2: Run it and confirm it fails to compile.** Run `mvn test -Dtest=NotificationIntegrationTest`.
- [ ] **Step 3: Add the migration, enum, entity and repository.**
- [ ] **Step 4: Run the test and confirm it PASSES.** `ddl-auto=validate` also proves the migration matches the entity.
- [ ] **Step 5: Commit.** Run `git commit -m "feat: add notifications table, entity and decline reasons"`.

### Task 2: NotificationService, recording review outcomes (API)

**Files:**
- Create: `src/main/java/com/legalarchive/service/NotificationService.java`
- Create: `src/main/java/com/legalarchive/service/ReviewOutcomeEvent.java`, a record
- Test: `src/test/java/com/legalarchive/service/NotificationServiceTest.java`, a Mockito unit test like `LawServiceTest`

**Interfaces:**
- **Consumes:** `NotificationRepository`, `DeclineReason` (Task 1), and Spring `ApplicationEventPublisher`.
- **Produces `record ReviewOutcomeEvent(String notificationId)`.**
- **Produces `Optional<Notification> recordStatusChange(String collection, String documentId, String title, String createdBy, String previousStatus, String newStatus, List<String> reasons, String comment, String actor)`:**
  - Returns empty, without saving or publishing, unless the transition is UNDER_REVIEW→DRAFT (`DOCUMENT_DECLINED`) or UNDER_REVIEW→PUBLISHED (`DOCUMENT_APPROVED`), and the skip rules in Global Constraints pass.
  - Otherwise it saves the notification and publishes a `ReviewOutcomeEvent(savedId)`.
  - `reasons` and `comment` are stored only for declines. They are null for approvals.
- **Produces `static void validateDecline(List<String> reasons, String comment)`:**
  - Throws `IllegalArgumentException` with a user-facing message for: empty or null reasons, an unknown code, `OTHER` with a blank comment, or a comment longer than 1000 characters.
  - The comment-length check also applies to non-declines. A separate `static void validateComment(String comment)` does that, and `validateDecline` calls it.

- [ ] **Step 1: Write failing tests:**
  - `decline_savesNotificationWithReasons_andPublishesEvent`
  - `approve_savesApprovedNotification_withoutReasons`
  - `draftToUnderReview_recordsNothing`
  - `actorIsUploader_recordsNothing`
  - `systemOrBlankUploader_recordsNothing`
  - `validateDecline_rejectsEmpty_unknown_otherWithoutComment_tooLongComment`, which covers four `assertThatThrownBy` cases and one valid case that doesn't throw
- [ ] **Step 2: Run `mvn test -Dtest=NotificationServiceTest` and confirm it FAILS.**
- [ ] **Step 3: Implement `NotificationService`** (`@Service`, `@RequiredArgsConstructor`).
- [ ] **Step 4: Run the tests and confirm they PASS.**
- [ ] **Step 5: Commit.** Run `git commit -m "feat: record decline and approval notifications"`.

### Task 3: Reasons on the status endpoint; wire the four services (API)

**Files:**
- Create: `src/main/java/com/legalarchive/dto/StatusChangeRequest.java`
- Modify: `src/main/java/com/legalarchive/controller/AdminController.java:61-125`, the four `update*Status` handlers
- Modify: `updateVerificationStatus` in `LawService.java:197`, `JudgmentService.java:86`, `LegalNoticeService.java:78` and `RepublicanDecreeService.java:185`
- Test: add to `NotificationIntegrationTest.java`

**Interfaces:**
- **Produces `record StatusChangeRequest(String verificationStatus, String comment, List<String> reasons)`.**
- **Changes each service's `updateVerificationStatus(String id, String status, String comment, List<String> reasons)`:**
  - The old 3-argument overload delegates with `List.of()`, so other callers compile unchanged.
  - The method is `@Transactional`.
  - When it's a decline (prev UNDER_REVIEW → DRAFT), it calls `NotificationService.validateDecline` before saving. It always calls `validateComment`.
  - After saving, it calls `notificationService.recordStatusChange(...)` with the collection name from Global Constraints.
  - The audit `details` adds ` | reasons: CODE1,CODE2` when reasons is non-empty.
- **Changes each controller handler:** it takes `@RequestBody StatusChangeRequest` and maps `IllegalArgumentException` to `400 ApiResponse.error("VALIDATION_ERROR", e.getMessage())`. It keeps the existing 404 for not-found. Not-found must be checked before `IllegalArgumentException`: today `RuntimeException` maps to 404, so catch `IllegalArgumentException` first.

- [ ] **Step 1: Write failing MockMvc tests**, with `@WithMockUser(username="approver", roles="ADMIN")` and the law created by `"uploader"` in UNDER_REVIEW:
  - `decline_withoutReasons_returns400_statusUnchanged`
  - `decline_otherWithBlankComment_returns400`
  - `decline_commentOver1000Chars_returns400` (Review Focus 4)
  - `decline_valid_returns200_andCreatesNotificationForUploader`: the status is DRAFT, there's one `DOCUMENT_DECLINED` for `uploader` with reasons `["MISSING_GAZETTE"]`, and the audit details contain `reasons: MISSING_GAZETTE`.
  - `approve_createsApprovedNotification`
  - `legacyBody_withoutReasons_stillWorksForSubmit`: DRAFT→UNDER_REVIEW with `{verificationStatus}` only returns 200.
  - `judgmentDecline_createsNotification_withJudgmentsCollection`: covers one non-law service, so the wiring isn't law-only.
- [ ] **Step 2: Run `mvn test -Dtest=NotificationIntegrationTest` and confirm it FAILS.**
- [ ] **Step 3: Implement the DTO, the service changes and the controller changes.**
- [ ] **Step 4: Run the full `mvn test > target/test-output.txt`. Expect all of it to PASS.**
- [ ] **Step 5: Commit.** Run `git commit -m "feat: require decline reasons and notify uploaders on review outcome"`.

### Task 4: Email the uploader after commit (API)

**Files:**
- Modify: `src/main/java/com/legalarchive/service/EmailService.java`. Add a method after `sendPasswordResetEmail`.
- Create: `src/main/java/com/legalarchive/service/ReviewOutcomeEmailListener.java`
- Test: add to `NotificationIntegrationTest.java`

**Interfaces:**
- **Consumes:** `ReviewOutcomeEvent`, `NotificationRepository`, `UserRepository.findByUsername`, and `app.frontend-url`.
- **Produces `void EmailService.sendReviewOutcomeEmail(String toEmail, Notification n, String link)`.** It never throws (the same try/catch and log pattern as the password reset).
  - **Subject:** "South Sudan Law Archive — Document returned: {title}" for a decline, or "… — Document published: {title}" for an approval.
  - **Decline body:** one bullet per reason label, then the comment, then "What to do: open the document, fix the points above, and submit it for review again: {link}".
  - **Approval body:** a short "now published" message with the public link.
- **Produces `ReviewOutcomeEmailListener`:**
  - A method annotated `@Async @TransactionalEventListener(phase = AFTER_COMMIT, fallbackExecution = true)` that takes `on(ReviewOutcomeEvent e)`.
  - It loads the notification and the recipient user. If the user is missing or `email` is blank, it logs a warning without the email address and returns.
  - Otherwise it builds the link: the edit route for a decline, `/{collection}/{id}` for an approval (Global Constraints). Then it calls `sendReviewOutcomeEmail`.

- [ ] **Step 1: Write failing integration tests**, using `@MockitoBean JavaMailSender mailSender`:
  - `decline_emailsUploader_afterCommit`: decline through `lawService.updateVerificationStatus` (with the Task 3 signature). Then `verify(mailSender, timeout(2000)).send(captor)`, and assert that the recipient is the uploader's email, the body contains "Gazette details are missing", and the body contains `/admin/edit-law/{id}`.
  - `mailFailure_doesNotFailDecline`: `doThrow(new MailSendException("down")).when(mailSender).send(any(SimpleMailMessage.class))`. The status is DRAFT and the notification row exists.
  - `uploaderWithoutUser_stillCreatesNotification_noEmail` (Review Focus 1): `createdBy` is a username with no user row. The notification exists and `verify(mailSender, after(1000).never()).send(any(SimpleMailMessage.class))`.
- [ ] **Step 2: Implement the email method and the listener.**
- [ ] **Step 3: Run the tests and confirm they PASS.**
- [ ] **Step 4: Commit.** Run `git commit -m "feat: email uploaders when their document is declined or published"`.

### Task 5: Notification endpoints (API)

**Files:**
- Create: `src/main/java/com/legalarchive/controller/NotificationController.java` (`@RequestMapping("/notifications")`, matching how the other controllers map under the `/api/v1` context path)
- Create: `src/main/java/com/legalarchive/dto/NotificationDTO.java`
- Modify: the security config, only if `/notifications/**` isn't already covered by "authenticated". Check `SecurityConfig` first.
- Test: add to `NotificationIntegrationTest.java`

**Interfaces:**
- **Produces `record NotificationDTO(String id, String type, String documentCollection, String documentId, String documentTitle, List<String> reasons, String comment, String actorUsername, LocalDateTime createdAt, LocalDateTime readAt)`.** It deliberately has no recipient field.
- **Produces the endpoints**, all requiring a signed-in user and scoped to `authentication.getName()`:
  - `GET /notifications?page=0&size=20` → `ApiResponse<Page<NotificationDTO>>`. `size` is clamped to [1, 50].
  - `GET /notifications/unread-count` → `ApiResponse<Map<String,Long>>`, in the form `{ "count": n }`.
  - `POST /notifications/{id}/read` → 200 with the DTO, or 404 `RESOURCE_NOT_FOUND` when the notification isn't the caller's. It doesn't change `readAt` when the notification is already read.
  - `POST /notifications/read-all` → `{ "updated": n }`. The repository's `markAllRead` needs `@Transactional` on the calling method.

- [ ] **Step 1: Write failing tests:**
  - `anonymous_gets401`
  - `list_returnsOnlyOwn_newestFirst`
  - `list_sizeCappedAt50`: request `size=500` and assert `$.data.size == 50`
  - `unreadCount_reflectsReadState`
  - `markRead_otherUsersNotification_returns404_andLeavesUnread` (Review Focus 3)
  - `markAllRead_marksOnlyOwn`
  - `list_stillReturnsNotification_afterDocumentDeleted` (Review Focus 2)
- [ ] **Step 2: Run and confirm FAIL.**
- [ ] **Step 3: Implement the controller and DTO mapping.**
- [ ] **Step 4: Run and confirm PASS.**
- [ ] **Step 5: Commit.** Run `git commit -m "feat: add notification center endpoints"`.

### Task 6: `lastReview` on my-drafts (API)

**Files:**
- Modify: `src/main/java/com/legalarchive/controller/EditorController.java:46-110`, the four loops
- Test: add to `NotificationIntegrationTest.java`

**Interfaces:**
- **Consumes:** `NotificationRepository.findFirstByDocumentIdAndTypeOrderByCreatedAtDesc(id, "DOCUMENT_DECLINED")`.
- **Produces:** each draft item gets `lastReview`, either `{ "reasons": [...], "comment": "...", "at": "ISO" }` or `null`. Add one private helper that's used in all four loops.

- [ ] **Step 1: Write the failing test** `myDrafts_includesLastReview_afterDecline`. Decline as `approver`, then GET `/editor/my-drafts` as `uploader`. Assert `$.data[0].lastReview.reasons[0] == "MISSING_GAZETTE"`. A never-declined draft has `lastReview` null.
- [ ] **Step 2: Run and confirm FAIL.** **Step 3: Implement.** **Step 4: Run the full `mvn test` and confirm PASS.**
- [ ] **Step 5: Commit, push and open the API PR.** Run `git commit -m "feat: show the latest reviewer feedback on draft items"`, then `git push -u origin feat/review-notifications`, then `gh pr create`. The body summarises it and links the spec. End it with the Claude Code attribution line.

### Task 7: Vitest setup, shared reason helpers, translations (UI)

**Files:**
- Modify: `package.json`. Add the devDependency `vitest` (latest 3.x, a version at least two weeks old) and the script `"test": "vitest run"`.
- Modify: `vite.config.ts`. Add `test: { environment: 'node', include: ['src/**/*.test.ts'], exclude: ['e2e/**', 'node_modules/**'] }`, plus the `/// <reference types="vitest" />` line at the top.
- Create: `src/lib/notifications.ts`
- Test: `src/lib/notifications.test.ts`
- Modify: `src/i18n/en.json` and `src/i18n/ar.json`

**Interfaces:**
- **Produces `export const DECLINE_REASONS = ['PDF_PROBLEM','METADATA_INCORRECT','MISSING_GAZETTE','WRONG_TYPE','INCOMPLETE','DUPLICATE','OTHER'] as const; export type DeclineReason = typeof DECLINE_REASONS[number];`**
- **Produces `export const COMMENT_MAX = 1000;`**
- **Produces `export function declineError(reasons: DeclineReason[], comment: string): null | 'reason_required' | 'comment_required' | 'comment_too_long'`.** This mirrors the API rules, and a whitespace-only comment counts as blank.
- **Produces `export type Collection = 'laws' | 'judgments' | 'notices' | 'decrees';` and `export function editPath(c: Collection, id: string): string` and `export function viewPath(c: Collection, id: string): string`**, with the routes from Global Constraints.
- **Produces `export interface AppNotification`**, which mirrors `NotificationDTO` (dates as ISO strings).
- **Produces i18n keys** under `notifications.*`:
  - `title`, `bell_label`, `empty`, `mark_all_read`, `see_all`, `edit_document`, `view_document`
  - `declined_title`: "Returned for changes: {{title}}"
  - `approved_title`: "Published: {{title}}"
  - `what_to_do`: "Fix the points above, then submit the document for review again."
  - `returned_banner`: "Returned by reviewer"
  - `reasons.<CODE>`: the English labels from Global Constraints
  - `decline.heading`: "Why is this document being declined?"
  - `decline.comment_label`, `decline.comment_placeholder`, `decline.confirm`, `decline.cancel`
  - `errors.reason_required`, `errors.comment_required`, `errors.comment_too_long`
  - In `ar.json`, add proper Arabic translations of the same keys. Don't leave English placeholders.

- [ ] **Step 1: Install vitest. Then write the failing tests in `notifications.test.ts`:**
  - `declineError` returns `'reason_required'` for `[]`, `'comment_required'` for `['OTHER']` with `'  '`, `'comment_too_long'` for 1001 characters, and `null` for `['MISSING_GAZETTE']` with `''`.
  - `editPath('notices','x') === '/admin/edit-notice/x'`
  - `viewPath('decrees','y') === '/decrees/y'`
  - Every `DECLINE_REASONS` code has a key in both `en.json` and `ar.json`. Import the JSON files.
- [ ] **Step 2: Run `npx vitest run` and confirm it FAILS** (the module is missing). It must not pick up `e2e/smoke.spec.ts`.
- [ ] **Step 3: Implement `notifications.ts` and add the i18n keys.**
- [ ] **Step 4: Run `npm test` and confirm PASS. Run `npx tsc --noEmit` and `npm run lint` and confirm they're clean.**
- [ ] **Step 5: Commit.** Run `git commit -m "feat: add decline reason helpers, translations and vitest setup"`.

### Task 8: Decline checklist in the review dialog (UI)

**Files:**
- Create: `src/components/admin/DeclineReasonsForm.tsx`
- Modify: `src/components/admin/VerifyDocument.tsx`. Change the Props `onAction` at line 48 and the decline button at lines 253-263.
- Modify: `src/pages/admin/Dashboard.tsx:250-270` (`handleReviewAction`)

**Interfaces:**
- **Consumes:** `DECLINE_REASONS`, `declineError` and `COMMENT_MAX` (Task 7).
- **Produces `DeclineReasonsForm` props:** `{ submitting: boolean; onConfirm: (reasons: DeclineReason[], comment: string) => void; onCancel: () => void }`.
  - It renders a checkbox list with labels from `notifications.reasons.*`, and a textarea with `maxLength={COMMENT_MAX}` and a character counter.
  - The Confirm button stays disabled while `declineError(...) !== null` or while submitting. Inline error text appears only after the user has interacted.
- **Changes `onAction`** to `(item, newStatus, comment, reasons?: DeclineReason[]) => Promise<void>`.
- **Changes `VerifyDocument`:**
  - When UNDER_REVIEW, the Decline button sets local `declining=true` and shows `DeclineReasonsForm` in place of the footer buttons. The form's onConfirm calls `onAction(item,'DRAFT',comment,reasons)`.
  - Unpublish (PUBLISHED → DRAFT) is unchanged and shows no checklist.
  - Reset `declining` when the dialog closes or `item` changes.
- **Changes `handleReviewAction`:**
  - It sends `reasons` in the PUT body when present.
  - A 400 shows a toast with `error.response.data.message`, and the dialog stays open.
  - On success it also runs `queryClient.invalidateQueries({ queryKey: ['notifications'] })`.

- [ ] **Step 1: Implement `DeclineReasonsForm` and the `VerifyDocument` and `Dashboard` changes.** The logic is already covered by Task 7's tests. This task is UI wiring.
- [ ] **Step 2: Run `npx tsc --noEmit`, `npm run lint` and `npm test`, and confirm they're clean.**
- [ ] **Step 3: Commit.** Run `git commit -m "feat: pick decline reasons and comment when declining a document"`.

### Task 9: Bell, notifications page, draft banner (UI)

**Files:**
- Create: `src/hooks/useNotifications.ts`
- Create: `src/components/NotificationBell.tsx`
- Create: `src/components/NotificationItem.tsx`
- Create: `src/pages/Notifications.tsx`
- Modify: `src/components/Header.tsx`. Put the bell just before the user `DropdownMenu`, around line 163, and only when `isEditor() || isAdmin()`.
- Modify: `src/App.tsx`. Add `<Route path="/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />` next to `/profile` at line 128. Lazy-load it if the neighbouring pages are lazy-loaded.
- Modify: `src/pages/admin/Dashboard.tsx`. Add `lastReview?: { reasons: DeclineReason[]; comment: string | null; at: string } | null` to `interface DraftItem` (line 73), and add the banner in the `myDrafts.map` card (line 799).

**Interfaces:**
- **Consumes:** `AppNotification`, `editPath`, `viewPath` (Task 7), and the API from Task 5.
- **Produces hooks in `useNotifications.ts`:**
  - `useUnreadCount(enabled: boolean)`: query key `['notifications','unread']`, with `refetchInterval: 60_000` and `refetchOnWindowFocus: true`.
  - `useNotificationList(size: number)`: query key `['notifications','list',size]`.
  - `useMarkRead()` and `useMarkAllRead()`: mutations that invalidate `['notifications']` when they succeed.
- **Produces `NotificationItem({ n, compact }: { n: AppNotification; compact?: boolean })`:**
  - It shows an icon (XCircle in red for declined, CheckCircle2 in green for approved), the translated title, a relative time via date-fns `formatDistanceToNow` (Arabic locale when `i18n.language === 'ar'`), reason chips, the comment, and `notifications.what_to_do` for declines.
  - An unread item gets a dot plus a tinted background.
  - Clicking it calls markRead if unread, then navigates to `editPath` for a decline or `viewPath` for an approval.
- **Produces `NotificationBell`:**
  - A bell icon button with `aria-label={t('notifications.bell_label')}` and a badge (shows `9+` above 9).
  - Below the `md` breakpoint it's a `Link` to `/notifications`.
  - At `md` and up it's a `DropdownMenu` (`w-80`) showing `useNotificationList(10)` in compact items, plus "Mark all as read" and "See all".
- **Produces `Notifications` page:** `useNotificationList(50)`, the full items, a "Mark all as read" button, and an empty state with `notifications.empty`.
- **The draft card banner:** when `item.lastReview` is set, show a red-tinted box with `notifications.returned_banner`, the reason chips, and the comment, clamped to 3 lines.

- [ ] **Step 1: Implement the hooks, components, page, route, header change and banner.**
- [ ] **Step 2: Run `npx tsc --noEmit`, `npm run lint`, `npm test` and `npm run build`, and confirm they're clean.**
- [ ] **Step 3: Commit.** Run `git commit -m "feat: add notification bell, notifications page and reviewer feedback on drafts"`.

### Task 10: End-to-end check and the UI PR

**Prerequisites:**
- The local API runs from the API branch, using `mvn spring-boot:run "-Dspring-boot.run.profiles=dev"` on port 8080.
- The UI runs with `npm run dev`.
- **Second account:** create a test editor `notif-editor` through `/auth/register`, then give it ROLE_EDITOR through the admin users page. Tell the user about this account, and remove it after the check if they want.

- [ ] **Step 1: Run the decline flow with Playwright** (see the handoff lessons: in-page `fetch` with `localStorage.auth_token`; screenshots only under `.playwright-mcp/`, which you delete afterwards):
  1. The editor uploads a test law and submits it.
  2. The admin declines it with `MISSING_GAZETTE` plus `OTHER` and a comment.
  3. As the editor: the bell shows 1. The page shows the reasons, the comment and "Edit document", and the link opens the edit page. The draft card shows the banner.
  4. Mark it read: the badge clears without a reload (Review Focus 5).
  5. Check at 390px in both `en` and `ar`: `document.documentElement.scrollWidth <= 390`.
  6. The API log shows the email being sent, or the logged fallback when there's no SMTP in dev.
- [ ] **Step 2: Clean up.** Delete the test law (its R2 PDF is cleaned up automatically) and delete `.playwright-mcp/`.
- [ ] **Step 3: Push and open the UI PR.** Run `git push -u origin feat/review-notifications`, then `gh pr create`. The body says it depends on the API PR (merge the API first), links the spec and plan, and ends with the attribution line.
- [ ] **Step 4: Update the memory handoff note** with the PR numbers, the merge order, and the test account if it was kept.
