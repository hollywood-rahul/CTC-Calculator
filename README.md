# Hollywood Laundry Service — Payroll & CTC Calculator
**Version 21 — confirmed PF OFF and accurate contribution display**

## Start
Open `index.html` in a modern browser after extracting the ZIP, or host the three application files at the root of GitHub Pages. The application is self-contained: no server, login, external libraries or internet connection is needed for calculations and individual PDF/Excel exports.

Live deployment: https://hollywood-rahul.github.io/CTC-Calculator/

## Working with the calculator
- Salary calculator and CTC calculator support gross, Basic Pay, target take-home, monthly CTC and annual CTC.
- New employee profiles use Basic Pay plus genuine HRA. A selected wage rate is a minimum, not a fixed Basic: the model increases Basic for its conservative 50% wage test with employer PF and a bonus reserve. This is a planning buffer, not a claim that the exact Basic is legally prescribed. Only Basic Pay and genuine HRA are editable. Older profiles require confirmation of agreed prospective terms before creating new payroll; historical payroll snapshots and actual historical allowances are retained. No legacy allowance settings are exposed. Annual leave days are adjustable; the leave provision uses gross salary divided by 26, multiplied by the entered days.
- PF has visible ON (capped), ON (full eligible wages), and OFF (verified exclusion only) options. PF OFF is available only where modelled eligible wages exceed the applicable ceiling and the profile has no recorded prior PF coverage. Selecting PF OFF prompts a single eligibility confirmation. Cancel or an ineligible salary returns the selector to PF ON; when verified OFF, the contribution rows are omitted from the active CTC and individual reports. Verify the joining-wage and membership records before confirming; the model keeps contributions on if the exclusion fails validation. Selection is stored in the existing employee profile without changing the payroll storage key.
- Agency fee is optional: select no agency, percentage of gross cash earnings, or a fixed monthly rupee fee. The fixed fee does not pro-rate for attendance. Agency fee, configured unrecoverable GST and additional company costs are separate from employee CTC. Verify GST against the actual invoice.
- Set the agency fee in the salary/CTC calculator or employee profile. When clicking PDF, Excel or Print, choose whether the report includes gratuity and agency cost. These report-only choices do not modify the saved employee or payroll record. Gratuity and agency items are entirely omitted when unchecked; totals are recalculated. Removing a provision from a report does not waive legal entitlement.
- Direct PDF exports use a single physical A4 page, with employee name, code and month in the filename. Excel supports salary/CTC and individual monthly payroll reports. Browser Print uses the print stylesheet; browser/printer settings may affect pagination and filename.
- Monthly register outputs offer report inclusion choices for gratuity (where recorded) and agency costs.
- Use Employees to add, edit, run payroll or permanently delete employee profiles. Historical payroll records can be retained separately or permanently deleted after confirmation.
- Download backups in Settings regularly. The browser storage key is unchanged. If saved data is unreadable, the original stored bytes can be downloaded as a recovery file; an outdated tab cannot overwrite a changed browser register. Fresh browsers show an empty employee list rather than sample payroll. Restoring replaces local browser data.

## Deployment
Upload `index.html`, `app.js`, `styles.css` and this README into the root of the repository. Commit to `main` and configure GitHub Pages: Settings > Pages > Deploy from a branch > main > / (root). Do not upload employee data or backup files.

## Privacy and limitations
This static application stores employee information in the current browser's local storage. It is not an authenticated, encrypted, multi-user payroll system. Do not enter confidential employee data on public or shared devices, and do not commit payroll backups to GitHub. Local browser records do not automatically sync across devices. Back up before migrating hosts.

Statutory rates and assumptions are editable in Settings and must be verified against applicable law, effective dates, eligibility, minimum wages, employer coverage, employee history and invoices before actual payroll or statutory filing. The app is a planning and payroll record tool, not a legal compliance guarantee.

## Verification
Regression tests cover statutory calculation behavior, salary modes, allowance and leave calculations, backup compatibility, employee deletion, agency fee modes and GST, report options, and actual one-page direct PDF and Excel generation with synthetic data.
