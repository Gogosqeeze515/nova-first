# NOVA Owner Accounts — QA Findings

**Date:** 2026-12-30  
**Target:** `main` branch, `index.html` blob `d9a23f34917172a6698619bd63251075a28b0af4`  
**Scope:** Static frontend checks and read-only Cloudflare D1 state inspection. This was not a live browser or end-to-end API test.

## Summary

**Owner-account loading is not yet verified end to end.** The strongest confirmed blocker is that the production account database has no users and no owner account. The one-time owner setup record is still present, so initial owner setup has not completed.

## Checks performed

| Check | Result | Evidence |
|---|---|---|
| Inline JavaScript syntax | PASS | The single inline script compiled with no syntax error. |
| Duplicate HTML IDs | PASS | No duplicate IDs found. |
| Literal `getElementById` references | PASS | No referenced IDs were missing from the HTML. |
| Owner setup UI | PASS | Owner mode, setup-code field, and password-confirmation field exist. |
| Owner setup request wiring | PASS | Owner mode submits to `POST /auth/setup` with `username`, `password`, and `setup_code`. |
| Owner account list request | PASS (static) | `loadAdminUsers()` calls `POST /admin/users`. |
| Owner-only UI gate | PASS (static) | The owner panel is hidden unless the stored account role is `owner`. |
| Manual refresh wiring | PASS (static) | REFRESH is wired to `loadAdminUsers()`. |
| Database owner state | BLOCKED | D1 query returned 0 users, 0 owners, and 1 remaining owner setup-code record. |

## Confirmed findings

1. **No owner account currently exists in D1.** The database returned `users=0` and `owners=0`.
2. **Initial owner setup remains available.** The database still contains the `owner_setup_hash` record. This establishes that the one-time setup code has not been consumed; it does not prove that the code currently held by the user is correct.
3. **The owner list is only loaded after successful owner authentication.** The frontend first calls `/auth/me`; only an account with role `owner` proceeds to `loadAdminUsers()`.
4. **The account-list loader displays backend errors in the list area.** A failed `/admin/users` request is caught and its error message is shown in the owner panel.

## Not tested

- Actual iPhone Safari/ChatGPT in-app browser interaction.
- Live GitHub Pages deployment rendering.
- Live requests to `/auth/setup`, `/auth/login`, `/auth/me`, or `/admin/users`.
- CORS/preflight behaviour from the published site.
- Successful owner creation, sign-in, account-list rendering, ban, or unban.
- Worker runtime syntax and live D1 binding behaviour.

The available inspection path could read the repository source and D1 state, but did not provide a successful live request to the Worker endpoint. Therefore, no end-to-end pass is claimed.

## Next verification sequence

1. Complete OWNER SETUP once, using the valid one-time setup code and a new password.
2. Confirm that D1 then contains exactly one owner record.
3. Sign in and inspect the network response from `POST /auth/me`.
4. Inspect `POST /admin/users`: expect HTTP 200 and a `users` array (empty is valid until regular accounts register).
5. Register a separate test user and confirm it appears after REFRESH.
6. Verify ban/unban against that test user only.

## Conclusion

The frontend's owner setup and account-list wiring passes basic static checks. The current database state explains why an owner account cannot yet load: **there is no owner account to authenticate as**. The remaining question is whether the owner setup request succeeds in the live browser. That requires a real end-to-end test; it has not been established by this QA pass.
