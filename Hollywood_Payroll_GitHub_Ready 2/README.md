# Hollywood Laundry Payroll — GitHub Pages edition

Static web application. Original calculation engine, exports, backup format and payroll screens retained. No Python server required. Opens on salary calculator by default. Sample employee is fictional as labeled in original.

## Publish
1. Create a new GitHub repository named `hollywood-payroll` (public for free GitHub Pages hosting).
2. Extract this ZIP and upload all files at the repository root, not inside another folder. Commit to `main`.
3. Open Settings > Pages > Build and deployment > Deploy from a branch. Choose `main` and `/ (root)`, then Save.
4. Once deployed, open `https://YOUR-USERNAME.github.io/hollywood-payroll/`.

## Data and privacy
This is a public calculator and single-browser workspace, not a secure multi-user payroll system. Do not upload backups or actual employee data to GitHub. Browser storage is not encrypted by this app, and is shared by pages on the same origin. Use fictional data on public/shared devices. For real payroll, use an authenticated private deployment with a database and access controls. Export backups from the old app and restore only in a trusted private workspace. No automatic cross-device sync.

## Verification
JavaScript syntax checked with Node. Full browser and statutory compliance testing not performed. Original rates and calculation assumptions preserved; verify with payroll professional before use.

## Future architecture
Private repository, authenticated frontend, server-side payroll validation, PostgreSQL database, organization/branch scoped authorization, audit trail, approval and payroll locking, encrypted backups. These are not implemented in this static edition.
