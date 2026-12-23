# Architecture and settings

## Model validation

The package listens to `eloquent.saving: *` and validates a model's `toArray()`,
or its public `getModelValidationData()` when provided, with its public
`getValidationRules()` when that method exists. Validation-only data can include
required attributes without exposing them in serialized API responses. This also
applies to host models implementing `getValidationRules()`. These rules now run on saves for models
that previously declared them without invoking them; consumers must account for
the resulting validation errors. The model's existing attributes are included
when a PATCH updates only selected fields, subject to Eloquent's serialization
and visibility rules.

`Competence` and `Qualification` require a non-empty name when saved, including
on creation; their uniqueness checks apply within their respective tables. A
PATCH may omit the name because the loaded model retains its current value.
Optional fields with database defaults or nullable values may still use
`sometimes`; it does not make an otherwise optional validation rule required.

Model-specific saving hooks run before the wildcard listener and may provide
additional checks or validation data. Some still validate the same rules locally;
do not remove those checks without verifying their ordering and input. A listener
that returns a non-null result stops subsequent saving listeners, and `creating`
hooks run after `saving`. Query-builder updates and saves without model events
do not run this validation.

Required descriptions, dates, associations and file metadata are checked on
model saves. This includes project owners, process and risk departments,
and activity due dates, even where an older database
schema or existing record permits null or empty values. Such records must be
corrected before a later save. Internal documents may have an empty filename
and zero content length. Internal-document metadata is set
before validation. BPMN identifiers and password hashes are validation inputs,
not new serialized API fields. The project list requires an owner.

Pivot `sync`, direct query-builder writes and buffered activity-log inserts can
bypass model events; model rules do not validate those writes. In particular,
custom property values written by `HasCustomProperties` use the query builder.
Sanctum may also write its own token model rather than the package's API model.

In the consumer regression project, exercise create and PATCH for models with
and without local validation, missing and invalid required fields, defaulted
project start dates, agenda templates, generated fields, host models, and
existing records whose values do not satisfy the newly enforced rules.
Also check missing, null, empty and duplicate competence and qualification
names, unrelated-field PATCH requests, and a competence and qualification
sharing the same name.
Also cover generated document metadata and empty files,
process activity BPMN identifiers, project-owner selection, historical empty
descriptions and missing dates, risk-level settings, generated user passwords,
and paths that bypass model events.

## Model hooks

Models expose named hooks at intentional extension points through the shared
`HookRegistry`. Register callbacks from a service provider using the model class
and method as the hook name. A `before` callback receives the method's
arguments. An `after` callback receives the current result followed by those
arguments and must return the result to pass to the next callback. Both phases
run in priority order (lower number first); callbacks with equal priority retain
registration order. The default priority is `1000`, and exceptions propagate to
the caller.

```php
use Ledningssystemet\Ledningssystemet\Models\Project;
use Ledningssystemet\Ledningssystemet\Models\ProjectRisk;
use Ledningssystemet\Ledningssystemet\Support\Hooks\HookRegistry;

$hooks = app(HookRegistry::class);
$hooks->before(Project::class . '::getItemsStatus', function ($department, $user, $personalOnly): void {
    // Runs before the model calculates collection status.
});
$hooks->after(Project::class . '::getItemsStatus', function (array $statuses, $department, $user, $personalOnly): array {
    $statuses[] = ['level' => 'info', 'count' => 1, 'text' => 'Custom status', 'url' => null];

    return $statuses;
}, priority: 500);
$hooks->after(ProjectRisk::class . '::getStatusAttribute', function (array $status, ProjectRisk $risk): array {
    $status['custom'] = true;

    return $status;
});
```

Each `getItemsStatus()` and `getStatusAttribute()` implementation invokes the
shared hook wrapper around its existing logic. `getItemsStatus` callbacks
receive the department, user and `personalOnly` arguments; status accessor
callbacks receive the model instance, and `after` callbacks also receive and
return the computed status. A model in an inheriting application can register
hooks under its own class name (for example,
`MyProject::class . '::getItemsStatus'`) and will receive that subclass as the
hook target. Unregistered hooks leave the original return value unchanged.
Unsupported phases raise `InvalidArgumentException`.

## Model authorization

Each package model has a corresponding policy under `app/Policies`, explicitly
mapped in `src/Providers/AuthServiceProvider.php`. The package entry point
registers this provider for both standalone and Composer installations.
Shared project policies remain reusable through model-specific subclasses.

Use `viewAny` and `create` with a model class, and `view`, `update` and `delete`
with a model instance. The former model-wide `index` gate has been removed;
there is no compatibility alias. Policies retain permission names, module
checks, ownership rules and delegation to related objects. New policies deny
unspecified actions, including restore and force-delete. Existing project
restore and force-delete decisions remain unchanged for ordinary users.
`ModelPolicy::before` grants superadmins access to defined model actions,
including project actions. There is no global superadmin Gate override;
unrelated host policies, undefined abilities and feature gates do not inherit
this bypass. Feature gates remain in `AppServiceProvider`.

The reference-list API additionally checks class-based `list`. Policies for
supported models define it explicitly and normally delegate to `viewAny`.
The filtered user risk-owner list instead checks permission to create a risk.
A model must explicitly provide `listModifier` to enable this API and select its
fields and row restrictions. Per-record `view` is not checked by the endpoint;
see the [reference-list contract](api.md#reference-lists) before widening
access or overriding a policy in a host.

Document publisher visibility and approver selection check
`hasAnyPermission(['documentpublisher.edit'])` directly. The former
`publishdocument` gate is removed; host consumers using it must use the direct
permission check as well.

`ModelPolicy` preserves the former update gate's exception for **declared**
`responsible_user_id` and `responsible_id` properties. It intentionally does not
turn Eloquent attributes into a new ownership bypass. It also shares validation
and resolution of referenced package objects.

Host applications can explicitly register replacement policies and Gate
overrides. An unrelated host model does not acquire package permissions simply
because its short class name matches; it needs its own policy. Laravel's normal
policy inheritance still applies to subclasses of package models.

**Migration boundary:** this policy refactoring does not update existing views,
controllers, routes, frontend or authorization calls in models. Old `index`
checks may deny access and class-based instance actions may raise argument
errors until a subsequent call-site migration. Do not treat this intermediate
state as a completed application-wide authorization migration.

Consumer regression coverage should compare permission and module combinations,
owners and non-owners, project participants and read-only participants, archived
records, document approval, process-linked assets and information types, linked
object delegation, guests, superadmins and host policy overrides. After migrating
call sites, also cover both CRUD APIs, related-resource queries, status and
notifications, Blade actions and `/api/v1/permissions`.

Ledningssystemet is a Laravel application (PHP 8.5, Laravel 13) with a Vite-built
frontend including React components. `src/LedningssystemetServiceProvider.php`
registers package services; `src/Providers/RouteServiceProvider.php` loads the
web and API routes from `routes/`. Backend models and authorization policies live
under `app/Models` and `app/Policies`; database changes live under
`database/migrations`. The API controllers are under `app/Http/Controllers/Api`.
Frontend components are under `resources/js/components`, including the shared
UI described in [ui.md](ui.md). The global React component registry uses
`React.lazy` so each component's code is loaded only when its matching element
or mount function is rendered.

The npm exports `@ledningssystemet/ledningssystemet/app` and
`@ledningssystemet/ledningssystemet/loadstyles` initialize the frontend and
load its styles for consuming applications. The app entry also registers the
editors and component registry and mounts UI extension slots on DOM ready.

## Personal dashboard

The home view mounts the lazy `user-dashboard` React application through the
shared component registry, also available to Composer/npm consumers through the
existing app entry. It uses shared `Tabs`, `TodoList`, `TableModule` and `RiskMatrix`.
The screenshot-inspired home presentation adds a local-date greeting, summary
cards and a compact to-do list with navigation links, not completion checkboxes.
Cards count dated overdue items, items due today through seven days ahead,
undated reminders and the percentage of personal objectives marked on target.
Counts include status row quantities; loading/failed sections show a dash, not
zero. No company-wide completion percentage or document acknowledgements are
inferred from the personal summary. The existing risk and process tabs retain
their content.
The tabs are To-do, Performance, My risks and Our processes.
Only To-do is shown while the dashboard initially loads. Each other tab appears
once its content is loaded, and tabs with no content are omitted. My risks is
omitted after loading when no current owned risks exist. The first available tab
is selected without overriding a subsequent user choice.

Each dashboard section uses a separate request to the authenticated user's CRUD
`dashboard` action with its own `section`. Requests run sequentially in tab order;
the next request starts only after the previous section has completed, including
failures. Each non-empty tab appears independently as its request finishes. A
progress bar at the top reflects completed sections; failures open a popup with
the error and a retry action. Aborted AJAX requests are ignored. Process chart
loading is part of the final section.
To-do retains the previous home page's personal status groups and unfinished
activities/control actions due before one month from today. The Performance tab
shows active process metrics linked to processes in the user's departments and
company-wide processes when the user has `processmetrics.read` or
`processmetrics.edit`. Metric policies and process module availability are
checked on the server, and process names are shown only when the process policy
allows them; each quantitative metric uses its latest 20 reports in the same
compact KPI card layout as the main dashboard. Objectives remain in the To-do
status overview and header summary. Risks use `riskowner_id`, exclude replaced
assessments and retain the risk matrix.
On the To-do tab, project activities, activities and control actions occupy 60%
of the content width in an unbounded, non-scrolling list. Goal status appears
above Inventory, Assess and mitigate, and Measure and improve in the remaining
40% at desktop widths.
The goal card includes active objectives with no department or with a department
that the user belongs to. Each goal shows a department badge or Company-wide.
Each linked process metric contributes equally. Values below the acceptable
threshold contribute 0%, exact acceptable values contribute 50%, exact target
values contribute 100%, and values between thresholds are interpolated.
The progress bar's filled width equals the objective total, while each metric
is a segment within that filled width proportional to that metric's progress.
A 0% metric is rendered as a dot.
Metric segments are ordered by descending progress.
Each metric segment retains its own status color: green at 100%, yellow
between 50% and below 100%, and orange below 50%.
Rows are ordered by due date oldest first, including while filtering by All or
a category. Project activities, activities and control actions have distinct
row, category and filter colors.

Our processes loads its initial published chart before showing the tab. It
honours `?process=<id>`, otherwise selects the latest start process or the first
available process. It retains department grouping, subprocess navigation,
object descriptions, document/external links, detail visibility and fullscreen.
The process description uses the shared expandable description component.
The chart supports mouse, touch and keyboard navigation, with controls to zoom
and fit it to the available view.
Only published BPMN is returned by the Process CRUD action; drafts stay private.
No new API routes or shared table/tab capabilities are introduced.

### Reusable to-do list

Import `TodoList`, `TodoListProps` and `TodoListItem` from
`@ledningssystemet/ledningssystemet/components/todo-list`. The component imports
its own scoped stylesheet and has no API, router or dashboard dependencies.
`types.ts` defines the contract, `dates.ts` handles local-calendar due dates,
`TodoListFilters.tsx` provides category filters, and `TodoListRow.tsx` renders
links and status badges. Category filters are ordinary pressed buttons, not
page tabs. Uncategorized items remain visible under All; a removed selected
category resets the effective filter to All.

```tsx
<TodoList
    title="Tasks"
    eyebrow="My work"
    items={[{
        id: 'review-1', title: 'Review process', description: 'Delivery',
        href: '/inventory/processes', dueDate: '2026-12-20',
        subName: 'Delivery', subUrl: '/app/projects?project=1',
        category: { id: 'reviews', label: 'Reviews' },
    }]}
/>
```

Items require unique IDs and titles; optional fields include description, href,
subName and subUrl. A non-empty subName appears in a secondary badge to the
right of the title; with subUrl it is a separate link, otherwise plain text.
A subUrl without subName renders no badge. Dashboard project/control context
uses these fields instead of concatenating context into the task name.
Other optional fields include
category, dueDate (`YYYY-MM-DD` or a date-prefixed timestamp), count and tone
(`info`, `warning`, `danger`). Omit href for a non-actionable reminder. Counts
default to one and represent quantities, not list row counts. Category filters
are derived from the items and can be hidden with `showFilters={false}`. The
optional `today` calendar date and `locale` support deterministic rendering and
number formatting. Invalid date strings remain visible rather than being
classified as overdue. `emptyMessage`, `className` and a header `action` slot
allow reuse without changing global table or tab components.

## Shared graph component

`GraphChart` in `resources/js/components/ui/GraphChart.tsx` provides reusable
React line and bubble charts, using Chart.js data and options. Import it from
`@ledningssystemet/ledningssystemet/components/ui` or the direct
`@ledningssystemet/ledningssystemet/components/ui/GraphChart` export. Its
`type`, `data` and optional `options` props follow Chart.js, with optional
`height`, `className` and `ariaLabel` presentation props. The legacy page
integration can mount it with `window.mountGraphChart(container, props)` and
unmount it with `window.unmountGraphChart(container)`.
The dashboard's System utilization tab presents each activity series in its
own KPI-style card (four for the organization view; findings and risks for a
department view) and uses the same card styling for its risk bubble charts.

```tsx
import { GraphChart } from '@ledningssystemet/ledningssystemet/components/ui';

<GraphChart
    type="line"
    height={180}
    data={{ labels: ['Jan', 'Feb'], datasets: [{ label: 'Reports', data: [2, 4] }] }}
/>;
```

The shared `ErrorPage` component lives in `resources/js/components/errorpage`
and is exported as `@ledningssystemet/ledningssystemet/components/errorpage`.
Pass `errorType`, `title`, `text`, `homeLabel` and `retryLabel` when rendering it.
`pageNotFound` selects the 404 map illustration; other error types (including
`pageLoadError`) select a warning illustration. The component does not interpret
router errors or translate text: each app supplies the appropriate type and
all translated text. The actions navigate to `/` and reload the current page.
In the consumer regression project, verify both illustrations, supplied texts,
mobile layout, and both actions in each app.

Server-rendered HTTP errors use the self-contained `errors::minimal` and
`errors::layout` Blade views, with the same 404 and warning illustrations.
They retain the status-specific message and code, and offer home and retry
links without requiring frontend assets or JavaScript. The package appends its
view path to Laravel's error view search paths; host error views take priority.
In the consumer regression project, check 404, 403, 419, 500 and 503 responses,
translations, mobile layout, both links and host-provided error view overrides.

## React application pages

`/app/projects`, `/app/ghgcalculator`, `/app/compliance-evaluations` and
`/app/documentlibrary` share `resources/views/app.blade.php`,
which retains the existing header, sidebar and extension slots and mounts
`<app-router>`. The component registry loads the React Router entry lazily;
each route then loads its page module lazily. Links between these two pages
use client navigation, including sidebar links, while links outside the app
continue to use normal browser navigation. Browser back/forward is supported.

The compliance evaluation page uses the shared table and UI components and the
CRUD API. `/app/compliance-evaluations/{id}` opens the checklist; the former
`/assessment/evaluations` and `/assessment/evaluate/{id}` URLs redirect while
retaining query parameters. The overview groups unfinished evaluations by
start date into ongoing (today or earlier) and planned (future); finished
evaluations appear separately, with archived evaluations hidden by default and
an option to show them. The checklist preserves source and requirement
notes, assessment state, findings, reports and finish/reopen/archive actions.
Evaluation scope is optional; evaluations may be created without scope objects.
Existing scope objects can be cleared unless findings depend on them.
Bulk approval processes every unevaluated requirement in the selected source,
preserves its existing note and reports individual failures. Reference options
are loaded through CRUD, and the finding module flag and creation capabilities
come from the existing permissions response. Permission changes still require
an app reload.

The document library uses `/app/documentlibrary` for the shared table module
and `/app/documentlibrary/{documentId}` as a dedicated document editor page;
the latter can also be opened directly by URL. The library uses the CRUD API for
`LibraryDocument` and `DocumentVersion`, including the table's built-in create
and edit dialogs. The shared table `FileInput` and CRUD helper handle multipart
file uploads, so file creation and replacement do not need a page-specific form.
Its editor, preview, finish, approval, rejection and draft deletion are driven
by the document-library React app using Editor.js directly, document-version
CRUD and custom actions; it does not depend on the legacy jQuery document-editor
plugin. The old document-library and editor Blade views have been removed;
their URLs redirect to the React app. Creating a follow-up draft is explicit:
`LibraryDocument::createDraftVersion` copies the latest published version and
refuses to create a second draft. The editor obtains
document-publisher choices from the authenticated
`/api/v1/systemroles` endpoint; the endpoint also exposes risk-owner choices for
other frontend forms. Both role lists are presentation data, not authorization.
The app does not use a document-specific web route for listing, loading,
editing or version creation.

The React implementation is split by responsibility under
`resources/js/apps/documentlibrary`: `DocumentLibrary.tsx` owns route-level
state and page composition; `documentTableConfig.ts` defines the shared table
configuration; `DocumentEditorPanel.tsx` and `useDocumentEditor.ts` handle the
editor UI and Editor.js lifecycle; `PendingApprovals.tsx` renders review items;
and `api.ts` and `types.ts` hold CRUD helpers and shared domain types. The
`index.tsx` entry point re-exports the page for the app router.

The projects page keeps selection, loading and shared state in
`resources/js/apps/projects/index.tsx`; `ProjectListView.tsx` owns the project
list and visualizations, while `ProjectDetailView.tsx` composes the selected
project's tabs. Each project tab is implemented in its own TSX file, with its
table configured directly through the shared `TableModule`.

Authenticated GET requests under `/app` receive the common application shell;
`/app` redirects to projects. The router fetches `/api/v1/permissions` once
when the app loads and reuses it for presentation and project creation controls
until the browser reloads the app. Changes to permissions may therefore not
appear in those controls until reload; the API still checks current permissions.
Sidebar links are shown based on permissions and module settings, but neither hiding links nor
access to the shell authorizes API operations. The existing API checks policies
for reads and writes. The generic GHG item API does not enforce the processes
module flag, so disabling that module hides the link but is not an API access
restriction. Unknown `/app` paths receive the shell with HTTP 200 and show a
not-found error in the router. The old `/projects` and
`/measure/ghgcalculator` routes redirect to the new URLs while retaining query
parameters; the latter retains its processes-module middleware. New meeting
mention links use `/app/projects`.

To add a page, register its lazy route module and any page-specific loader in
`resources/js/router/index.jsx`, include its URL in the client-navigation path
set, and ensure its API endpoints enforce the required permissions. Add any
presentation capabilities to the permissions endpoint as needed. No additional
Laravel route is needed. The existing npm `./app`
entry initializes this router through the component registry; consuming
applications must compile that entry and serve the package's new shared view,
not an old override of either replaced Blade view.

## System administration application

The system-administration pages share one React Router application mounted by
`<systemadmin-app>` in the existing authenticated master layout. The router and
its page modules live in `resources/js/pages/systemadmin`; `/systemadmin`
redirects to `/systemadmin/users`. Navigation between users, access groups,
settings, API tokens and API documentation is client-side, with browser
back/forward support. Sidebar links into these pages are intercepted by the
router, while unrelated links retain normal browser navigation.

The root route displays a translated blocking loading dialog through
`HydrateFallback` while the initial reference data and lazy page module load.
The same dialog appears during subsequent navigation and reference-data
refreshes, and closes when loading finishes.

Each page's authenticated Laravel view retains its page-level authorization
and uses `../resources/views/systemadmin.blade.php` to supply the same minimal
bootstrap: CSRF token, URLs, configuration, translated labels and only those
resources that have no CRUD model (permission options, external groups,
notification definitions and system settings). On entry and page-path navigation,
the root loader reads User, Department, Role, AccessGroup and RiskLevel options
from `/api/v1/list`, and CustomProperty metadata from `/api/v1/crud`; it no
longer fetches page HTML. The shared hydration provider owns these references
and initialization values. Static table configuration belongs to each JSX
page; table rows still use the CRUD API. All authorization stays on the server;
the app does not perform its own page/permission checks. Unknown client paths display
a not-found error. The other system-administration pages retain their Laravel
views and are not part of this migration.

Successful user and access-group mutations refresh dependent options and
references through existing TableModule events. User changes also refresh
user-dependent custom-property options. Settings changes update shared settings
from their existing save responses. Enabling staff loads role references before
publishing the new configuration; disabling staff removes them. API-token creation reloads its table after
the one-time token dialog closes, without reloading the application. Settings
and user actions also refresh affected data without a full browser reload.
Requests are serialized; a mutation invalidates an in-flight older snapshot.
Refreshes update configuration without remounting tables or clearing form drafts.
Failures after a successful write explicitly report that saving succeeded but
hydration failed, and offer retry. There is no polling or cross-tab real-time
sync; changes made outside this app (including risk levels and system settings) are picked up on
the next page-path navigation or reload. Bootstrap-only data, including
other configuration changed outside the app and sidebar permission presentation, stays
unchanged until a manual browser reload. The app does not try to recalculate
permissions when the current user's groups or rights change; backend checks
continue to enforce current permissions on every request.

Host applications overriding these five Blade views or the shared mount partial
must adopt the new bootstrap contract. The existing npm app entry and lazy page
modules remain the integration points. `SystemSettingsForm` keeps its standalone
reload behavior unless the app supplies its optional `onSaved` and
`onModuleChanged` callbacks. JSON settings writes return a success message;
normal form submissions still redirect with the existing flash status.
The local-user-management flag still controls the user form's creation/editing
presentation; it is configuration, not client-side authorization.

Consumer regression coverage should include direct loads and reloads for each
page, navigating between every page without reloading and checking each page's
configuration, shared references, active sidebar state, back/forward, authorization
failures, query/hash preservation, hydration failures/retry, token one-time
display and user notification/reassignment actions. Check user/group
create/update/delete propagation, custom-property options, Graph/staff settings,
server-side permission revocation, external risk-level changes on navigation, simultaneous
navigation/mutations and preservation of form drafts. Verify sidebar extension
slots, standalone settings callbacks, npm lazy chunks and package route
registration in a host application using Composer and npm.

Consumer regression coverage should include both Composer route registration
and npm lazy chunks, direct loads and reloads, sidebar navigation and active
state, a single permissions request across navigation and refreshed permissions
after a reload, back/forward, query/hash meeting links and legacy redirects, denied
permissions, disabled processes, expired sessions, loader/chunk failures and
accepting/cancelling navigation with unsaved meeting changes. The original
project and GHG workflows should remain unchanged.

## Shared page tabs

Import `Tabs` and its `TabItem`/`TabsProps` types from
`@ledningssystemet/ledningssystemet/components/tabs`. It uses the generated
Tailwind stylesheet, which is imported by the component, and no Bootstrap or
project-specific CSS. Each item has a unique `value`, translated `label`,
optional Lucide component in `icon`, optional `disabled` flag and optional
React `content`.

```tsx
import { Tabs } from '@ledningssystemet/ledningssystemet/components/tabs';
import { Settings, Users } from 'lucide-react';

<Tabs
  label="Administration"
  defaultValue="users"
  items={[
    { value: 'users', label: 'Users', icon: Users, content: <UsersPage /> },
    { value: 'settings', label: 'Settings', icon: Settings, content: <SettingsPage /> },
  ]}
/>
```

Use `value` and `onValueChange` for controlled navigation; the callback is a
request to change tabs, so a parent can first confirm unsaved edits. Without
`value`, `defaultValue` selects the initial tab (otherwise the first enabled
tab is used). The parent owns validity of controlled values and changes to the
item list. `className` customizes the outer container.

When any item provides `content`, Radix supplies linked tabs and panels with
manual keyboard activation: arrow keys move focus and Enter/Space selects.
Inactive panels unmount. With no `content`, the component renders page
navigation with native buttons and `aria-current`; the parent owns content
rendering. The project header uses this mode, preserving permission-dependent
tabs, selected-project state and its unsaved-meeting navigation confirmation.

Consumer regression coverage should include npm imports and generated styles,
Lucide icons, narrow-screen scrolling, disabled tabs, controlled and uncontrolled
selection, keyboard/focus behavior, panel unmounting and multiple instances.
For projects, also cover permission-dependent tabs, project selection and
accepting/cancelling the unsaved-meeting confirmation.

## Shared risk matrix and file management

`@ledningssystemet/ledningssystemet/components/ui` exports `RiskMatrix` and its
types. Pass ordered probability and consequence axes and cells keyed by their
IDs. Cells may provide a risk-level name and six-digit hex color (without `#`),
a count, or a link. `selected` marks an assessment; `onSelect` makes cells
buttons, while a cell's `href` takes precedence. Axis labels and row/column
headers can be toggled. The component does not fetch or calculate risk data.
Projects use it both for the overview distribution and an individual risk.
Existing Blade matrices remain separate until those pages migrate to React.

The same entry exports `FileManager`. Pass `objectType`, `objectId`, and
`writable`; set `editableName` when the underlying object allows renaming.
It combines the shared dropzone and table with the existing
`/api/v1/items/File` endpoints. The server remains responsible for authorization
and validation. Project files allow description changes only; other supported
objects may allow names to be changed. File actions use the file's individual
access flags as well as `writable`. Changes to the object or editing capabilities
reset the panel state.
The inventory pages still use their legacy file UI until they migrate.

The projects risk list uses the shared table for discovery and opens the
existing project-specific assessment editor separately. Generic risk-register
workflows, additional table capabilities and other risk pages still require
their own migration; the component does not change their API or policies.

## Table details and CSV export

The table module offers master-detail and table views. Legacy `viewModes.list`
configuration is ignored; a saved or default `list` view falls back to an
enabled view. At least one of the two remaining views must be enabled.

Use a column with `type: "person_name"` to show a person's name with an initials
avatar. Its value may be a name directly, or an ID resolved through the
column's `options`/`optionsFor` labels. In forms, this type remains a single
select, so ID-backed responsible-user fields keep their existing editing
behavior. Decorative initials are omitted from CSV exports.

Use `type: "status-badge"` for a string column to display its value as a
badge. Set `badgeColors` on the column to map exact values to `primary`,
`secondary`, `success`, `info`, `warning` or `danger`, for example
`badgeColors: { Archived: "secondary", Ongoing: "primary" }`. Unmapped values
use `secondary`; empty and null values are not displayed. The column uses a
text input when included in a form, and CSV export contains the value rather
than the badge styling. A custom column `render` takes precedence.

For a computed display value, a column can define `value: (item) => ...`.
This applies to API and local rows in tables, details, subtitles and CSV
exports, but does not change form values, filtering or sorting. Mark computed
keys not supplied by the API with `apiField: false` and list their dependencies
in `dataSource.fields`.

The separate consumer regression project should cover mapped and unmapped
values, empty values, computed API and local values, form editing, custom
renderers and CSV export in table and master-detail views, including npm
package consumption.

Filter configurations may specify `defaultValue` as a string for a single
filter or an array of strings for a multi-value filter. Defaults apply when
the table mounts, including to API requests and exports; URL filters override
defaults for the same key. Clearing manual filters removes selectable defaults
for the current table instance, and remounting applies them again.
Set a filter's `userSelectable` to `false` to hide it from the manual filter
dialog and its active-filter count. Its default and URL values still apply, and
clearing manual filters preserves it. This is a UI setting, not an access
control; a URL can still provide that filter's value.

`filterPresets` optionally defines named tabs with fixed filter combinations,
for example `[{ label: "Archived", filters: { archive_filter: "true" } }]`.
The first tab retains the usual manual filters and is labelled `All` by default;
`allTabLabel` can override its label. Each preset replaces the manual and URL
filters (including an ID filter), which are restored when returning to the
first tab. Preset tabs retain search and sorting, but do not expose manual
filter controls. Switching tabs resets pagination and selected rows; API tables
reload with the preset filters and CSV export uses the same query. Filter keys
must be allowed by `dataSource.allowedFilters` when that list is configured;
local data must contain matching fields. A preset temporarily disables row
reordering, so that its filtering and sorting remain available.

The project list retains its existing default of active projects on the first
tab and adds an archived-projects tab using `filter[archive_filter]=true`;
the archive filter is not manually selectable.
The separate consumer regression project should cover tab switching, manual
and URL filter restoration, search, sorting, pagination, CSV export and errors
for API and local tables, including hidden filters, clearing filters, and the
project archive and unarchive actions.

In the master-detail view, edit and delete actions appear above the details,
while configured `rowCommands` appear below all fields and detail
sections. Row commands are hidden when that item is edited inline. The table
view retains its existing combined row actions; custom field renderers are not
repositioned. Command visibility, badges and callbacks continue to apply.

The separate consumer regression project should cover master-detail and table
views, inline and popup editing, permission-dependent actions, hidden
commands, badges, command callbacks and server actions, and nested tables.
In table view, each row opens the shared details view in a dialog using the
ellipsis button. Editing, deletion and row commands remain available there,
subject to the same permissions and visibility rules as in master-detail view.
The details dialog closes before invoking a row-command callback, allowing
the callback to open its own dialog or navigate without a modal focus trap.

For locally supplied table data, create, update and delete event callbacks may
return promises; a rejected callback leaves the form or delete confirmation
open with an error. `externallyManagedData` leaves the rows to the caller to
refresh after successful operations, and `bulkActions: false` disables row
selection and bulk operations where those operations are not supported.
Project activities and recurring activities use these table dialogs with the
existing CRUD API and refresh the project data after a successful change.

API-backed table configurations automatically request `fields[_]` (or
`fields[tableName]`) for the ID, title, subtitles, configured columns and
non-child detail sections. This includes hidden columns used in forms or CSV
export. `dataSource.fields` adds fields used outside these declarations, such
as by renderers, permissions, status functions or row commands; explicitly
include `access` or `accessFlags` when the model exposes them. Mark a
render-only column with `apiField: false` if its key is not an API field, and
list its actual dependencies in `dataSource.fields`. Child tables build their
own field selections. All requested fields must be allowed by the model.

### React table configuration extensions

The npm entry
`@ledningssystemet/ledningssystemet/components/table/configExtensions.ts`
exports `registerTableConfigExtension` and `applyTableConfigExtensions`. The
document library uses the stable ID `"document-library"` and applies the
registered transformations to its completed `ModuleConfig`
on each render before passing it to `TableModule`. Other tables can opt in by
calling `applyTableConfigExtensions` with their own stable ID.

Register synchronously during host application startup, before the document
library's first render. The normal app entry mounts on `DOMContentLoaded`, so
register before that event; await any dynamic registration imports before
mounting. The document-library page itself is lazy-loaded and need not be
imported to register. Late registration does not trigger a render and is not
supported for an already mounted table. The host and app must resolve this
entry to the same installed npm package module, not separately bundled copies.
Each ID must be unique within its table; duplicates and invalid registrations
throw. Extensions run by ascending numeric `order` (default 0), then by ID in
code-unit order, regardless of registration order. Each transformation receives
the preceding result and returns a complete config. It should be pure and
preserve properties and callbacks it does not intentionally change.

For example, the following host registration adds a virtual column, combines
the existing form and permission rules, and omits a field from API writes:

```ts
import { registerTableConfigExtension } from "@ledningssystemet/ledningssystemet/components/table/configExtensions.ts";

registerTableConfigExtension("document-library", {
  id: "host.document-policy",
  order: 10,
  transform: (config) => {
    const baseFormState = config.formState;
    const baseUpdate = config.permissions?.update;
    const baseOmissions = config.omitPayloadFields;
    return {
      ...config,
      dataSource: config.dataSource && {
        ...config.dataSource,
        fields: [...(config.dataSource.fields ?? []), "locked"],
      },
      columns: [
        ...config.columns.map(column => column.key === "description"
          ? { ...column, form: "edit" as const }
          : column),
        { key: "lockLabel", label: "Lock", apiField: false, form: "none",
          render: item => item.locked ? "Locked" : "" },
      ],
      tableColumns: [...config.tableColumns.slice(0, 1), "lockLabel", ...config.tableColumns.slice(1)],
      permissions: {
        ...config.permissions,
        update: item => (typeof baseUpdate === "function" ? baseUpdate(item) : baseUpdate !== false)
          && !item.locked,
      },
      formState: (draft, context) => {
        const base = baseFormState?.(draft, context) ?? {};
        return { ...base, hidden: [...(base.hidden ?? []), ...(draft.locked ? ["description"] : [])] };
      },
      omitPayloadFields: (draft, context) => [
        ...(baseOmissions?.(draft, context) ?? []),
        ...(draft.locked ? ["description"] : []),
      ],
    };
  },
});
```

The example's `locked` field must exist and be readable on the host API model.
`ColumnConfig.form` controls presentation in create and edit forms; `formState`
can combine `hidden`, `disabled`, `required` and `values` from earlier rules.
Neither hides a value from a request by itself. `omitPayloadFields(draft,
{ isNew, original })` explicitly returns top-level keys to remove from a CRUD
create or update payload. `draft` is the current form data; `original` is the
loaded row for updates and undefined for creates. Bulk updates evaluate the
callback per row with that row merged with the selected changes, and send only
the selected fields that remain. Normal file and multi-select serialization
still applies. Locally managed data is not filtered by this API-payload hook.
Without the hook, existing payload selection remains unchanged, except for
columns explicitly marked `apiField: false`: those keys are never sent by
default, even if present in a draft. Use `apiWriteField: true` only for an
intentional write-only API input such as the document library's `filetype`.
Existing consumers that used `apiField: false` for writable inputs must opt in.
These client-side controls do not replace server-side authorization.

Consumer regression coverage should include host registration before lazy
loading and direct navigation, extension ordering and duplicate IDs, virtual
column rendering and field selection, composed permissions and form rules,
create/update and per-row bulk payloads, and multipart file and multi-select
values. Check that the unextended document library still creates both internal
documents and uploads and that the server independently enforces permissions.

Items may expose `status: { icon, level, text }`, where `level` is `info`,
`warning` or `danger`. Include `status` in `dataSource.fields` when the model
supports it; the table does not request it from every model automatically.
Both views show a colored Material Symbols Rounded icon immediately after
the title, with `text` as its tooltip and accessible label. ItemDetails shows
the text in a matching colored div above actions and fields, including during
inline editing, but omits the message when `text` is empty or null. The icon
remains visible in all views. The table imports the existing icon font for npm consumers.
Missing, null or differently shaped status values do not produce an indicator.
Existing `config.status` callbacks remain independent and unchanged.
Consumer regression coverage should include all three levels and views, hover
text, multiline and escaped status text, missing status, inline editing,
custom title renderers, nested tables and font/style loading from the npm package.

The table view can export all configured table data columns, including hidden
columns, as a UTF-8 CSV with a BOM and semicolon separators for Excel. The export
includes all rows matching the active search and filters, in the current sort
order, not just the current page or selected rows. Cell text follows the table
rendering; action and child-table columns are excluded. Values that could be
interpreted as spreadsheet formulas are prefixed with an apostrophe.

API-backed tables request the full result with the same query and without
pagination. The server must support an unpaginated list response; an incomplete
paginated response produces an error instead of a partial export. The separate
consumer regression project should cover local and API-backed tables, filtering,
sorting, pagination, hidden columns and column selection, rendered cells, CSV escaping, formula
protection, and API errors and incomplete responses.

For field selection, also cover the paginated and export requests, callbacks
using additional fields, virtual and hidden columns, detail sections and nested
tables. Verify custom properties, computed values, authorization-dependent
fields, rejected fields and models without dependency declarations, as well as
user reassignment and notification settings in the Composer/npm host.

Table multiselects keep selected-chip removal buttons separate from the button
that opens the options popover. In the consumer regression project, check
keyboard and pointer selection and removal, focus, disabled options, clearing,
and popover alignment and width with empty and wrapped selections.

The `User` model and user API use `org_roles` for organizational roles, with
`id`/`name` pairs when reading and role IDs when writing. These use the existing
`int_roles()` relation and `role_user` pivot table. The `roles` relation is
reserved for Spatie permission roles (access groups).

E-mail notification settings are stored in the JSON column
`users.email_notification_settings` (previously the `user_status_email_settings`
table) as `{"status_email": {"monday": true, ..., "sunday": false}}`. The default
is status mail on Mondays only. In the user CRUD API the settings are read and
written through the virtual field `status_email_days`, a list of weekday names
(for example `["monday", "friday"]`); unlisted days are disabled and unknown day
names are rejected. `email_notification_settings` is readable but not mass
assignable. The systemadmin user form edits `status_email_days` as a regular
multi-select field, while notification channels are managed from the
"Notification channels" row command.
`ledningssystemet:sendstatusmail` reads the settings via
`User::getUserCommunicationPreferences()` and only sends on enabled weekdays when
there is something to report. The actual sending is done by
`User::sendStatusEmail()`, which always sends regardless of the weekday
preferences. It is also exposed as the CRUD custom action
`POST /api/v1/items/User/{id}/sendStatusEmail` and may be invoked from the
console, by a user with `systemadministrator.edit` or by the user itself
(`UserPolicy::view` therefore also allows users to view their own record).
The notification and status-overview email views use table-based layouts and
inline styles for compatibility with Outlook and other email clients.
The status overview uses a responsive 640px layout with colors based on each
status level; issue links and the separate overdue/near-due list remain intact.
In the consumer regression project, check Swedish and English status emails
with and without due items, linked and unlinked issues, all status levels, and
long names and counts on desktop and mobile, including Outlook rendering.

## BPMN conversion

`app/Support/ProcessChartBpmn.php` converts the supported BPMN subset to and from
`chart_data`. End events support incoming data associations from information
objects, including the `property` placeholder used by bpmn.io. These connections
and their diagram geometry are preserved on import and export as graphics, not
as relations between database objects. Unsupported elements still cause an
explicit conversion error.

Import validates the regenerated BPMN XML against the original before returning
`chart_data`. Comparison ignores namespace prefixes, attribute and element order,
and consistently renamed IDs, but requires an exact mapping of elements,
containment and references. Coordinates are compared numerically; empty names and
the default `isExpanded=false` are equivalent to omitted attributes. Other
attributes, documentation and diagram geometry must be preserved. Errors identify
changed XML paths and values or incompatible connections. Unsupported XML cannot
silently disappear just because a second import produces the same `chart_data`.
`ledningssystemet:convert-process-charts` additionally compares `chart_data`
before saving.

Optional preservation metadata includes `bpmnName` on information objects whose
XML name differs from the name inferred from a reference, `hasDiagram` on
subprocess graphics with an empty diagram plane, and `hasLabel` on graphics
with an empty diagram label. These survive encoding and decoding and are emitted
on export. Existing charts without this metadata remain supported.

`bpmn:documentation` is preserved on the process and supported nodes and
connections. Optional `documentation` lists contain entries with a `text` string
and an optional `textFormat` string. Process documentation is stored at the root
of `chart_data`; data-object documentation is stored on its `objects` entry;
documentation for graphical nodes (including tasks and data-object references)
and connections is stored on their `graphics` entries. Multiple entries, empty
text, whitespace and escaped HTML/CDATA text survive import/export. Nested XML
elements inside documentation are rejected rather than silently flattened.
Documentation remains chart metadata and does not update entity descriptions.
Existing charts without documentation keep their existing structure.

Regression coverage in the separate consuming project should include end events
with one or multiple data inputs sharing a placeholder, preservation of waypoints
and labels across import/export, and unchanged task/subprocess data associations.
Also cover documentation on tasks and data-object references, multiple formatted
entries, database-linked objects, process/data-object/connection documentation,
and rejection of malformed documentation metadata. Include XML comparisons with
renamed IDs and reordered nodes, identical-looking nodes with different
connections, cyclic graphs, missing or dangling references, changed coordinates,
empty labels and subprocess planes. Exported BPMN should also import without
warnings in bpmn.io.

## Password authentication

The user preferences app provides Notifications and Authentication tabs.
Notifications retains status-mail weekday settings, send-now and notification
channel CRUD. Authentication shows the user's trusted devices and supports
setup, replacement and, when MFA is not mandatory, removal. Replacement or
removal of an active configuration requires an authenticator or recovery code.
The existing setup remains active until the new code is confirmed. Saving the
new configuration removes trusted devices; recovery codes must be saved before
leaving the completion screen. Fortify's first-time enrollment screen reuses
the setup component. API operations and direct Fortify route restrictions are
described in [MFA administration](api.md#mfa-administration). Password-login
MFA challenges use the configured `two-factor` rate limiter.

System administrators can see each user's MFA status and reset it from the
user list, including when local user management is disabled. Reset removes the
authenticator configuration, recovery codes and trusted devices, but does not
terminate existing sessions. With mandatory MFA, a password user without a
confirmed configuration signs in to the enrollment screen rather than receiving
an impossible code challenge.

In the consumer regression project, cover all three MFA states including partial
data, sparse user-list fields without secret disclosure, administrator and
non-administrator reset authorization, POST-only access, confirmation and list
refresh, invalidated trusted devices, mandatory password and SSO re-enrollment,
and behavior with local user management disabled. Also cover optional and
mandatory self-service setup, replacement, cancellation, recovery-code
consumption, incorrect and rate-limited codes, expired and replayed setup
tokens, concurrent resets, direct Fortify routes, own-user authorization,
trusted-device privacy and weekday/channel CRUD. Verify existing sessions and
API tokens are unaffected and test package consumption through Composer and npm.

Each successful password verification runs once per login request and records
one verification log entry, whether MFA is disabled, an MFA
challenge is required, or a trusted device bypasses the challenge. A successful
verification may be reused only within the same request for unchanged
credentials; it does not authenticate the session before a required MFA
challenge is completed.

`LOGIN_ALLOW_PASSWORDLOGIN=false` disables password login and denies unauthenticated
access to both GET and POST password reset routes (`/forgot-password` and
`/reset-password`). Authenticated system administrators with
`systemadministrator.edit` can still use these routes and send reset links from
user administration. Other authenticated users cannot use the reset routes while
password login is disabled. When password login is enabled, guest password reset
continues to work as before.

Successful session authentication updates the package user's `last_login_at`
through Laravel's `Login` event, including password login after any MFA
challenge, Azure and Google SSO, and restoration from a remember-me cookie.
For SSO users redirected to mandatory MFA enrollment, the timestamp reflects
the initial authenticated session, before enrollment is completed. Failed
authentication and an unfinished password MFA challenge do not update it.
The listener also runs in Composer host applications and ignores users that do
not use the package's `User` model.

The separate consumer regression suite should cover one password verification and
one success log per successful attempt with MFA disabled, with MFA enabled but
not enrolled, with a trusted device, and with an MFA challenge. It should also cover changed
credentials and separate requests, disabled users and password login, invalid
credentials, failed MFA, both SSO providers including mandatory
MFA enrollment, remember-me restoration, and unrelated host user models.
It should also cover authentication, keep-alive and logout with and without a
CSRF meta tag, including Axios's `X-XSRF-TOKEN` cookie handling, and verify both
public npm entry imports and their initialization in a consuming application.

## System settings

System administrators manage Staff, Processes, Findings, Suppliers, GDPR and
Archival, as well as the data protection contact's name and email address, under
**System settings > General settings** (`/systemadmin/settings`). Settings
apply to the entire installation and are persisted by Laravel Pennant in
`system_settings`, using its dedicated `ledningssystemet` store and null scope.
The Assessment tab also stores the control-status reassessment deadline in days;
it defaults to 365 days. Disabling a module does not delete its data.

The React settings form uses the shared `Tabs` component for Features, Privacy
and Assessment, with Lucide icons. Draft values are held by the form and survive
tab changes. Module switches save immediately through the authorized
`PATCH /api/v1/settings/modules/{module}` endpoint, which validates the
module name and boolean value and changes only that module. Switches remain
disabled while saving and display their new state only after success; failures
show an error and retain the previous state. No reload occurs, preserving drafts
in other tabs. The Save button is hidden on Features; on Privacy and Assessment
it submits those two sections to `PUT /api/v1/settings` without rewriting modules.
`GET /api/v1/settings` supplies the settings and translated field metadata to
authenticated users; writes require `systemadministrator.edit`. The web PUT and
PATCH routes remain available, and PUT still accepts complete module
configurations for compatibility.

Consumer regression coverage should check immediate module persistence,
rejected names/values, authorization, network/server errors, overlapping changes,
editing across tabs before saving, validation for inactive sections, and
persistence after reloading. Saving contact/assessment drafts must not overwrite
module changes made by another administrator.

Run `php artisan migrate --force` during deployment, before serving requests.
The migration imports the installation's existing `DISABLE_STAFF`,
`DISABLE_PROCESSES`, `DISABLE_FINDING`, `DISABLE_SUPPLIER`, `DISABLE_GDPR` and
`DISABLE_ARCHIVAL` values from the environment / `.env`, including when
configuration is cached. Keep those values available until the migration has
run. Without explicit values, all modules except Archival start enabled.
The same migration imports `COMPANY_DATA_PRIVACY_CONTACT_NAME` and
`COMPANY_DATA_PRIVACY_CONTACT_EMAIL`, defaulting to empty strings if unset.
After migration, these environment variables and the old `disable_*` and
`data_privacy_contact_*` configuration keys are no longer used and can be removed.
The processing register reads its contact details from the database. Changes in
the administration page take effect without rebuilding configuration or route
caches.

System administrators can manage a user's weekly status-email schedule and
notification channels from **System administration > Users**. The notification
settings action is available to users with permission to update users; changes
to the schedule use the protected system-admin endpoint, while notification
channels use the existing `UserNotificationChannel` API and authorization.
Regression coverage should verify that administrators can view and update both
settings for another user, while other users cannot access the admin endpoint.
