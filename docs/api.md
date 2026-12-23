# API

The application generates a Swagger 2.0 specification at `GET /api/v1/swagger`.
Authenticated API users can retrieve it with `Authorization: Bearer <token>` and
`Accept: application/json`; system administrator rights are not required. This
endpoint also accepts a browser login session without `Referer` or `Origin` headers.
Explicit session support here does **not** change authentication for other API
endpoints. System administrators can browse Swagger UI at `/systemadmin/swagger`.

The specification describes `/api/v1/crud/{model}`, its item routes and custom
actions. The older `/api/v1/items` API is not covered. Model names, available
operations, fields and allowed filters depend on the model and the requesting
user's permissions; consult the live specification for the deployed version.

Project meeting minutes can be downloaded as a PDF through the CRUD custom
action `GET /api/v1/crud/ProjectMeeting/{id}/downloadPdf`. It requires view
permission for the meeting and includes its agenda notes and linked activities.
Deleting a meeting requires project write access; completed meetings can be
deleted, but meetings in archived projects cannot.

## Supplier category assessments

Both `POST /api/v1/{items|crud}/Supplier` and
`PATCH /api/v1/{items|crud}/Supplier/{id}` accept
`supplier_category_assessments` as a JSON object keyed by existing positive
category IDs, for example `{"3":true,"4":0}`. Accepted true values are
`true`, `1`, `"1"`, `"true"` and `"yes"`; false values are `false`, `0`,
`"0"`, `"false"` and `"no"`. Values are case-sensitive. An explicit `null`
resets that category to undecided. Omitted categories and their metadata are
preserved; an empty object makes no changes. On creation, defaults apply only
to categories not explicitly supplied.

Arrays, scalars, unknown category IDs and other values return 422 without
saving the supplier or any assessments. Form-encoded category mappings are
also supported; the browser's empty form value is converted to `null`.
Normal supplier create and update permissions apply.

In the consumer regression project, exercise both routes and creation with
defaults, all accepted values, partial changes, null, empty objects, JSON
arrays (including empty and object-containing arrays), invalid IDs and values,
and atomic rejection alongside other supplier fields. Verify browser form
submissions, authorization and Composer installation.

## Model policy contract

Package policies use class-based `viewAny` and `create`, and instance-based
`view`, `update` and `delete`. The old `index` gate is no longer registered.
The policy migration intentionally leaves existing API and application call
sites unchanged for a later step. Endpoints still using `index`, including
legacy lists and some presentation capabilities, need that migration; class
arguments to instance actions are no longer supported. See
[model authorization](architecture.md#model-authorization) for the migration
boundary and consumer regression scenarios.

## Reference lists

`GET /api/v1/list/{model}` returns an unpaginated JSON array of short reference
records. The route uses the package's normal API authentication and middleware.
It returns 404 for an unknown model or a model without a public `listModifier`
method, and 403 when its `list` policy denies access. Each supported model's
policy defines `list`; it delegates to `viewAny` except for the risk-owner
variant described below.

Each supported model's `listModifier(Builder $query): Builder` selects the
columns, applies any necessary row restrictions, and sets ordering. Only the
selected attributes are serialized by default; appended attributes and
relations are excluded. Pass `include=access`, `include=status`, or
`include=access,status` to opt into either or both appended attributes. An
attribute is returned only when the model defines it; other `include` values
return 422. This does not change the default response. The endpoint does not
accept client-controlled database field selection or pagination. It does not
check `view` on individual records: model authors and host applications
overriding policies or modifiers must ensure the list query restricts rows
appropriately for everyone granted `list`. List access does not authorize
creating, updating, deleting or viewing a full record, or attaching it to
another record.

The initial reference models are `User`, `Department`, `Role`, `AccessGroup`,
`RiskLevel`, `ProjectType`, `ProbabilityLevel`, `ConsequenceLevel`, `Site`,
`Asset`, `Process`, `InformationType`, `Supplier`, `ProcessActivity` and
`Customer`. `User` includes `enabled`; project types, sites, assets and
processes include `description`; probability and consequence levels include
`description` and `ordinal`. All include `id` and `name`.

Pass `none=null` or `none=0` to prepend a translated `None` option with an
`id` of JSON null or numeric zero, respectively. Other values return 422.
The option contains only `id` and `name`, and is not a database record.

`GET /api/v1/list/User?riskowners=1` returns user options for users assigned
to an access group with a risk level, including disabled users. The presence
of `riskowners` selects this variant, regardless of its value. Its `list`
policy checks `create` on `Risk` instead of granting access to the full user
list; host policy overrides must preserve that distinction. The normal user
list still requires its own `list` permission and includes `enabled`. Either
variant can opt into supported appended attributes with `include`.

The document library, system-administration options, project-type and
assessment-level options, compliance scope options, and the legacy child-risk
form use reference lists. Scope writes retain their separate `view` check.
The legacy `/api/v1/listsources/riskowners` endpoint and the `riskowners`
property of `/api/v1/systemroles` remain available for existing consumers.
System-administration custom-property metadata, project risk mappings, the
compliance requirement catalog and GHG calculation data use their existing
APIs because they require additional fields or serve other purposes.

In the consumer regression project, verify authentication, 403 and 404,
default fields, optional `access` and `status` inclusion (including models that
do not define one or both), invalid `include` and `none` values, empty and
sorted lists, disabled users, risk-owner membership and create permission,
policy overrides and row restrictions, module restrictions, and installation
through Composer. Confirm the old endpoints, existing CRUD callers and write
authorization remain unchanged.

## MFA administration

`User` exposes the read-only `mfa_status` field: `not_configured` when no
MFA data is present, `configured` when the secret, recovery codes and
confirmation are present, and `started` otherwise. It never exposes the
secret or recovery codes. `POST /api/v1/crud/User/{id}/resetMfa` requires
`systemadministrator.edit` and user update authorization. It removes the
MFA configuration and trusted devices atomically and returns the new
`mfa_status`. It does not terminate existing sessions or revoke API tokens.

`GET /api/v1/crud/User/{id}/mfaSettings` is restricted to the same user's
authenticated browser session. It returns MFA status, whether a current code
is needed, enforcement and the user's trusted devices without token hashes.
With MFA enabled, `POST` supports `begin`, `confirm` and `disable` operations.
Beginning replacement of an active configuration and disabling it require an
authenticator or recovery code; attempts are rate limited. A recovery code is
consumed when replacement begins, even if the user later cancels. Begin returns
a QR code, recovery codes and an encrypted, ten-minute setup token; confirm
requires the new authenticator's code. The old configuration remains active
until confirmation. Confirmation and disabling revoke trusted devices but do
not end existing sessions or API tokens. Mandatory MFA rejects disable.
Responses contain `Cache-Control: no-store`; these actions cannot use API
tokens in place of a browser session.

Fortify's direct disable, secret, QR and recovery-code endpoints are blocked
for confirmed MFA configurations; forced replacement is blocked too. Use the
self-service flow instead. Disabling mandatory MFA through Fortify is always
blocked. Fortify's unconfirmed setup endpoints remain available and its
confirmation attempts are rate limited. Hosts that override Fortify middleware
must include the package's `ProtectFortifyMfa` middleware.

`POST /api/v1/crud/User/{id}/updateCommunicationPreferences` updates only the
authenticated user's status-mail weekdays with a `days` array. The existing
`sendStatusEmail` action still sends the status mail immediately.

## Dashboard CRUD actions

`GET /api/v1/crud/User/{id}/dashboard?section=<section>` returns one personal
home-page section. The required section is `todos` (returns `todos`),
`objectives` (returns `objectives`), `performance` (returns `performance`),
`risks` (returns `riskMatrix` only) or `processes` (returns `processes`).
Missing/unknown sections return 422. Each request calculates only the requested
section. The app loads the five sections concurrently and retries only sections
that failed; loading a process chart is a separate request after the process
list has loaded. The action is
restricted to the authenticated user's own ID, including for administrators,
and returns `Cache-Control: no-store`. Objectives/metrics exclude archived
records; risks are current assessments owned through `riskowner_id`. The
summary reuses the models' personal `getItemsStatus` hooks and checks record
policies before exposing records. There are no write operations.
To-do rows may include nullable `subName`/`subUrl` for project or control context.
The name stays separate from the task name; a context URL is provided only when
the user may view that project/control.

`GET /api/v1/crud/Process/{id}/publishedChart` requires process view access and
the Processes module. It returns published XML, a description and readable
linked activities, assets, information types, documents and links, never draft
BPMN. Both actions reject non-GET requests with 405 and use existing CRUD routes.

## Frontend permissions

`GET /api/v1/permissions` returns the authenticated user's `permissions` array
of permission names, `currentUserId`, `models`, and `modules`. `modules`
contains the enabled state of every module registered in `Modules::LABELS`.
`models` maps the camel-cased package model name
to its `viewAny` and `create` Gate results, for example
`"project": {"viewAny": true, "create": false}`. A model is omitted when
both are false. Instance permissions such as `update` and `delete` must be
obtained from the individual record and enforced by the API. Gate overrides,
including superadmin access, apply. Some policies depend on request parameters;
their results describe this request only and do not determine access to every
project or future request.

The previous `pages` property has been removed; consumers must migrate to
`models` and `modules`. The response remains `Cache-Control: no-store`, but
its content is cached server-side forever per user, token and request input.
The application's database listener flushes the cache on writes it observes;
external writers, in-flight transactions and host policies depending on other
request context may require explicit cache invalidation. Do not treat cached
presentation capabilities as authorization.

The `/app` router requests this endpoint once when the app loads and reuses the
result until the app is reloaded. Permission changes may not be reflected in the
interface until reload. These values control frontend presentation only. The
shared `/app` shell requires authentication but does not check page permissions
or module settings; API operations enforce their own authorization. Consumer
regression coverage should include ordinary
users, project creators, GHG readers/editors, superadmins, host policy overrides,
disabled processes, permission changes between navigations and after reload, and
expired sessions.

`GET /api/v1/systemroles` returns role option lists to authenticated users as
`documentpublishers` and `riskowners`, each containing `{id, name}` records.
Both lists are available to any authenticated user. `documentpublishers` are
users with `documentpublisher.edit` (including superadmins); `riskowners` are
users assigned to an access group with a risk level. The endpoint is
`Cache-Control: no-store` for clients, while its shared role lists are cached
server-side with `Cache::rememberForever`. The existing global database-write
listener flushes this cache when configuration or role data changes. It supplies
UI options only and does not authorize any action.

## Document library

`/app/documentlibrary` uses `/api/v1/crud` for document and version records and
the existing `/api/v1/permissions` response for presentation. When a document
is opened, the app requests its `DocumentVersion` records filtered by
`library_document_id`. It uses the
`DocumentVersion` CRUD actions for editing, previewing, finishing, approving,
rejecting, withdrawing an approval request and deleting versions. The document
responsible user can withdraw a pending request through the `withdraw` action;
this returns the latest unfinished, unapproved version to an editable draft.
Pending approval is reflected in the document status; approval takes place in
the editor. Version records are not loaded with the library table. Follow-up
drafts are not created implicitly when opening an editor; the user explicitly invokes the
`LibraryDocument::createDraftVersion` custom action. For a follow-up draft, it
clones the latest published version and refuses to create another draft while
one exists. Initial internal-document versions continue to be created by the
model's existing creation lifecycle. Creating a draft requires the caller to
be authorized to update the `LibraryDocument`; the frontend's visibility
checks are only presentation.

On every `DocumentVersion` save, non-empty `contents` must be a JSON object with
a `blocks` array. Each block must have an object-valued `data` and a `type` of
`paragraph`, `header` or `list`, as defined in the model. Null and empty
contents remain valid for empty drafts. This checks block types and their basic
shape, not the complete Editor.js data schema; the PDF renderer also validates
the data it needs. Existing versions with unsupported blocks must be corrected
before they can be saved again. When adding a block type, update the model,
editor and renderer together.

The legacy document-library and document-editor URLs redirect to this app.
Document listing, editing and version creation do not depend on those
document-specific web routes. The editor loads approver choices from
`/api/v1/systemroles` and saves the selected user with the draft through CRUD.
Binary PDF downloads continue to use the existing
`GET /api/v1/LibraryDocument/{id}/download` endpoint; its API implementation is
unchanged. API policies remain authoritative, including for model custom
actions.

## Compliance evaluations

The evaluation application uses `/api/v1/crud` for evaluations, their
requirement sources, requirements and findings. The models no longer define
legacy `index` methods. Consumers of the old `/api/v1/items` list parameters
must migrate to CRUD filters: use `filter[compliance_evaluation_id]`,
`filter[requirement_source_id]` for evaluation requirements, and
`filter[compliance_evaluation_requirement_id]` for findings. Legacy parameters
such as `hidearchived`, `hideevaluated` and `search` are not CRUD filters.
Findings use `ComplianceEvaluationFinding`; the previous
`ComplianceEvaluationRequirementFinding` model name remains supported.
`compliance_evaluation_requirement_id` maps to the polymorphic finding relationship.
Evaluation requirements expose `requirement_source_id` and
`requirement_ordinal` from their associated requirement so clients can retain
source grouping and ordering. The `generate` custom action remains available
at `/api/v1/crud/ComplianceEvaluation/{id}/generate`.

The evaluation-to-requirement-source link exposes `note`, `include_requirements`,
`evaluated` and `applicable`. `generate` accepts `reqsources` (source IDs) and
`include_requirements` (boolean): when false, each selected source is one
checklist item; when true, every requirement from each selected source becomes a
checklist item. Checklist-item notes and status are writable through CRUD on
`ComplianceEvaluationRequirement` or `ComplianceEvaluationRequirementSource`.
Newly generated requirement-level items are applicable and unevaluated by
default. Regeneration is rejected once any item has been evaluated, marked not
applicable, given notes or findings, or the evaluation has a summary.
Evaluation scopes use `ComplianceEvaluationScope` and polymorphic
`scopeable_type`/`scopeable_id` pairs for the same object types as risk contexts:
sites, assets, processes, departments, information types, suppliers, process
activities and customers. An optional `compliance_evaluation_scope_id` on a
finding refers to an object in that evaluation's scope; it is checked on save.
Evaluation list and item responses expose `scopes` as an array of related
`ComplianceEvaluationScope` records, including their IDs, evaluation IDs,
`scopeable_type` and `scopeable_id`. List clients using `fields[_]` must request
`scopes` explicitly. Access requires both scope list and individual scope view
permissions; a denied permission fails the request. Scope records are eagerly
loaded for evaluation lists, rather than fetched separately for each evaluation.
Closing the evaluation copies that object to the resulting finding's context.
The general `Finding` context setter accepts these same object types, so the
copied context remains valid when that finding is edited.
An evaluation update may supply `scopes` as an array of
`scopeable_type`/`scopeable_id` pairs. Scope objects must be visible to the
user; an object referenced by an observation cannot be removed or changed.

`GET /api/v1/crud/ComplianceEvaluation/{id}/report` requires view permission and
returns JSON containing `markdown` and rendered `html`. HTML input and unsafe
links are disabled during rendering. The evaluation interface displays the
report in a dialog and limits printing to the report.

The evaluation application's CRUD list requests explicitly select response fields
with `fields[_]`, retaining pagination and filters. Checklist requirements omit
`controls`, `access`, `status` and finding counts; findings are loaded separately.
Catalog lists likewise request only the fields consumed by the UI.
Evaluation lists retain `requirement_sources`, `scopes` and `statistics` for grouping and
progress. The single-evaluation GET still uses the full response, since CRUD item
routes do not apply field selection. In the consumer regression project, check
the requested fields, pagination, both checklist levels, notes, findings and scope
links, empty and multiple scopes across pages, scope permission overrides,
changes to scopes and finding references, and compare authenticated response
times without control serialization. Verify the same scenarios in a Composer
and npm host application.

The evaluation overview loads the scope-object catalog alongside the evaluation
list, so names are available immediately and the same options can be reused by
the program and create/edit forms. Detail loads provide requirement-source and
catalog records, with the requirement catalog filtered to the sources linked to
that evaluation.
Verify initial scope labels for every supported object type, navigation between
overview and detail, program coverage, and creating and editing with scopes in
the consumer regression project. A failure to load a required catalog is reported
as a page-load error.

Creating or editing an evaluation loads requirement sources but not the full
requirement catalog. Checklist generation retrieves requirements on the server;
the detail view loads requirement data only for its selected sources, including
the source-level checklist descriptions.

Findings can belong to either a checklist requirement or its source link.
`ComplianceEvaluationFinding` accepts one of
`compliance_evaluation_requirement_id` or
`compliance_evaluation_requirement_source_id`; the matching field is returned
and the other is null. Findings are copied into the central findings register
when an evaluation is finished, and deleting an evaluation removes findings attached to either kind of checklist
item. Regeneration removes findings for checklist items that it removes.
Direct database cascades that bypass these model events cannot cascade through
the polymorphic relationship and may leave orphaned findings.

The Requirement and RequirementSource policies grant `viewAny` and `view` to
users allowed to view compliance evaluations, in addition to existing requirement
permissions. This grants access to the full readable CRUD resources, not just
the checklist's option labels; it does not grant writes. Host policy overrides
remain authoritative.

In the consumer regression project, verify these policy combinations and host
overrides, old URLs, CRUD filters and pagination, checklist generation and
regeneration, comments, findings, bulk approval, progress, finish/reopen/archive,
report download, authorization failures and the disabled findings module. Check
both finding model names, finding creation and updates, filtering by requirement,
statistics with observations and non-conformities, and protection against moving
or changing findings in finished evaluations. Also check that deleting an
evaluation removes the associated findings without affecting findings of other
polymorphic types. Include source-level checklist status, notes, findings and
finish validation, plus evaluation statistics across both checklist levels.

## User impersonation

The account menu lets a user with `superadmin.edit` select another user.
The list includes deactivated users, but they cannot be selected. The current
user is excluded. `POST /api/v1/impersonation/start/{user}` requires an
authenticated browser session and the superadmin permission; the server also
rejects the current user and deactivated users with 422. It switches the session
to the selected account. The browser reloads so its permissions and content
reflect that account.

`POST /api/v1/impersonation/stop` restores the original account from that same
session; the impersonated account does not need superadmin permission. Writes
are blocked during impersonation, except for this stop operation. This includes
custom actions and the document editor, which are blocked regardless of HTTP
method because some legacy GET requests can modify data or create a document
version. If mandatory MFA is not configured for the selected user, the MFA
screen offers a way to stop impersonating instead of allowing enrollment in the
read-only session.
These operations require stateful Sanctum session authentication and CSRF
protection; bearer tokens alone cannot switch a browser session.

The separate consumer regression project should cover ordinary and superadmin
targets, self-selection, deactivated users, expired sessions, CSRF failures,
read-only writes using each HTTP method (including GET custom actions and the
document editor's version-creation branches), stopping without superadmin
permission, mandatory MFA, and host applications' Sanctum and package asset
configuration.

## System administration hydration

There is no separate hydration endpoint. The shared system-administration app
reads `User`, `Department`, `Role`, `AccessGroup` and `RiskLevel` options from
`/api/v1/list/{model}`. `CustomProperty` metadata still comes from CRUD with
explicit `fields[_]`, ordinal sorting and a `context` filter for the package's
User class. Both return complete, unpaginated lists.

`CustomProperty` additionally supports the optional read-only fields
`translated_name` and `select_options`. Request them explicitly with field
selection; default serialization remains unchanged. Options reuse the model's
existing options helper and contain string `value`, translated `label` and
`disabled`, preserving boolean/reference form behavior without returning a
finished table configuration.

Authorization stays on the server. The React application does not calculate
page permissions or skip requests based on permissions; the API applies its
normal Gates and reports denied requests. System administrators can read/write
Department and Role resources (Role still requires staff to be enabled), and
read RiskLevel references; risk-level write permissions remain unchanged.
The actual permission name used by the server is `systemadministrator.edit`.

Configuration, translated UI labels and resources without CRUD support
(permission options, external-provider groups and notification definitions)
remain in the authenticated Blade bootstrap. System settings are loaded from
the API described below and update the app's shared settings state.

The app rehydrates references on entry and page-path navigation, and
refreshes affected references after successful mutations. Requests bypass the
browser cache. Failures after a successful write are reported separately and
can be retried. External reference changes are discovered on navigation or
reload; no polling or real-time synchronization is used. Bootstrap-only data
and server-rendered sidebar permissions are refreshed by a manual browser
reload, not by client-side authorization checks.

Consumer regression coverage should include complete field-selected option
lists, custom-property translations/options and unchanged default responses,
server authorization and host Gate overrides, mutation invalidation, races,
refresh retry, module settings and expired sessions, plus direct loads and
client navigation across all five pages.

User CRUD writes accept IDs or objects containing an `id` for each entry in
`departments`, `org_roles` and `access_groups`; these fields replace the
corresponding associations. An empty array clears them. Consumer regression
coverage should include creation, ordinary and bulk edits, unchanged and
modified selections, and empty selections for all three fields.

## System settings

Authenticated API users can read `GET /api/v1/settings`, without system
administrator permission. The response is not cacheable and includes `modules`
(an array of `{key, label, enabled}`), `contact` and `assessment` objects,
and translated `contactFields` and `assessmentFields` metadata.

Only users allowed `systemadministrator.edit` can write settings.
`PATCH /api/v1/settings/modules/{module}` accepts `{"enabled":true}` and
returns `{"module":"staff","enabled":true}` for the corresponding module.
Unknown module names and invalid boolean values return 422. It changes no other
settings. `PUT /api/v1/settings` requires `data_privacy_contact_name`,
`data_privacy_contact_email` (both nullable) and the positive integer
`control_status_reassessment_days`. It optionally accepts a complete `modules`
object, with a boolean for each supported module. Omit `modules` to preserve
existing module settings; an empty object also leaves them unchanged. Its JSON response contains `message`, `contact` and
`assessment`. Authorization failures return 403 and invalid values return 422.
The existing web PUT and module PATCH routes remain available; non-JSON web PUT
submissions redirect to `/systemadmin/settings`.

The shared system-administration app reloads settings on page navigation and
uses the saved module state to decide which reference lists to load. Consumer
regression coverage should include authenticated readers without edit rights,
administrators and Gate overrides, guest access, each write path, invalid input,
session/CSRF and token authentication, refresh races, and changes made in
another session.

## Listing records

For a model that permits listing, for example:

```text
GET /api/v1/crud/Project?filter[id]=1&sort=-id&per_page=20&page=1
Authorization: Bearer <token>
Accept: application/json
```

List operations accept `filter[field]=value`, comma-separated `sort` (prefix a
field with `-` for descending order), comma-separated `include`, and
`fields[table]=field1,field2` (or `fields[_]`). Allowed filters include explicit
model filters and filters based on visible columns and visible relationship paths;
legacy `index` parameters such as `search` are not automatically available.
Without `per_page`, a list returns an array. With `per_page` (and optionally
`page`), it returns a pagination object with `data` and pagination metadata.

Field selection applies to the response, including requested appended attributes
and configured `customproperty_<id>` attributes. Unknown or disallowed fields
return HTTP 400. The API also selects the model key and any declared columns
needed for authorization or requested accessors; those internal columns are
not returned unless explicitly requested and allowed. When a model has not
declared its authorization dependencies, or an accessor's dependencies are
unknown, the API selects all database columns to preserve behavior. Omitting
`fields` retains the full existing response.

Models can opt into a narrower query by implementing
`getAuthorizationFields(): array` with every column used by their view and
access policies, and `getFieldDependencies(): array` mapping each supported
appended attribute to the database columns it needs. Declare an empty array
when no columns beyond the model key are needed. Include foreign keys used by
relations and eager loads. These internal dependencies do not expand the public
field allowlist. Review these declarations when policies or accessors change.

For `/api/v1/crud/User`, `filter[name_or_email]` searches names or e-mail
addresses, `filter[enabled]` filters by enabled state, and
`filter[customproperty_<id>]` filters non-text custom properties by their stored
option value. Reference IDs match both JSON numbers and strings. Boolean options
`0`/`false` and `1`/`true` match the corresponding JSON boolean, number or
numeric string. These filters are also available through TableModule's
`searchKeys: ["name", "email"]` and filter configuration.

For `/api/v1/crud/LibraryDocument`, `filter[name_or_description]` searches
document names and descriptions. This explicit model filter supports the
document library's TableModule `searchKeys: ["name", "description"]`; the
individual visible-field filters remain available as well.

For `/api/v1/crud/Project`, `filter[name_or_description]` searches project names
and descriptions, and `filter[archive_filter]=false|true` selects active or
archived projects. The project list uses these filters with `per_page` and
`page` so searching, filtering and pagination happen before project rows are
returned.

For writes, use the create, item-update, delete, and custom-action operations
defined for the model in Swagger. The server applies authorization and validation;
do not assume that a field visible in a response is writable. See
[`routes/api.php`](../routes/api.php) and
[`app/Http/Controllers/Api/SwaggerController.php`](../app/Http/Controllers/Api/SwaggerController.php)
for the routing and specification implementation.

For existing records with configured custom properties, an update changes only
the `customproperty_<id>` fields included in the request. Omitted properties,
including required ones, retain their existing values. An explicitly supplied
`null` clears an optional property but fails validation for a required property;
other supplied values remain subject to the property's validation rules. This
also applies to the older `/api/v1/items` API. Creation retains its existing
validation behavior.

The separate consumer regression project should cover partial and full updates
through both APIs, including mass editing multiple records with different
unselected values, required properties, explicit null and false values, invalid
values, creation, and permission-denied records.

## Project participants

`Project` is the current CRUD model, including projects called "risk projects"
in older terminology. Use `/api/v1/crud/Project`; `RiskProject` is not a supported
model and `/api/v1/crud/RiskProject` returns 404.

The project responsible user or a user with `systemadministrator.edit` can replace participants with:

```http
POST /api/v1/crud/Project/123/updateparticipants
Content-Type: application/json
Accept: application/json

{"users":[{"id":456,"readonly":false},{"id":789,"readonly":true}]}
```

`users` is required and is the **entire replacement list**, not additions.
Omitted participants are removed; `{"users":[]}` removes all participants except
the responsible user.
Each entry requires an existing, unique user `id` and a `readonly` boolean
(`true` for read-only access, `false` for write access). Do not include the project
responsible user in the request: the responsible user remains a project participant
with write access. When changing a project's `responsible_user_id`, the new
responsible user must already be in `project_user`; the project's create operation
adds its responsible user as a participant automatically. Invalid input returns
422; callers other than the project responsible user or a system administrator receive 403.

## ControlAction sources

On both `POST /api/v1/crud/ControlAction` and
`PATCH /api/v1/crud/ControlAction/{id}`, optional `risk_id` and `finding_id` fields
link an existing risk or finding (observation), respectively. `incident_id` and
`objective_id` similarly link incidents and objectives. Each field takes **one
positive integer ID**, not an array. A control action may have zero or more
sources, including multiple risks or findings.

Links are additive: PATCH preserves existing sources. To attach several risks,
send `{"risk_id":123}` and then `{"risk_id":456}` in separate PATCH requests to
the same control action. Different types may be linked in one request, for
example `{"risk_id":123,"finding_id":789}`. Linking an already linked source does
not duplicate it. Omitting these fields leaves existing links unchanged; these
fields do not replace or remove sources. On create, include the normal required
fields (`name` and `control_id`) as well.

`origin` is a generated, localized, newline-separated display string in responses,
not writable free text. Risk links appear as RISK origins and finding links as
observation origins (labels depend on locale). Do not send `origin` or `risk_ids`:
they do not establish links. Unsupported fields may currently be silently ignored
even when the request returns 200; this documentation update does not introduce
strict unknown-field validation. A successful status alone does not confirm a
source link; retrieve the control action and check its generated `origin`.

## Reporting API bugs

Report reproducible API bugs and Swagger/documentation discrepancies through
[GitHub Issues](https://github.com/Ledningssystemet/ledningssystemet/issues).
AI agents should use the same channel; if they lack repository access, provide a
sanitized report to the user to submit instead of claiming an issue was created.

Include the environment and verification date, HTTP method and endpoint, a
minimal sanitized request body, HTTP status and relevant response, expected
behavior, and reproduction steps. For Swagger discrepancies, identify the
operation/schema and compare it with the actual request. Never publish API
tokens, cookies, credentials, personal data or production records.
