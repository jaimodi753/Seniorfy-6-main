# Seniorfy Architecture

## Purpose and current scope

Seniorfy is a browser-based student community concept intended to help students explore schools and make approved peer connections. The current repository is a static, multi-page front end. Firebase Authentication and Cloud Firestore provide account identity and data storage; there is no application server or build pipeline.

Implemented today:

- Public landing page and a local Delaware school directory.
- Email/password account registration and login.
- Private account profiles and a separate, minimal community profile.
- An approval-gated connections directory with follow requests and counts.

Not implemented as live features:

- Messaging (the Chat page is informational only).
- An in-app administrator/verification console.
- A reports submission interface (rules exist, but no client workflow is present).

## System context

```mermaid
flowchart LR
    Visitor[Student in browser]
    Admin[Administrator in Firebase Console]
    Site[Static HTML, CSS, JavaScript]
    Auth[Firebase Authentication]
    Store[(Cloud Firestore)]

    Visitor --> Site
    Site <--> Auth
    Site <--> Store
    Admin -->|Approve eligible profiles| Store
```

The browser loads individual HTML pages and their JavaScript directly. Firebase's JavaScript SDK v11.10.0 is imported from Google's hosted CDN. The application uses the default Firestore database in the `seniorfy-21c94` Firebase project.

## Front-end components

| Page or module | Responsibility |
| --- | --- |
| `index.html` | Public landing page and project introduction. |
| `account.html` + `firebase.js` | Registration, login, profile editing, private profile persistence, pending community-profile synchronization, and connection counts. Auth state is persisted in the browser. |
| `connections.html` + `connections.js` | Approved-profile discovery, username search, follower/following/request tabs, follow requests, accept/decline actions, and counts. |
| `schools.html` + `schools.js` | Search and display a local starter list of schools; it does not query Firebase. |
| `chat.html` | Placeholder page; messaging is not available. |
| `navigation.js` | Shared scroll-progress indicator. |
| `style.css` | Shared page styling and responsive presentation. |

Firebase configuration is currently duplicated in `firebase.js` and `connections.js`. Keep both configurations consistent if project settings change.

## Firebase data model

Document IDs for user-owned records are the Firebase Authentication UID.

### `users/{uid}` — private account profile

Written by the account page and readable/writable only by its owner under the current rules. It contains account information such as `uid`, `email`, `username`, `grade`, `school`, `bio`, and timestamps. Do not expose this collection for community discovery.

### `profiles/{uid}` — limited community profile

This is the separate, minimal profile used by Connections. The account page creates a pending record and syncs allowed fields such as `username`, `schoolId`, and `grade`. It excludes email and biography.

Typical fields include:

| Field | Purpose |
| --- | --- |
| `username`, `grade` | Values displayed in the connections directory. |
| `schoolId` | School value while pending; currently also used as the test-cohort gate (`pilot_test`) after approval. |
| `verified` | Boolean approval flag. New profiles start as `false`; clients cannot change it to `true`. |
| `mentor` | Indicates a mentor profile. |
| `status` | Starts as `pending`; current discovery checks `verified` and `schoolId`, not this field. |
| `createdAt` | Profile creation timestamp. |

**Approval flow:** a user completes their account profile, which creates or updates a pending community profile. An administrator reviews the account and approves eligible test profiles through a trusted administrative process (currently Firebase Console). Connections includes only profiles with `verified: true` and `schoolId: "pilot_test"`. Completing the account form does not equal approval.

> **Modeling note:** `schoolId` currently serves both as the selected school and as the `pilot_test` cohort marker. These are different concepts. Before expanding beyond the pilot, consider separating them into fields such as `schoolName`/`schoolId` and `cohortId`.

### `connections/{senderUid}_{recipientUid}` — follow relationship

Contains `senderId`, `recipientId`, `status` (`pending` or `accepted`), and `createdAt`. The deterministic document ID prevents duplicate requests in the same direction. Followers, following, and requests are derived from these records; accepted relationships determine the displayed counts.

### `reports/{reportId}` — rules-protected future capability

The Firestore rules permit approved users to create constrained reports. The current front end does not expose a report form or read reports.

## Main data flows

### Account onboarding

1. The account page creates a Firebase Authentication account or signs in an existing user.
2. Private account data is read from or written to `users/{uid}`.
3. The app creates `profiles/{uid}` as pending and synchronizes the permitted username, school, and grade fields.
4. An administrator approves eligible profiles. The browser never grants approval.

### Discovering and connecting

1. Connections reads the signed-in user's own profile to determine approval state.
2. If approved, it listens for profiles matching `verified == true` and `schoolId == "pilot_test"`, then excludes the current user.
3. It listens to connection documents where the signed-in user is sender or recipient.
4. A follow action creates a pending connection. The recipient can accept it; either participant can remove it.
5. Search and tab filtering happen in the browser over the loaded approved profiles and connection records.

## Security boundaries

The rules in `firestore.rules` are the data-access boundary; hiding UI elements is not authorization.

- `users`: owner-only reads and writes; no deletes.
- `profiles`: a user may read their own profile and create/update only constrained pending fields. Approval fields are not user-writable. Approved community reads are restricted to approved profiles and approved testers.
- `connections`: reads are limited to participants; creation requires an approved sender and recipient; only the recipient can accept a pending request; deletion is limited to participants.
- `reports`: approved users may create constrained reports; reads, updates, and deletes are denied.
- Unmatched collections are denied by the catch-all rule.

Do not make `verified` client-writable or expose `users` to the community. If approval moves into the app, it needs a trusted admin authorization mechanism (for example, server-verified administrator claims), not a client-side flag.

## Local development and deployment

Serve the repository over HTTP (for example, VS Code Live Server); Firebase requires internet access. Firestore rules are configured through `firebase.json` and can be deployed with:

```sh
firebase deploy --only firestore:rules --project seniorfy-21c94
```

The school list is a starter directory and should be validated before relying on it. Use fictional test data until school approval, verification, moderation, and supervised communication plans are in place.

## Current constraints and follow-up decisions

- There is no automated identity/school verification or in-app admin approval workflow.
- The `pilot_test` approval gate and duplicated Firebase configuration are hard-coded.
- The school directory is static and not authoritative.
- Messaging and report submission are not implemented in the UI.
- There is no automated test suite or build step in the repository.
