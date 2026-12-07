export type AuditLevel = "law" | "requirement";

export type ChecklistStatus =
  | "unanswered"
  | "approved"
  | "failed"
  | "remark"
  | "not_applicable";

export type ScopeCategory = "location" | "asset" | "process" | "department" | "informationType" | "supplier" | "processActivity" | "customer";

export interface LawRequirement {
  id: string;
  ref: string;
  title: string;
  guidance: string;
  applicable?: boolean;
  governance?: string;
  controls?: string[];
}

export interface LawDefinition {
  id: string;
  code: string;
  title: string;
  area: string;
  summary: string;
  requirements: LawRequirement[];
}

export interface ScopeOption {
  id: string;
  category: ScopeCategory;
  name: string;
  detail: string;
}

export interface AuditScope {
  locations: string[];
  assets: string[];
  processes: string[];
  others?: string[];
}

export interface ChecklistItem {
  id: string;
  evaluationSourceId?: string;
  sourceLevel?: boolean;
  lawId: string;
  lawCode: string;
  lawTitle: string;
  sourceDescription?: string;
  sourceRequirements?: LawRequirement[];
  requirementId?: string;
  requirementRef?: string;
  requirementApplicable?: boolean;
  governance?: string;
  controls?: string[];
  title: string;
  guidance: string;
  status: ChecklistStatus;
  evaluated?: boolean;
  applicable?: boolean;
  notes: string;
  scopeRefId?: string;
  updatedAt?: string;
}

export interface Audit {
  id: string;
  title: string;
  description: string;
  auditor: string;
  plannedDate: string;
  createdAt: string;
  level: AuditLevel;
  statistics?: {
    requirements: number;
    pass: number;
    fail: number;
    na: number;
    open: number;
  };
  selectedLawIds?: string[];
  finished?: boolean;
  archived?: boolean;
  scope: AuditScope;
  summary: string;
  lawNotes: Record<string, string>;
  lawSourceJoinIds?: Record<string, string>;
  scopeLinkIds?: Record<string, string>;
  items: ChecklistItem[];
}

export const LAWS: LawDefinition[] = [
  {
    id: "mb",
    code: "SFS 1998:808",
    title: "Miljöbalken",
    area: "Miljö",
    summary: "Övergripande miljökrav på egenkontroll, produktval, försiktighetsmått och farligt avfall.",
    requirements: [
      { id: "mb-2-3", ref: "2 kap. 3 §", title: "Försiktighetsprincipen och skyddsåtgärder", guidance: "Kontrollera att förebyggande skyddsåtgärder finns mot utsläpp till mark, vatten och luft." },
      { id: "mb-2-4", ref: "2 kap. 4 §", title: "Produktvalsprincipen (utbytesregeln)", guidance: "Verifiera att dokumenterad bedömning görs för att ersätta farliga kemiska produkter." },
      { id: "mb-26-19", ref: "26 kap. 19 §", title: "Egenkontroll och ansvarsfördelning", guidance: "Granska att organisatoriskt miljöansvar, kontrollprogram och driftjournaler är aktuella." },
      { id: "mb-15-11", ref: "15 kap. 11 §", title: "Hantering och spårbarhet för farligt avfall", guidance: "Kontrollera sortering, märkning, transportdokument och rapportering till avfallsregistret." },
    ],
  },
  {
    id: "aml",
    code: "SFS 1977:1160",
    title: "Arbetsmiljölagen",
    area: "Arbetsmiljö",
    summary: "Grundläggande skyldigheter för systematiskt arbetsmiljöarbete, introduktion och samverkan.",
    requirements: [
      { id: "aml-3-2", ref: "3 kap. 2 §", title: "Förebyggande av ohälsa och olycksfall", guidance: "Kontrollera att identifierade risker åtgärdas med tydliga åtgärdsplaner och uppföljning." },
      { id: "aml-3-2a", ref: "3 kap. 2 a §", title: "Systematiskt arbetsmiljöarbete (SAM)", guidance: "Verifiera dokumenterad riskbedömning, skyddsronder och årlig uppföljning av SAM." },
      { id: "aml-3-3", ref: "3 kap. 3 §", title: "Introduktion och säkerhetsinstruktioner", guidance: "Säkerställ att operatörer fått dokumenterad utbildning för sina arbetsuppgifter och maskiner." },
      { id: "aml-6-2", ref: "6 kap. 2 §", title: "Samverkan med skyddsombud", guidance: "Granska protokoll och rutiner för samråd med skyddsombud inför förändringar i verksamheten." },
    ],
  },
  {
    id: "lso",
    code: "SFS 2003:778",
    title: "Lag om skydd mot olyckor",
    area: "Brand & säkerhet",
    summary: "Krav på systematiskt brandskyddsarbete (SBA), släckutrustning och beredskap.",
    requirements: [
      { id: "lso-2-2", ref: "2 kap. 2 §", title: "Systematiskt brandskyddsarbete och utrustning", guidance: "Kontrollera brandsläckare, utrymningsvägar, branddörrar och senaste SBA-kontroll." },
      { id: "lso-2-3", ref: "2 kap. 3 §", title: "Skriftlig redogörelse för brandskyddet", guidance: "Verifiera att brandskyddsdokumentation och utrymningsplaner motsvarar nuvarande lokaler." },
      { id: "lso-2-4", ref: "2 kap. 4 §", title: "Beredskap och larmrutiner vid olycka", guidance: "Stäm av att personal känner till återsamlingsplats, larmrutin och genomfört utrymningsövning." },
    ],
  },
  {
    id: "afs-2023-11",
    code: "AFS 2023:11",
    title: "Arbetsutrustning och personlig skyddsutrustning",
    area: "Maskinsäkerhet",
    summary: "Föreskrifter om användning, besiktning och skyddsanordningar för maskiner och skyddsutrustning.",
    requirements: [
      { id: "afs-2-4", ref: "2 kap. 4 §", title: "Regelbunden kontroll och besiktning av utrustning", guidance: "Granska besiktningsintyg och underhållsloggar för maskiner, truckar och trycksatta anordningar." },
      { id: "afs-2-8", ref: "2 kap. 8 §", title: "Nödstopp och skyddsanordningar", guidance: "Stickprovskontrollera att nödstopp, ljusridåer och förreglade skydd fungerar utan förbikoppling." },
      { id: "afs-15-3", ref: "15 kap. 3 §", title: "Personlig skyddsutrustning (PSU)", guidance: "Verifiera att rätt PSU finns tillgänglig, används och underhålls enligt riskbedömning." },
    ],
  },
  {
    id: "kifs-2017-7",
    code: "KIFS 2017:7",
    title: "Kemiska produkter och biotekniska organismer",
    area: "Kemikalier",
    summary: "Regler om märkning, säkerhetsdatablad, invallning och aktuell kemikalieförteckning.",
    requirements: [
      { id: "kifs-3-1", ref: "3 kap. 1 §", title: "Märkning och svenska säkerhetsdatablad (SDB)", guidance: "Kontrollera att alla behållare är korrekt märkta och att aktuella SDB på svenska är lättåtkomliga." },
      { id: "kifs-4-2", ref: "4 kap. 2 §", title: "Invallning och säker kemikalieförvaring", guidance: "Verifiera att flytande kemikalier står invallade, separerade efter reaktivitet och med saneringsutrustning." },
      { id: "kifs-5-1", ref: "5 kap. 1 §", title: "Aktuell kemikalieförteckning per plats", guidance: "Stäm av stickprov i förråd mot registrerad kemikalieförteckning." },
    ],
  },
  {
    id: "afs-2023-1",
    code: "AFS 2023:1",
    title: "Systematiskt arbetsmiljöarbete (SAM)",
    area: "Arbetsmiljö",
    summary: "Detaljerade föreskrifter om arbetsmiljöpolicy, uppgiftsfördelning, riskbedömning och årlig uppföljning.",
    requirements: [
      { id: "sam-1-6", ref: "1 kap. 6 §", title: "Uppgiftsfördelning och befogenheter", guidance: "Kontrollera skriftlig arbetsmiljöfördelning och att chefer har resurser och kunskap." },
      { id: "sam-1-10", ref: "1 kap. 10 §", title: "Riskbedömning och handlingsplan", guidance: "Verifiera dokumenterade riskbedömningar samt tidsatta handlingsplaner med ansvariga." },
      { id: "sam-1-11", ref: "1 kap. 11 §", title: "Årlig uppföljning av SAM", guidance: "Granska senaste årets skriftliga uppföljning av det systematiska arbetsmiljöarbetet." },
    ],
  },
  {
    id: "afs-2023-10",
    code: "AFS 2023:10",
    title: "Risker i arbetsmiljön",
    area: "Arbetsmiljö",
    summary: "Krav kring buller, vibrationer, kemiska arbetsmiljörisker och medicinska kontroller.",
    requirements: [
      { id: "risk-2-4", ref: "2 kap. 4 §", title: "Bullermätning och hörselskydd", guidance: "Kontrollera bullerkartläggning i produktion och märkning av bullerzoner." },
      { id: "risk-7-5", ref: "7 kap. 5 §", title: "Kemiska arbetsmiljörisker", guidance: "Verifiera riskbedömning innan nya kemiska produkter tas i bruk i produktion." },
    ],
  },
  {
    id: "lbe",
    code: "SFS 2010:1011",
    title: "Lag om brandfarliga och explosiva varor",
    area: "Brand & säkerhet",
    summary: "Tillstånd, föreståndare, explosionsskyddsdokument och klassningsplaner för brandfarlig vara.",
    requirements: [
      { id: "lbe-9", ref: "9 §", title: "Utsedd föreståndare och kompetens", guidance: "Säkerställ att anmäld föreståndare för brandfarlig vara finns och har aktuellt uppdrag." },
      { id: "lbe-16", ref: "16 §", title: "Tillstånd och mängdgränser", guidance: "Kontrollera giltigt tillstånd och att lagrade volymer håller sig inom beslutade gränser." },
    ],
  },
  {
    id: "msbfs-2020-1",
    code: "MSBFS 2020:1",
    title: "Cisterner och rörledningar för brandfarlig vätska",
    area: "Miljö",
    summary: "Krav på korrosionsskydd, överfyllnadsskydd och återkommande kontroll av cisterner.",
    requirements: [
      { id: "cis-4-1", ref: "4 kap. 1 §", title: "Återkommande cisternkontroll", guidance: "Granska gällande kontrollrapporter från ackrediterat kontrollorgan för alla cisterner." },
      { id: "cis-5-2", ref: "5 kap. 2 §", title: "Överfyllnadsskydd och sekundärt skydd", guidance: "Kontrollera skyltning, överfyllnadslarm och täthet i invallning." },
    ],
  },
  {
    id: "ekl",
    code: "SFS 2014:266",
    title: "Lag om energikartläggning i stora företag",
    area: "Energi & klimat",
    summary: "Regelbunden energikartläggning av byggnader, processer och transporter vart fjärde år.",
    requirements: [
      { id: "ekl-3", ref: "3 §", title: "Certifierad energikartläggning", guidance: "Verifiera giltig energikartläggningsrapport och rapportering till Energimyndigheten." },
      { id: "ekl-6", ref: "6 §", title: "Uppföljning av energieffektiviseringsåtgärder", guidance: "Granska åtgärdsplan och genomförda besparingar i drift och anläggningar." },
    ],
  },
  {
    id: "adr-s",
    code: "MSBFS 2024:10",
    title: "Transport av farligt gods på väg (ADR-S)",
    area: "Kemikalier",
    summary: "Säkerhetsrådgivare, godkända förpackningar och godsdeklaration vid avsändning av farligt gods.",
    requirements: [
      { id: "adr-1-8", ref: "1.8.3", title: "Säkerhetsrådgivare och årsrapport", guidance: "Kontrollera giltigt förordnande för säkerhetsrådgivare och senaste årsrapporten." },
      { id: "adr-5-4", ref: "5.4.1", title: "Godsdeklaration och lastkontroll", guidance: "Stickprovskontrollera fraktsedlar, UN-märkning och lastsäkring vid utlastning." },
    ],
  },
];

export const SCOPE_OPTIONS: ScopeOption[] = [
  { id: "loc-gbg", category: "location", name: "Produktionsanläggning Göteborg", detail: "Huvudfabrik, Hall A–C" },
  { id: "loc-malmo", category: "location", name: "Centrallager Malmö", detail: "Logistik & utlastning" },
  { id: "loc-vasteras", category: "location", name: "Verkstad Västerås", detail: "Underhåll & bearbetning" },
  { id: "loc-sthlm", category: "location", name: "Huvudkontor Stockholm", detail: "Administration & ledning" },
  { id: "loc-orebro", category: "location", name: "Distributionshubb Örebro", detail: "Omlastning & fjärrtransport" },
  { id: "loc-lulea", category: "location", name: "Servicecenter Luleå", detail: "Fältservice & reservdelslager" },
  { id: "ast-cnc", category: "asset", name: "CNC-fräslinje #1–#4", detail: "Produktionsmaskiner" },
  { id: "ast-kem", category: "asset", name: "Kemikalieförråd & cisterner", detail: "Klass 1, invallat förråd" },
  { id: "ast-truck", category: "asset", name: "El- och motviktstruckar (12 st)", detail: "Intern transport" },
  { id: "ast-vent", category: "asset", name: "Processventilation & utsug", detail: "Hall A–B" },
  { id: "ast-tryck", category: "asset", name: "Tryckkärl & kompressorer", detail: "Kompressorrum" },
  { id: "ast-brand", category: "asset", name: "Sprinkler- & brandlarmsystem", detail: "Centrala skyddssystem" },
  { id: "ast-lyft", category: "asset", name: "Traverser & lyftanordningar", detail: "Hall A & verkstad" },
  { id: "ast-energi", category: "asset", name: "Solceller & värmeåtervinning", detail: "Energianläggning" },
  { id: "proc-prod", category: "process", name: "Skärande bearbetning & montering", detail: "Produktion" },
  { id: "proc-log", category: "process", name: "Godsintag & utlastning", detail: "Logistik" },
  { id: "proc-uh", category: "process", name: "Förebyggande underhåll", detail: "Teknik & service" },
  { id: "proc-avfall", category: "process", name: "Avfallshantering & miljöstation", detail: "Miljödrift" },
  { id: "proc-kem", category: "process", name: "Kemikalieinköp & riskbedömning", detail: "Inköp & HSE" },
  { id: "proc-brand", category: "process", name: "Heta arbeten & brandskyddsronder", detail: "Säkerhet" },
  { id: "proc-energi", category: "process", name: "Energiuppföljning & driftoptimering", detail: "Fastighet & drift" },
];

export const INITIAL_AUDITS: Audit[] = [
  {
    id: "aud-miljo-q4",
    title: "Q4 Kravutvärdering – Miljö & Kemikalier",
    description: "Intern efterlevnadskontroll av krav för kemikaliehantering och miljöstation i Göteborg.",
    auditor: "Karin Lindholm",
    plannedDate: "2026-12-12",
    createdAt: "2026-11-28T09:15:00Z",
    level: "requirement",
    scope: { locations: ["loc-gbg"], assets: ["ast-kem", "ast-vent"], processes: ["proc-avfall"] },
    summary: "Generellt god ordning i miljöstationen, men säkerhetsdatablad för skärvätska behöver uppdateras till svenska.",
    lawNotes: {
      mb: "Stickprov utförda tillsammans med miljösamordnare i Hall B.",
    },
    items: [
      { id: "i-1", lawId: "mb", lawCode: "SFS 1998:808", lawTitle: "Miljöbalken", requirementId: "mb-2-3", requirementRef: "2 kap. 3 §", title: "Försiktighetsprincipen och skyddsåtgärder", guidance: "Kontrollera att förebyggande skyddsåtgärder finns mot utsläpp till mark, vatten och luft.", status: "approved", notes: "Absorbenter och tätade golvbrunnar verifierade i miljöstationen.", scopeRefId: "loc-gbg" },
      { id: "i-2", lawId: "mb", lawCode: "SFS 1998:808", lawTitle: "Miljöbalken", requirementId: "mb-26-19", requirementRef: "26 kap. 19 §", title: "Egenkontroll och ansvarsfördelning", guidance: "Granska att organisatoriskt miljöansvar, kontrollprogram och driftjournaler är aktuella.", status: "approved", notes: "Driftjournal för processventilation signerad t.o.m. november.", scopeRefId: "ast-vent" },
      { id: "i-3", lawId: "mb", lawCode: "SFS 1998:808", lawTitle: "Miljöbalken", requirementId: "mb-15-11", requirementRef: "15 kap. 11 §", title: "Hantering och spårbarhet för farligt avfall", guidance: "Kontrollera sortering, märkning, transportdokument och rapportering till avfallsregistret.", status: "not_applicable", notes: "Extern transportör hanterar farligt avfall direkt vid separat anläggning.", scopeRefId: "proc-avfall" },
      { id: "i-4", lawId: "kifs-2017-7", lawCode: "KIFS 2017:7", lawTitle: "Kemiska produkter och biotekniska organismer", requirementId: "kifs-3-1", requirementRef: "3 kap. 1 §", title: "Märkning och svenska säkerhetsdatablad (SDB)", guidance: "Kontrollera att alla behållare är korrekt märkta och att aktuella SDB på svenska är lättåtkomliga.", status: "failed", notes: "SDB för skärvätska typ B saknas i svensk version i kemikaliepärmen.", scopeRefId: "ast-kem" },
      { id: "i-5", lawId: "kifs-2017-7", lawCode: "KIFS 2017:7", lawTitle: "Kemiska produkter och biotekniska organismer", requirementId: "kifs-4-2", requirementRef: "4 kap. 2 §", title: "Invallning och säker kemikalieförvaring", guidance: "Verifiera att flytande kemikalier står invallade, separerade efter reaktivitet och med saneringsutrustning.", status: "approved", notes: "Samtliga cisterner och fat i Klass 1-förrådet står på godkända uppsamlingskar.", scopeRefId: "ast-kem" },
      { id: "i-6", lawId: "kifs-2017-7", lawCode: "KIFS 2017:7", lawTitle: "Kemiska produkter och biotekniska organismer", requirementId: "kifs-5-1", requirementRef: "5 kap. 1 §", title: "Aktuell kemikalieförteckning per plats", guidance: "Stäm av stickprov i förråd mot registrerad kemikalieförteckning.", status: "unanswered", notes: "" },
    ],
  },
  {
    id: "aud-lag-malmo",
    title: "Årlig genomgång av kravkällor – Centrallager Malmö",
    description: "Övergripande efterlevnadskontroll på kravkällenivå för arbetsmiljö, brandskydd och truckflotta.",
    auditor: "Henrik Bergström",
    plannedDate: "2026-11-30",
    createdAt: "2026-11-10T13:00:00Z",
    level: "law",
    scope: { locations: ["loc-malmo"], assets: ["ast-truck"], processes: ["proc-log"] },
    summary: "Samtliga granskade kravkällor uppfyller ställda krav utan avvikelser.",
    lawNotes: {},
    items: [
      { id: "i-10", lawId: "aml", lawCode: "SFS 1977:1160", lawTitle: "Arbetsmiljölagen", title: "Arbetsmiljölagen", guidance: "Grundläggande skyldigheter för systematiskt arbetsmiljöarbete, introduktion och samverkan.", status: "approved", notes: "Skyddsrond och truckkortskontroll utan anmärkning.", scopeRefId: "loc-malmo" },
      { id: "i-11", lawId: "lso", lawCode: "SFS 2003:778", lawTitle: "Lag om skydd mot olyckor", title: "Lag om skydd mot olyckor", guidance: "Krav på systematiskt brandskyddsarbete (SBA), släckutrustning och beredskap.", status: "approved", notes: "SBA-rond genomförd Q4, fria utrymningsvägar vid alla lastkajer.", scopeRefId: "loc-malmo" },
      { id: "i-12", lawId: "afs-2023-11", lawCode: "AFS 2023:11", lawTitle: "Arbetsutrustning och personlig skyddsutrustning", title: "Arbetsutrustning och personlig skyddsutrustning", guidance: "Föreskrifter om användning, besiktning och skyddsanordningar för maskiner och skyddsutrustning.", status: "approved", notes: "Samtliga 12 truckar gaffeltestade och besiktigade.", scopeRefId: "ast-truck" },
    ],
  },
  {
    id: "aud-maskin-vasteras",
    title: "Maskinsäkerhetsutvärdering – Verkstad Västerås",
    description: "Planerad detaljutvärdering av maskinskydd, besiktningar och operatörsintroduktion.",
    auditor: "Sofia Ek",
    plannedDate: "2026-12-18",
    createdAt: "2026-12-01T08:30:00Z",
    level: "requirement",
    scope: { locations: ["loc-vasteras"], assets: ["ast-cnc", "ast-tryck"], processes: ["proc-prod", "proc-uh"] },
    summary: "",
    lawNotes: {},
    items: [
      { id: "i-20", lawId: "afs-2023-11", lawCode: "AFS 2023:11", lawTitle: "Arbetsutrustning och personlig skyddsutrustning", requirementId: "afs-2-4", requirementRef: "2 kap. 4 §", title: "Regelbunden kontroll och besiktning av utrustning", guidance: "Granska besiktningsintyg och underhållsloggar för maskiner, truckar och trycksatta anordningar.", status: "unanswered", notes: "" },
      { id: "i-21", lawId: "afs-2023-11", lawCode: "AFS 2023:11", lawTitle: "Arbetsutrustning och personlig skyddsutrustning", requirementId: "afs-2-8", requirementRef: "2 kap. 8 §", title: "Nödstopp och skyddsanordningar", guidance: "Stickprovskontrollera att nödstopp, ljusridåer och förreglade skydd fungerar utan förbikoppling.", status: "unanswered", notes: "" },
      { id: "i-22", lawId: "afs-2023-11", lawCode: "AFS 2023:11", lawTitle: "Arbetsutrustning och personlig skyddsutrustning", requirementId: "afs-15-3", requirementRef: "15 kap. 3 §", title: "Personlig skyddsutrustning (PSU)", guidance: "Verifiera att rätt PSU finns tillgänglig, används och underhålls enligt riskbedömning.", status: "unanswered", notes: "" },
      { id: "i-23", lawId: "aml", lawCode: "SFS 1977:1160", lawTitle: "Arbetsmiljölagen", requirementId: "aml-3-3", requirementRef: "3 kap. 3 §", title: "Introduktion och säkerhetsinstruktioner", guidance: "Säkerställ att operatörer fått dokumenterad utbildning för sina arbetsuppgifter och maskiner.", status: "unanswered", notes: "" },
    ],
  },
  {
    id: "aud-koncern-q1-2027",
    title: "Q1 2027 Koncernutvärdering – Miljö, Brand & Arbetsmiljö",
    description: "Bred utvärdering av kravkällor över huvudfabrik, lager och centrala processer inför årsrapportering.",
    auditor: "Karin Lindholm",
    plannedDate: "2027-02-18",
    createdAt: "2026-12-02T10:00:00Z",
    level: "law",
    scope: {
      locations: ["loc-gbg", "loc-malmo", "loc-sthlm"],
      assets: ["ast-kem", "ast-brand", "ast-vent", "ast-lyft"],
      processes: ["proc-prod", "proc-kem", "proc-brand", "proc-avfall"],
    },
    summary: "",
    lawNotes: {},
    items: [
      { id: "i-30", lawId: "mb", lawCode: "SFS 1998:808", lawTitle: "Miljöbalken", title: "Miljöbalken", guidance: "Övergripande miljökrav på egenkontroll, produktval, försiktighetsmått och farligt avfall.", status: "unanswered", notes: "" },
      { id: "i-31", lawId: "aml", lawCode: "SFS 1977:1160", lawTitle: "Arbetsmiljölagen", title: "Arbetsmiljölagen", guidance: "Grundläggande skyldigheter för systematiskt arbetsmiljöarbete, introduktion och samverkan.", status: "unanswered", notes: "" },
      { id: "i-32", lawId: "afs-2023-1", lawCode: "AFS 2023:1", lawTitle: "Systematiskt arbetsmiljöarbete (SAM)", title: "Systematiskt arbetsmiljöarbete (SAM)", guidance: "Detaljerade föreskrifter om arbetsmiljöpolicy, uppgiftsfördelning, riskbedömning och årlig uppföljning.", status: "unanswered", notes: "" },
      { id: "i-33", lawId: "lso", lawCode: "SFS 2003:778", lawTitle: "Lag om skydd mot olyckor", title: "Lag om skydd mot olyckor", guidance: "Krav på systematiskt brandskyddsarbete (SBA), släckutrustning och beredskap.", status: "unanswered", notes: "" },
      { id: "i-34", lawId: "lbe", lawCode: "SFS 2010:1011", lawTitle: "Lag om brandfarliga och explosiva varor", title: "Lag om brandfarliga och explosiva varor", guidance: "Tillstånd, föreståndare, explosionsskyddsdokument och klassningsplaner för brandfarlig vara.", status: "unanswered", notes: "" },
      { id: "i-35", lawId: "msbfs-2020-1", lawCode: "MSBFS 2020:1", lawTitle: "Cisterner och rörledningar för brandfarlig vätska", title: "Cisterner och rörledningar för brandfarlig vätska", guidance: "Krav på korrosionsskydd, överfyllnadsskydd och återkommande kontroll av cisterner.", status: "unanswered", notes: "" },
      { id: "i-36", lawId: "kifs-2017-7", lawCode: "KIFS 2017:7", lawTitle: "Kemiska produkter och biotekniska organismer", title: "Kemiska produkter och biotekniska organismer", guidance: "Regler om märkning, säkerhetsdatablad, invallning och aktuell kemikalieförteckning.", status: "unanswered", notes: "" },
    ],
  },
  {
    id: "aud-logistik-q2-2027",
    title: "Q2 2027 Kravutvärdering – Farligt gods & Logistik",
    description: "Planerad efterlevnadskontroll för ADR-S, lastkajer och kemikalietransporter i Örebro och Malmö.",
    auditor: "Henrik Bergström",
    plannedDate: "2027-05-14",
    createdAt: "2026-12-03T09:00:00Z",
    level: "requirement",
    scope: {
      locations: ["loc-orebro", "loc-malmo"],
      assets: ["ast-truck", "ast-brand"],
      processes: ["proc-log", "proc-kem"],
    },
    summary: "",
    lawNotes: {},
    items: [
      { id: "i-40", lawId: "adr-s", lawCode: "MSBFS 2024:10", lawTitle: "Transport av farligt gods på väg (ADR-S)", requirementId: "adr-1-8", requirementRef: "1.8.3", title: "Säkerhetsrådgivare och årsrapport", guidance: "Kontrollera giltigt förordnande för säkerhetsrådgivare och senaste årsrapporten.", status: "unanswered", notes: "" },
      { id: "i-41", lawId: "adr-s", lawCode: "MSBFS 2024:10", lawTitle: "Transport av farligt gods på väg (ADR-S)", requirementId: "adr-5-4", requirementRef: "5.4.1", title: "Godsdeklaration och lastkontroll", guidance: "Stickprovskontrollera fraktsedlar, UN-märkning och lastsäkring vid utlastning.", status: "unanswered", notes: "" },
      { id: "i-42", lawId: "lso", lawCode: "SFS 2003:778", lawTitle: "Lag om skydd mot olyckor", requirementId: "lso-2-2", requirementRef: "2 kap. 2 §", title: "Systematiskt brandskyddsarbete och utrustning", guidance: "Kontrollera brandsläckare, utrymningsvägar, branddörrar och senaste SBA-kontroll.", status: "unanswered", notes: "" },
    ],
  },
];