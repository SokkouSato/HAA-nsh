// Typed contracts mirroring HAA-engine's JSON-RPC stdio wire format (camelCase).

export interface HostPingResult {
  ok: boolean;
  transportMode: string;
  allowRun: boolean;
  allowConfigWrite: boolean;
  allowScreen: boolean;
  serverTimeUtc: string;
}

export interface DiagnosticCheck {
  id: string;
  category: string;
  status: string;
  message: string;
  detail?: string | null;
}

export interface DiagnosticReport {
  ok: boolean;
  overallStatus: string;
  installHash: string;
  pipeName: string;
  checks: DiagnosticCheck[];
}

export interface CatalogOptionCase {
  name: string;
  label: string;
  childOptions?: string[];
}

export interface CatalogInputField {
  name: string;
  label?: string;
  default?: string;
  pipelineType?: string;
  verify?: string | null;
}

export interface CatalogOptionSpec {
  name: string;
  type: string;
  label?: string;
  defaultCase?: string | null;
  defaultCases?: string[];
  cases?: CatalogOptionCase[];
  inputs?: CatalogInputField[];
}

export interface TaskCapabilitySummary {
  entry?: string;
  supportsFormation?: boolean;
  supportTargetNode?: string | null;
  supportsCombatScript?: boolean;
  supportsChallengeGoal?: boolean;
  supportsTeam?: boolean;
  replacedHiddenOptions?: string[] | null;
  advancedOptions?: string[] | null;
}

export interface CatalogTaskSpec {
  entry: string;
  stableId?: string | null;
  name: string;
  label?: string;
  options: string[];
  capabilities?: TaskCapabilitySummary | string[] | null;
}

export function getReplacedHiddenOptions(task: CatalogTaskSpec | null | undefined): Set<string> {
  const caps = task?.capabilities;
  if (!caps || Array.isArray(caps)) return new Set();
  return new Set(caps.replacedHiddenOptions ?? []);
}

export function getTaskCapabilityLabels(task: CatalogTaskSpec | null | undefined): string[] {
  const caps = task?.capabilities;
  if (!caps) return [];
  if (Array.isArray(caps)) return caps;
  const labels: string[] = [];
  if (caps.supportsFormation) labels.push("formation");
  if (caps.supportsCombatScript) labels.push("combat-script");
  if (caps.supportsChallengeGoal) labels.push("goal");
  if (caps.supportsTeam) labels.push("team");
  return labels;
}

export function taskSupportsFormation(task: CatalogTaskSpec | null | undefined): boolean {
  const caps = task?.capabilities;
  if (!caps || Array.isArray(caps)) return false;
  return Boolean(
    caps.supportsFormation &&
      (caps.supportTargetNode === undefined || Boolean(caps.supportTargetNode)),
  );
}

export interface CatalogDescribeResult {
  version: string;
  languageCode: string;
  tasks: CatalogTaskSpec[];
  options: Record<string, CatalogOptionSpec>;
}

export interface ResourceMetric {
  value: number;
  upperLimit?: number | null;
  updatedAtUtc?: string | null;
  isFresh?: boolean;
}

export interface AppStateSnapshot {
  ap?: ResourceMetric | null;
  stone?: number | ResourceMetric | null;
  coin?: number | ResourceMetric | null;
  rf?: number | ResourceMetric | null;
  dp?: ResourceMetric | null;
}

export interface RunBudget {
  maxSpentAp?: number | null;
  maxRuns?: number | null;
  allowPremium: boolean;
  maxMiniPotions: number;
  maxHalfPotions: number;
  maxFullPotions: number;
}

export interface RunReceipt {
  intentId: string;
  contentDigest: string;
  terminalState: string;
  reasonCode: string;
  message: string;
  finishedAtUtc: string;
}

export interface RunIntentSummary {
  intentId: string;
  contentDigest: string;
  state: string;
  createdAtUtc: string;
  updatedAtUtc: string;
  receipt?: RunReceipt | null;
}

export interface EngineStateSnapshot {
  installHash: string;
  pipeName: string;
  appState: AppStateSnapshot;
  activeIntentId?: string | null;
  activeState?: string | null;
  activeRun?: RunIntentSummary | null;
  recentIntents: RunIntentSummary[];
  lastEventSeq: number;
}

export interface OptionValue {
  value?: string | null;
  selectedCases?: string[];
  inputs?: Record<string, string>;
}

export interface TaskDraft {
  taskEntry: string;
  options?: Record<string, OptionValue>;
  maxRuns?: number | null;
  maxSpentAp?: number | null;
}

export interface RunDraft {
  tasks: TaskDraft[];
  budget?: Partial<RunBudget>;
  deviceId?: string | null;
  playerSpaceId?: string | null;
  languageCode?: string | null;
  notes?: string | null;
}

export interface CompileIssue {
  code: string;
  severity: string;
  taskEntry?: string | null;
  optionName?: string | null;
  message: string;
}

export interface CompiledTaskCommitment {
  entry: string;
  name: string;
  resolvedSelections: Record<string, string>;
}

export interface CompiledCommitment {
  previewId: string;
  contentDigest: string;
  interfaceVersion: string;
  languageCode: string;
  playerSpaceId: string;
  tasks: CompiledTaskCommitment[];
  budget: RunBudget;
  policy: {
    strictMode: boolean;
    closeController: boolean;
    scriptsStripped: boolean;
    strippedFields: string[];
  };
  warnings: CompileIssue[];
  expiresAtUtc: string;
}

export interface RunPreviewResult {
  ok: boolean;
  commitment?: CompiledCommitment | null;
  errors: CompileIssue[];
  warnings: CompileIssue[];
}

export interface RunSubmitResult {
  ok: boolean;
  errorCode?: string | null;
  message?: string | null;
  intentId?: string | null;
  state?: string | null;
  idempotentReplay: boolean;
  contentDigest?: string | null;
}

export interface RunCancelResult {
  ok: boolean;
  errorCode?: string | null;
  message?: string | null;
  intentId?: string | null;
  state?: string | null;
  forceRequested: boolean;
}

export interface RunEventRecord {
  seq: number;
  intentId: string;
  eventType: string;
  state: string;
  reasonCode: string;
  message: string;
  occurredAtUtc: string;
}

export interface EventsReadResult {
  events: RunEventRecord[];
  nextAfterSeq: number;
  hasMore: boolean;
  latestReceipt?: RunReceipt | null;
}

export interface InventoryItemRecord {
  itemId: string;
  name?: string | null;
  category?: string | null;
  quantity: number;
}

export interface InventorySpaceResult {
  playerSpaceId: string;
  items: InventoryItemRecord[];
}

export interface InventoryQueryResult {
  ok: boolean;
  totalSpacesMatched: number;
  spaces: InventorySpaceResult[];
  truncated: boolean;
}

export interface ApPlanStageRun {
  stageId: string;
  label: string;
  count?: number;
  apCost: number;
  runs?: number;
  subtotalAp?: number;
}

export interface ApPlanResult {
  estimatedApMin: number;
  estimatedApMax: number;
  minutesToFullMin: number;
  minutesToFullMax: number;
  runs: ApPlanStageRun[];
  totalSpentAp: number;
  expectedRemainingAp: number;
  warnings: string[];
  suggestedDraft?: RunDraft | null;
}

export interface ApPlanRequest {
  currentAp: number;
  maxAp: number;
  horizonMinutes?: number;
  allowPotions?: boolean;
  stages?: Array<{
    stageId: string;
    label: string;
    apCost: number;
    utility?: number;
    taskEntry?: string | null;
    taskOptions?: Record<string, OptionValue>;
  }>;
  languageCode?: string;
}
