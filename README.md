# Seniorfy

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the application overview, data model, approval flow, and security boundaries.

Open this folder in VS Code and run `index.html` with Live Server. Internet access is required for Firebase.

Firestore rules are in `firestore.rules`. Deploy them to the configured project with:

```sh
firebase deploy --only firestore:rules --project seniorfy-21c94
```

The `users` collection contains private account data and remains owner-only. Connections reads approved public profiles from `profiles/{uid}`; a profile must have `verified: true` and `schoolId: "pilot_test"`. The account page creates and updates a minimal pending community profile; users may read their own profile to check approval status, but only an administrator should approve profiles for community access. Use fictional test profiles only; do not publish until school approval, verification and moderation are in place.

The school directory is a starter list, not verified exhaustive. Connections, chat and groups are not live. Contact details are intentionally omitted pending a school-approved project contact.
