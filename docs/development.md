# Local development

## Prerequisites

- PHP 8.5 with the extensions required by `composer.json` and the application
  (including PDO for MariaDB/MySQL), plus Composer.
- Node.js and npm for the Vite frontend (`Dockerfile` builds with Node.js 26).
- An isolated MariaDB/MySQL database for development. Do not point local scripts
  or tests at a production database.

The root `docker-compose.yaml` is specific to one developer's machine (including
a Windows certificate mount and `docker-env`), so it is not a ready-made local
stack for other machines. You can instead run the application directly with your
own database, or adapt a private Compose configuration to your environment.

## Setup

1. Run `composer install` and `npm ci` in the repository root.
2. Copy `.env.example` to `.env`. Replace its placeholder database credentials,
   external URL and **dummy** `APP_KEY` with local values. For local work set
   `APP_ENV=local`, `APP_DEBUG=true`, and an appropriate `APP_URL` (for example
   `http://localhost:8010`). Keep `.env` out of version control.
3. Generate an application key with `php artisan key:generate` and run
   `php artisan migrate` against the isolated database.
4. Start the server with `npm run dev:app` and Vite with `npm run dev:frontend`
   in separate terminals. Alternatively, `npm run dev` also starts a queue worker
   for the `high`, `default`, and `low` queues. The server script uses port 8010.

Use `npm run build` to build production frontend assets. Run the scheduler
locally with `php artisan schedule:run` when testing scheduled tasks.

For the personal dashboard, cover that only To-do is shown initially, other
tabs appear only after their content loads, and tabs with no content are omitted;
also cover empty summaries, one separate request per section, concurrent
section requests (including slow and failed requests), early availability of
completed tabs, retries limited to failed sections, users with only objectives,
only department metrics, only company-wide metrics with `processmetrics.read`,
no metric permission, and owned versus other/replaced risks. Verify the header
request indicator advances as requests finish, failures appear in a popup with
retry, and aborted AJAX requests are ignored, including when leaving or
reloading the page. Check that the first
available tab is selected without overriding the user's selection when the
process chart finishes loading. Check metric chart cards against the main
dashboard layout, including quantitative reports, latest
20 report ordering, non-quantitative comments and metrics with no reports.
Objective progress should use each linked metric's latest report without
per-objective or per-metric follow-up queries.
Cover overdue/today/one-month activity boundaries, completed items, all previous
personal status groups and their links, archived goals/metrics, risk levels and
matrix counts, and that each matrix cell opens the personal risk register
filtered by its mapped risk level with no separate risks tab and without
returning the underlying risk list in the response. Check HTTP
failures, retries and rapid process/tab switching,
published versus draft charts, subprocess links, object descriptions, documents,
external links, details and fullscreen. Check process chart mouse/touch panning,
wheel and button zoom, fit-to-view, and keyboard navigation. Check short and
long process descriptions, expanding and collapsing them, and switching
processes. Verify own-user-only
access to the dashboard action, process module/record policies, GET-only actions,
and the home view with the app entry imported from the npm package in the
Composer consumer.
The shared `components/request-progress` indicator tracks browser `fetch` and
XMLHttpRequest calls started after the package app entry is loaded, including
Axios and jQuery. GET, HEAD and OPTIONS show “Reading”; other methods show
“Saving”, which describes the HTTP method rather than a successful save.
Concurrent writes take precedence over reads. Progress counts completed
requests in the current group, not bytes or requests that have not yet started;
fetch completes for this purpose when its response is available. Requests made
outside these browser APIs, or before the tracker is installed, are not tracked.
The existing jQuery spinner and blocking overlay remain in place.
In the separate consumer regression project, check concurrent reads and writes,
additional requests started while others are pending, failures, cancellation,
rapid sequential requests, mobile layout, reduced motion and keyboard/screen
reader status. Verify Axios, fetch, jQuery and the npm package entry, including
the header indicator while the blocking overlay is visible.
For the reusable `components/todo-list` npm entry, verify standalone styles,
category quantities, filtering with mouse and keyboard, long titles, missing
links, empty data and replacement of a selected category. Cover yesterday,
today, tomorrow, the seven-day boundary, leap days, invalid dates and daylight
saving boundaries. Check mobile overflow and scrolling, visible focus, accessible
open-link labels, and that opening an item navigates without marking it complete.
Verify secondary context badges with and without `subUrl`, missing `subName`,
long names and independent task/context links; check project and control targets.
Dashboard cards must show unknown values before loading or on errors, and count
only personal objectives and the loaded to-do quantities.

## Tailwind theme

The shared Tailwind theme is configured in `tailwind.config.ts` and
`../resources/css/tailwind.css`. After changing the theme or Tailwind classes,
run `npm run build:css` to regenerate the stylesheet imported by the table and
authentication components. The semantic colors, including primary, background,
foreground and border, apply to both. The muted text color is slightly darker than
the brand reference to maintain contrast on the light background.

The theme also defines `brand-navy`, `brand-navy-deep`, `brand-navy-ink`,
`brand-teal`, `brand-teal-soft`, `brand-teal-dark`, `on-navy` and
`on-navy-muted` colors, `bg-brand` and `bg-teal` gradients, `shadow-card`, and
the `font-brand` and `font-heading` font stacks. The named fonts Instrument Sans
and Quicksand are provided by the `@fontsource-variable` npm dependencies and
loaded from the generated stylesheet. These stacks fall back to system fonts if
the font assets cannot be loaded. The generated stylesheet includes classes found in this
repository's configured content paths; host-specific classes require a build
that also scans the host's sources.

In the separate consumer regression project, check the table, dialogs, primary
actions and authentication screens on light backgrounds, including focus and
hover states and the generated stylesheet when used from the npm package.
For project deep links, verify `/app/projects?project=<id>&tab=activities`
selects the project and opens its Activities tab, while meeting mention links
continue to open the corresponding meeting.
For project tables, check both view modes, searching, sorting, pagination,
CSV export and empty states in the project overview, activities, recurring
activities, meetings, files and participants. In the project table filter dialog,
check responsible-user selection (including the current user), the default
non-archived filter, archived and all projects, and clearing filters. Check
these after creating, archiving, unarchiving or changing records, and check
completed-activity filters.
For the project list, verify search, responsible-user and archive filters, and
page changes are sent to the CRUD API with the selected `per_page` and `page`;
confirm the separate header project selector is gone and the project detail
header returns to the list. The table should not request risk-level data or show
a risk-level column; risk assessment lookups should load only after opening a
project. The full project collection should load only when the Gantt or
year-wheel overview is selected.
For local and API-backed tables, verify single and multi-value default filters,
URL overrides, clearing filters, remounting and CSV exports.
While a table loads, check that its loading text and surrounding spinner are
centered over populated and empty views, including with reduced motion enabled.
Create, edit and delete projects through the table's standard dialogs in every
view; verify required fields, default responsible user and start date,
project-type options, API validation failures, and that failed saves leave the
dialog open. Verify the responsible user is included as a writable project
participant and that editing offers only current participants as responsible.
Check archive and unarchive actions, deletion only when allowed, and row actions
for responsible users, writable and read-only participants, and superadmins.
Run the participant backfill migration on
an isolated database and verify existing responsible users are writable
participants afterward.
Open projects and meetings, download files, and exercise activity, recurrence
and file actions with writable, read-only and archived projects. Verify that
participant CRUD uses the standard table dialogs, immediately persists each
add/edit/delete, and does not offer update or delete actions for the responsible
user. Verify the responsible user cannot be made read-only or removed through
the participant API, and that a non-participant cannot be assigned as responsible
through the project API.
In the consumer project, migrate permissions consumers from `pages` to `models`
and `modules`; check missing models, host policy overrides, separate users and
tokens, request-dependent policies, database changes and reloading the app.
For activities and recurring activities, create, edit and delete through the
table dialogs in both available views. Check default values, validation and API
failures, linked risks, completion/reopening, work-package restrictions and
row-level permissions. Confirm saving a table row refreshes its data without
replacing the project detail view with a full-page loading state. Confirm
recurrence deletion keeps existing activities,
and test daily, weekly, monthly and yearly form fields, including switching
frequency and selecting the last day of a month. Check that creation refreshes
the generated activity, that failed operations leave their dialog open, and
that these tables do not offer unsupported bulk operations.
Read-only tables must not offer bulk editing or deletion.
In both views, open projects using the table's row command. In master/detail
view, exercise the same row actions and activity details as in table view.
In master/detail view, filtering or
changing pages must not leave the details of an invisible record selected.
The project overview defaults to master/detail when opened. Verify that project
status icons are shown in the table module's views, including risk-warning and
archived statuses.
The project visualization defaults to "No overview"; the personal Gantt chart
and year wheel are shown only after selecting them.
Check that the project name column takes approximately 30% of the table width,
including on narrow screens where the table can scroll horizontally. Start date
and status should not be table columns; confirm start date remains available in
project forms and other views.
For project meetings, verify each agenda item has a save action, saving a new or
existing meeting keeps the editor open, repeated saves use the latest revision,
and success or failure is reported without closing the meeting.
Verify meeting PDF downloads include formatted agenda notes and linked
activities, work for permitted readers and are denied to users without meeting
access. Verify completed meetings can be deleted by project writers, deletion
also removes mentions, and deletion remains blocked for archived projects and
users without write access.
For project risks, search and open entries in each table view, then create,
edit, approve, reassess and delete as permitted. Verify the selected risk
matrix cell, probability/consequence labels, unassessed risks, linked activities
and retry after a partially failed save. Verify project risks no longer expose
control associations. From the treatment section, select several existing
editable activities and link them to a risk with the explicit action; verify
their other risk links remain unchanged and no empty-state message is shown.
Completed activities in the link selector must be visible but disabled and
must not be linkable. Approved risks must not offer activity linking or
creation, and the CRUD API must reject newly linking activities to them while
still allowing existing links to be preserved. Activities linked to approved
risks cannot be unlinked through activity editing or deleted until the risk is
reopened for reassessment; the interface must disable those removal options.
For an unassessed risk, verify a linked activity can be unlinked without
deleting it, or deleted from the project when the user has permission. Check
the approval action is at the bottom of the details and matches the table
action button size. Create a
treatment activity from a risk
and verify its bordered, icon-bearing button opens the activity form in a modal
and that the saved activity is linked to the risk and appears in project
activities. Check that risk action buttons use the table module's bordered,
icon-bearing style.
the overview matrix counts and colors as well. Check that risk details keep
readable widths in master/detail view and that approve/reassess actions are
shown in the assessment section, with the risk status shown there instead of
as a separate warning banner. Verify risk details are grouped into
Description, Assessment and Treatment, and that create/edit forms expose the
same three sections. Risk owner choices must be limited to project participants.
For the shared risk matrix, exercise non-square and empty axes, different axis
orders, headers, counts, selected cells, links and selection by keyboard.
Import it from the npm package and verify its styles without visiting projects.
For shared file management, test project and supplier/customer/agreement files,
including multiple uploads, retry, download, editing and deletion. Check project
description-only editing versus name editing for supported inventory objects,
per-file permissions, read-only and archived objects, errors and changing the
selected object while requests are in flight. Verify the npm import and styles
in the consumer app. The inventory pages have not yet migrated to the component.
Compliance evaluations use the shared button styles and Tabs component, and
import the generated utilities directly, including when the module is consumed
without first visiting a table page. Check the four-column summary and
right-aligned actions on desktop, stacked layout on mobile, status counts,
overview/program navigation and checklist actions. The app router uses
PageLoading during initial loading and route navigation; the evaluation module
also uses it while loading the creation/program catalog. Check that the blocking
dialog closes on both success and failure and that loading errors remain visible.
For multi-select fields, check that long option lists remain within the viewport
and can be scrolled with a mouse, touch and keyboard, including inside dialogs
and near viewport edges. Check selecting, deselecting and clearing options.
For shared React select fields, verify the search field filters matching options,
selection still updates controlled values and form submissions, and disabled
options remain unavailable.
For shared table textarea fields, verify entered line breaks remain visible in
table cells and item details, while long lines wrap within the available width.
For the document library, verify that `/app/documentlibrary` lists documents
through CRUD for readers, assigned responsible users and users with
broader document permissions, and verify search by both name and description.
Opening a document should navigate to the dedicated editor page
`/app/documentlibrary/{documentId}` without rendering the library table, and a
direct URL to that page should load the document and its versions. The library
table should not query `DocumentVersion`; verify a pending approval is shown in
the document status and is handled in the editor.
The back action should return to the list and clear editor/action errors that
are no longer relevant. Exercise internal-document creation,
file upload and replacement through the shared table create/edit dialogs,
metadata editing and deletion. Confirm the
document-type selector shows a required file field
only for uploaded files, and switching back to internal document clears that
selection. Confirm that opening a published
document never creates a draft automatically; the explicit create-draft action
creates one copy of the latest published version and cannot create duplicates.
Verify that version metadata is loaded only after opening a document, and that
the editor does not offer another create-draft action when a draft exists.
Verify users authorized to update a document can create drafts, while readers and
approvers without update access cannot. Verify editor save, preview, finish,
approval, rejection, withdrawal of a pending approval request by the responsible
user, draft deletion and PDF download with permitted and denied users. Confirm
withdrawal returns the latest unfinished version to an editable draft, and that
approvers, approved versions and non-latest versions cannot be withdrawn.
Check document-version PDF output in Swedish and English, including headings,
formatted paragraphs, nested lists, checklists, draft/version metadata, author
and approver labels, and the localized footer.
In the consumer project, save documents with paragraph, header and list blocks,
including an empty draft, through the editor and CRUD API. Verify unsupported
block types and malformed block structures are rejected on save, including when
updating an existing version, and check how existing invalid versions are
corrected. Block-specific Editor.js data is not fully validated on save.
Verify changing the approver is saved with the draft and remains selected after
reloading the document. Verify unrelated versions remain inaccessible.
Also check compatibility redirects from the old library and editor URLs,
browser back/forward navigation, and
consumption of the app entry point from a Composer/npm host application.
For `/api/v1/systemroles`, verify unauthenticated requests are denied, all
authenticated users receive role option lists, `documentpublishers` includes
permission holders and superadmins, and `riskowners` reflects access groups
with risk levels; confirm these lists never authorize writes by themselves.
For reference lists, check the migrated document, administration, project,
compliance and child-risk options with ordinary users and administrators.
Cover denied and host-overridden policies, scope write authorization, disabled
users, empty and sorted results, and `none=null`, `none=0` and invalid values.
Verify that risk creators can list eligible risk owners without receiving the
full user list, that denying risk creation denies this variant, and that the
older risk-owner endpoints still work. Check refresh after mutations and use
from a Composer/npm host application.

For compliance evaluations, verify that requirement-source rows can be selected
from anywhere in the row, the checked state remains visible, and the edit dialog
does not leave excess blank space below its save button.
For compliance evaluations, also check newly generated requirements are
applicable and unevaluated, manually marking and unmarking "Ej tillämplig",
expandable descriptions with line breaks, and source-level checklist descriptions
that include the applicability assessment and source requirements above the
assessment controls, including each requirement's description, applicability,
governance description and associated control names. For requirement-level
checklists, verify expandable descriptions include the requirement description,
applicability, governance description and names of associated controls. Also
check multiline participants, centered observation dialogs, and program rows
limited to planned scope objects plus "Hela verksamheten" when evaluations have
no scope.
Deleting an evaluation must require confirmation; canceling preserves it, while
confirming deletes it and reports any errors.
Verify that program coverage uses all applicable requirement sources in the
system as its denominator and shows covered and uncovered source counts for the
active filters. The program matrix should still show requirement sources against scope objects
and contain only sources used by evaluations. Opening the program may load
requirement-source IDs and applicability status, but must not request the full
requirement-source catalog. Creating or editing an evaluation must load the
requirement sources, including after visiting the program, without fetching the
requirement catalog. Opening the checklist must still show requirement details,
including on source-level items, while its requirement-catalog request is filtered
to the requirement sources linked to the opened evaluation.
Verify that evaluations without a selected scope appear under "Hela
verksamheten" in both the annual plan and coverage matrix, and that planning
from that row creates an evaluation without assigning a scope object.
Check the timeline with evaluations in different years and the same quarter:
each appears under its own year and quarter, only quarters from the first to
the last evaluation are shown, intervening quarters remain visible, and the
columns scroll horizontally. Check year, status, scope and
gap filters, empty results, and top-aligned content in rows of different heights.
Check that overview, program, checklist, findings and selection controls use
"kravkälla" and "krav" for sources and requirements, including singular and
plural counts, empty states, search prompts and accessible labels.
Check the evaluation module in English and Swedish, including validation and
API errors, accessible labels, dynamic counts, notifications and timeline
labels. When creating an evaluation, verify that a 422 response with a message
from the initial create request is shown in the form, entered values are retained,
and retrying works. Also check errors during checklist generation and scope
creation, including cleanup failures. In a consuming application, verify the package's JavaScript translations
are loaded and host JSON translations override package translations. The bundled
sample catalog and sample evaluations represent Swedish source data rather than
interface labels; real requirement sources and evaluation content must remain
unchanged when the interface language changes.
Also check editing basic evaluation details, completing and archiving an
evaluation, restoring it from the archive, and regeneration being rejected
after work begins. Exercise all risk context categories and verify that an
observation can only reference an object in its evaluation; the associated
object should be retained when closing the evaluation. Check the report for
both source-level and requirement-level checklists, multiline text, escaped
input, and report-only printing. Run the migration on an isolated database and
verify the package from a consuming application; changing an already-run
migration does not apply its new columns automatically.
Authentication uses its own Tailwind class definitions rather than importing
table styles. Also check password and SSO login, password reset, two-factor
authentication and MFA enrollment, including checkbox and disabled states.
For user preferences, also test weekday changes (including no selected days),
send-now and notification-channel CRUD; optional and mandatory MFA setup,
replacement and removal; old-code and recovery-code verification; cancellation,
expiry, rate limits and trusted-device visibility. Test direct Fortify routes
as well as Composer/npm host applications. The MFA storage migration adds
missing columns/table without replacing existing objects; its rollback does
not remove them, because they may predate the migration. Test it only against
an isolated database.

The standalone application's broadcast authorization route requires an
authenticated, enabled user who meets the configured MFA requirements.
Composer host applications that enable broadcasting must apply the same
middleware to their own broadcast route, for example by registering the
package's `BroadcastServiceProvider` instead of separately registering the
same route through `withBroadcasting` or `withRouting(channels: ...)`.
This protects authorization for private and presence channels; public
channels do not use the broadcast authorization route.
In the separate consumer regression project, check guest requests, enabled
and disabled users, MFA enforcement, and authorization for the intended
channel, with and without route caching.

## Verification and formatting

Test cases may be created and run locally in `tests/`, but must remain
untracked and must not be committed or force-added. Keep the directory's
contents ignored by Git. Shared regression testing takes place in a separate
project that consumes this application as its base through Composer and npm.
The local checks described below do not replace that regression suite.

Run `php tests\Feature\PasswordResetAccessTest.php` to check the registered password
reset routes for guests, regular users and system administrators with password
login enabled and disabled. This standalone regression check requires Composer
dependencies but does not access the database or send mail.

There is currently no PHPUnit configuration in the working repository.
Run `php tests\Feature\SwaggerDocumentationTest.php` to generate the Swagger
specification and check project participant payloads, ControlAction source fields,
read-only origin metadata and reporting guidance. This standalone check requires
Composer dependencies but does not load `.env` or access a database.

Verify other changes in an isolated development environment,
including the workflows you changed, and document the verification in your
pull request. Use `vendor/bin/pint` for PHP formatting. When using local automated
tests, report their prerequisites, commands and results without committing the
test files. For package integration changes, also verify the affected behavior
in a consuming application; report explicitly if that verification was not run.

See [Contributing](../CONTRIBUTING.md) for expectations when changing behavior
and [Architecture](architecture.md) for the main entry points.

For recurring project activities, verify completing an instance immediately
creates one unfinished instance for the next scheduled date, and creating a
recurrence immediately creates its first instance. Completing that instance
continues the series. Cover daily, weekly, monthly and yearly schedules,
including month-end dates, and verify yearly activities appear in the selected
month of the annual wheel and that activities within each month are ordered by
their scheduled date. Confirm the daily scheduler still creates a due instance
when the previous unfinished instance was deleted, and does not create a
duplicate when an active instance already exists.
