export type Item = Record<string, any> & { id: string };
/** "list" is accepted for legacy configuration but is no longer an available view. */
export type ViewMode = "master-detail" | "table" | "list";
export type AvailableViewMode = Exclude<ViewMode, "list">;
export type Tone = "success" | "info" | "warning" | "danger" | "secondary";
export type BadgeTone = Tone | "primary";

/** Ett valalternativ: etikett i stället för internt värde, kan grupperas, inaktiveras och ha beskrivning. */
export interface OptionDef {
  value: string;
  label?: string;
  group?: string;
  disabled?: boolean;
  description?: string;
}
export type OptionInput = string | OptionDef;

export type FieldType = "text" | "textarea" | "number" | "date" | "datetime" | "file" | "select" | "person_name" | "status-badge";

export interface ColumnConfig {
  key: string;
  /** false för en kolumn vars key inte ska läsas från API:t; ange callback-beroenden i dataSource.fields. */
  apiField?: boolean;
  /** Tillåt att ett fält med apiField: false skickas till API:t, t.ex. ett formulärstyrande fält. */
  apiWriteField?: boolean;
  /** Beräkna visningsvärdet från posten; påverkar inte formulär, filtrering eller sortering. */
  value?: (item: Item) => string | number | string[] | null | undefined;
  /** FK-06: eget postberoende innehåll (text, länkar, knappar …). */
  render?: (item: Item) => import("react").ReactNode;
  label: string;
  /** Låt fältet sträcka sig över hela detaljvyns grid. */
  fullWidth?: boolean;
  /** `person_name` uses a select in forms; `status-badge` uses a text input. */
  type?: FieldType;
  /** Colors for exact string values of a `status-badge` column; unmapped values use secondary. */
  badgeColors?: Record<string, BadgeTone>;
  options?: OptionInput[];
  /** Render a select field as a multi-value selector. */
  multiple?: boolean;
  /** Beroende val: alternativen räknas fram från formulärets aktuella värden. */
  dependsOn?: string;
  optionsFor?: (draft: Record<string, any>) => OptionInput[];
  sortable?: boolean;
  /** Dölj fältet i detaljer och standardvalet för tabellkolumner. */
  listHidden?: boolean;
  /** I vilka formulär fältet ingår. "readonly-edit" = visas som ej redigerbar info vid redigering. */
  form?: "both" | "create" | "edit" | "none" | "readonly-edit";
  tab?: string;
  help?: string;
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  patternMessage?: string;
  min?: number;
  max?: number;
  step?: number;
  /** Tillåtna filtyper, t.ex. ".pdf,.docx" */
  accept?: string;
}
export interface DetailSection {
  key: string;
  label: string;
  type: "textarea" | "properties" | "tags" | "table";
  /** Kolumner för enkel nästlad tabell (type: "table" utan childConfig). */
  columns?: { key: string; label: string }[];
  /** Egen fullständig tabellkonfiguration för underordnad tabell (kan själv ha underordnade tabeller). */
  childConfig?: ModuleConfig;
  tab?: string;
}
export interface FilterConfig {
  key: string;
  label: string;
  options?: OptionInput[];
  /** "single" = one value, "multi" = checkbox multiselect, "tags" = multiselect with tagging */
  mode?: "single" | "multi" | "tags";
  /** Initial selection; URL filters for the same key take precedence. */
  defaultValue?: string | string[];
  /** Set to false to hide this filter from manual selection (default: true). */
  userSelectable?: boolean;
}
export interface Permissions {
  create?: boolean;
  update?: boolean | ((item: Item) => boolean);
  delete?: boolean | ((item: Item) => boolean);
}
export interface ModuleEvents {
  onCreated?: (item: Item) => void | Promise<void>;
  onUpdated?: (item: Item, previous: Item) => void | Promise<void>;
  /** Körs innan posten tas bort ur listan, så att den fortfarande kan identifieras. */
  onDeleted?: (item: Item) => void | Promise<void>;
}
export interface ModuleConfig {
  /** API-läge: data hämtas och sparas via CRUD-API:et (GET, POST, PATCH, DELETE). */
  dataSource?: import("./api").DataSource;
  /** Anropas vid HTTP 401. */
  onUnauthorized?: () => void;
  listTitle: string;
  titleKey: string;
  subtitleKeys: string[];
  /** The legacy "list" value falls back to an enabled view. */
  defaultView: ViewMode;
  /** Aktiverade vyer; utelämnade värden är aktiverade. Minst en vy måste vara aktiverad. `list` är legacy och ignoreras. */
  viewModes?: { masterDetail?: boolean; table?: boolean; list?: boolean };
  editMode: "inline" | "popup";
  perPage: number;
  /** Storlekar användaren kan välja i pagineringen, t.ex. [10, 25, 50, 100, 250] */
  pageSizeOptions?: number[];
  /** Lokala fält att söka i; i API-läge används filter[field_or_field]. */
  searchKeys: string[];
  columns: ColumnConfig[];
  tableColumns: string[];
  /** Aktiverar kolumnval och anger vilka tabellkolumner som visas från början. */
  defaultTableColumns?: string[];
  detailSections: DetailSection[];
  filters: FilterConfig[];
  /** Label for the normal, manually filterable tab (default: "All"). */
  allTabLabel?: string;
  /** Fixed filter combinations shown as tabs; each replaces the manual filters. */
  filterPresets?: { label: string; filters: Record<string, string | string[]> }[];
  badges?: Record<string, Record<string, Tone>>;
  statusDots?: Record<string, Record<string, Tone>>;
  /** Dölj statusmeddelandet över detaljvyn när status visas på annat sätt. */
  hideStatusMessage?: boolean;
  newItemDefaults: Record<string, any>;
  /** Flikar i formuläret, i ordning. Fält utan flik hamnar på första fliken. */
  formTabs?: string[];
  permissions?: Permissions;
  /** Tillåt massåtgärder i tabellvyn (standard: ja). */
  bulkActions?: boolean;
  /** Lokal data uppdateras av ägaren efter lyckad CRUD-operation. */
  externallyManagedData?: boolean;
  /** Anpassad beskrivning i bekräftelsen vid borttagning. */
  deleteDescription?: (item: Item) => string;
  events?: ModuleEvents;
  /** Spara vy och sidstorlek i kakor (standard: ja). Underordnade tabeller sparar inte. */
  persistState?: boolean;
  /** Behåll API-svarets nya objekt lokalt i tabellen i stället för att läsa om listan. */
  retainCreatedItem?: boolean;
  /** FK-15: identifierare för länkar jtId[tableId] och jtFilter[tableId][filter]. */
  tableId?: string;
  rowCommands?: RowCommand[];
  /** FK-07: statusikon, nivå och meddelanden per post. */
  status?: (item: Item) => ItemStatus | null;
  /** FK-07: dölj fält för en viss post. */
  hiddenFields?: (item: Item) => string[];
  /** FK-30: anpassa formuläret utifrån aktuella värden. */
  formState?: (draft: Item, ctx: { isNew: boolean }) => FormState;
  /** Utelämna fält ur CRUD-payloaden, oberoende av om formuläret visar dem. */
  omitPayloadFields?: (draft: Item, ctx: { isNew: boolean; original?: Item }) => string[];
  /** FK-36: flytta rader. onMoved får posten och den som nu ligger före (null = först). */
  reorder?: { canReorder?: (item: Item) => boolean; onMoved?: (item: Item, previous: Item | null) => void };
  customProperties?: CustomProperty[];
  /** Alternativ för referenstyper i anpassade egenskaper. */
  references?: Partial<Record<CustomProperty["type"], OptionInput[]>>;
  /** Visa sökfält och filter (standard: ja). */
  showToolbarSearch?: boolean;
}
export interface RowCommand {
  label: string;
  onClick?: (item: Item) => void;
  /** Modellspecifik serveråtgärd, t.ex. "archive" → POST /{model}/{id}/archive. Listan laddas om efteråt. */
  serverAction?: { name: string; method?: "POST" | "PATCH" | "DELETE"; confirm?: string };
  visible?: (item: Item) => boolean;
  /** Visar t.ex. antal kommentarer intill kommandot. */
  badge?: (item: Item) => string | number | undefined;
}
export interface ItemStatus { tone: Tone; label: string; messages?: string[] }
export interface ServerItemStatus { icon: string; level: "info" | "warning" | "danger"; text: string | null }
export interface FormState { hidden?: string[]; disabled?: string[]; required?: string[]; values?: Record<string, any> }
/** FK-38: dynamisk anpassad egenskap. */
export interface CustomProperty {
  key: string;
  label: string;
  type: "text" | "textarea" | "boolean" | "user" | "department" | "supplier" | "customer" | "asset" | "process";
  visible?: boolean;
  editable?: boolean;
  required?: boolean;
  filterable?: boolean;
}
export interface ModuleController {
  getItems: () => Item[];
  reload: (items?: Item[], done?: () => void) => void;
  updateItem: (id: string, patch: Partial<Item>, done?: () => void) => void;
  updateStatus: (id: string, status: Partial<Item>, done?: () => void) => void;
}
export interface SortState {
  key: string | null;
  dir: "asc" | "desc";
}
