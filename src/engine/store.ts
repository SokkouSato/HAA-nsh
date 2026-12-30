// Single-owner reactive store for HAA Shell.
import { computed, signal } from "nsh";
import {
  SUPPORT_RULE_PRESETS,
  validateInputVerify,
  validateRuleExpression,
} from "./rules";
import {
  type EngineTransport,
  InMemoryDemoTransport,
  resolveAutoLaunchConfig,
  resolveLiveLaunchConfig,
  SubprocessStdioTransport,
} from "./transport";
import {
  type ApPlanResult,
  type CatalogDescribeResult,
  type CatalogTaskSpec,
  type CompiledCommitment,
  type DiagnosticReport,
  type EngineStateSnapshot,
  type EventsReadResult,
  getReplacedHiddenOptions,
  type InventoryItemRecord,
  type OptionValue,
  type RunDraft,
  type RunEventRecord,
  taskSupportsFormation,
} from "./types";

export type ShellTab = "overview" | "tasks" | "planner" | "rules" | "diagnostics";

export interface VisibleOptionNode {
  name: string;
  depth: number;
}

export interface AppliedSupportPreset {
  presetId: string;
  label: string;
  filter: string;
  score: string;
  stopCondition: string;
}

let transport: EngineTransport | null = null;
let pollActive = false;
let storeEpoch = 0;
let autoProbePending = false;
let autoFallbackCompleted = false;
let eventsReadChain: Promise<unknown> = Promise.resolve();

function isTerminalRunState(state?: string | null): boolean {
  return state === "Succeeded" || state === "Failed" || state === "Stopped" || state === "OutcomeUnknown";
}

function getTransport(): EngineTransport {
  if (transport) return transport;
  const liveCfg = resolveLiveLaunchConfig();
  if (liveCfg) {
    autoProbePending = false;
    transport = new SubprocessStdioTransport(liveCfg);
    return transport;
  }
  if (!autoFallbackCompleted) {
    const autoCfg = resolveAutoLaunchConfig();
    if (autoCfg) {
      autoProbePending = true;
      transport = new SubprocessStdioTransport(autoCfg, undefined, 4000);
      return transport;
    }
  }
  autoProbePending = false;
  transport = new InMemoryDemoTransport();
  return transport;
}

const activeTabSig = signal<ShellTab>("overview");
const transportModeSig = signal<"live" | "demo">("demo");
const connectedSig = signal(false);
const busySig = signal(false);
const cancelBusySig = signal(false);
const errorSig = signal<string | null>(null);
const statusTextSig = signal("Initializing");

const stateSig = signal<EngineStateSnapshot | null>(null);
const catalogSig = signal<CatalogDescribeResult | null>(null);
const diagnosticsSig = signal<DiagnosticReport | null>(null);
const inventorySig = signal<InventoryItemRecord[]>([]);
const eventsSig = signal<RunEventRecord[]>([]);
const eventCursorSig = signal(0);

const selectedTaskSig = signal<string>("Combat.Entry");
const optionChoicesSig = signal<Record<string, string>>({});
const checkboxChoicesSig = signal<Record<string, string[]>>({});
const inputValuesSig = signal<Record<string, string>>({});
const allowPotionsSig = signal(false);
const previewCommitmentSig = signal<CompiledCommitment | null>(null);
const lastIntentIdSig = signal<string | null>(null);
const lastIntentStateSig = signal<string | null>(null);

const planCurrentApSig = signal("92");
const planMaxApSig = signal("120");
const planHorizonSig = signal("60");
const planResultSig = signal<ApPlanResult | null>(null);
const inventoryFilterSig = signal("");

const defaultPreset = SUPPORT_RULE_PRESETS[0];
const selectedPresetIdSig = signal(defaultPreset.id);
const supportFilterExprSig = signal(defaultPreset.filter);
const supportScoreExprSig = signal(defaultPreset.score);
const stopConditionExprSig = signal(defaultPreset.stopCondition);
const appliedSupportPresetSig = signal<AppliedSupportPreset | null>(null);

export const activeTab = () => activeTabSig();
export const transportMode = () => transportModeSig();
export const isConnected = () => connectedSig();
export const isBusy = () => busySig();
export const isCancelBusy = () => cancelBusySig();
export const lastError = () => errorSig();
export const statusText = () => statusTextSig();
export const engineState = () => stateSig();
export const catalogData = () => catalogSig();
export const diagnosticsData = () => diagnosticsSig();
export const inventoryItems = () => inventorySig();
export const eventRecords = () => eventsSig();
export const selectedTaskEntry = () => selectedTaskSig();
export const optionChoices = () => optionChoicesSig();
export const checkboxChoices = () => checkboxChoicesSig();
export const inputValues = () => inputValuesSig();
export const allowPotions = () => allowPotionsSig();
export const previewCommitment = () => previewCommitmentSig();
export const lastIntentId = () => lastIntentIdSig();
export const lastIntentState = () => lastIntentStateSig();
export const planCurrentAp = () => planCurrentApSig();
export const planMaxAp = () => planMaxApSig();
export const planHorizon = () => planHorizonSig();
export const planResult = () => planResultSig();
export const inventoryFilter = () => inventoryFilterSig();

export const selectedPresetId = () => selectedPresetIdSig();
export const supportFilterExpr = () => supportFilterExprSig();
export const supportScoreExpr = () => supportScoreExprSig();
export const stopConditionExpr = () => stopConditionExprSig();
export const appliedSupportPreset = () => appliedSupportPresetSig();

export const supportFilterValidation = computed(() =>
  validateRuleExpression(supportFilterExprSig(), "filter"),
);
export const supportScoreValidation = computed(() =>
  validateRuleExpression(supportScoreExprSig(), "score"),
);
export const stopConditionValidation = computed(() =>
  validateRuleExpression(stopConditionExprSig(), "stop_condition"),
);

export const hasOutcomeUnknown = computed(() => {
  const snap = stateSig();
  const active = snap?.activeState ?? snap?.activeRun?.state;
  const recent = snap?.recentIntents?.some((r) => r.state === "OutcomeUnknown") ?? false;
  return active === "OutcomeUnknown" || lastIntentStateSig() === "OutcomeUnknown" || recent;
});

export function setActiveTab(tab: ShellTab): void {
  activeTabSig.set(tab);
}

export function setSelectedTask(entry: string): void {
  selectedTaskSig.set(entry);
  previewCommitmentSig.set(null);
}

export function setOptionChoice(optionName: string, value: string): void {
  optionChoicesSig.update((prev) => ({ ...prev, [optionName]: value }));
  previewCommitmentSig.set(null);
}

export function setCheckboxCases(optionName: string, cases: string[]): void {
  checkboxChoicesSig.update((prev) => ({ ...prev, [optionName]: cases }));
  previewCommitmentSig.set(null);
}

export function toggleCheckboxCase(optionName: string, caseName: string): void {
  const cat = catalogSig();
  const current = resolveEffectiveCheckboxCases(cat, optionName, checkboxChoicesSig());
  const exists = current.includes(caseName);
  const nextSet = new Set(exists ? current.filter((c) => c !== caseName) : [...current, caseName]);
  const ordered = (cat?.options[optionName]?.cases ?? [])
    .map((c) => c.name)
    .filter((name) => nextSet.has(name));
  // Preserve any custom case names not present in catalog order.
  for (const name of nextSet) {
    if (!ordered.includes(name)) ordered.push(name);
  }
  setCheckboxCases(optionName, ordered);
}

export function setInputValue(optionName: string, fieldName: string, value: string): void {
  const key = `${optionName}.${fieldName}`;
  inputValuesSig.update((prev) => ({ ...prev, [key]: value }));
  previewCommitmentSig.set(null);
}

export function setAllowPotions(enabled: boolean): void {
  allowPotionsSig.set(enabled);
}

export function setPlanInputs(field: "current" | "max" | "horizon", value: string): void {
  if (field === "current") planCurrentApSig.set(value);
  else if (field === "max") planMaxApSig.set(value);
  else planHorizonSig.set(value);
}

export function setInventoryFilter(query: string): void {
  inventoryFilterSig.set(query);
}

export function selectSupportPreset(presetId: string): void {
  const preset = SUPPORT_RULE_PRESETS.find((p) => p.id === presetId);
  if (!preset) return;
  selectedPresetIdSig.set(preset.id);
  supportFilterExprSig.set(preset.filter);
  supportScoreExprSig.set(preset.score);
  stopConditionExprSig.set(preset.stopCondition);
}

export function setRuleExpression(field: "filter" | "score" | "stop", value: string): void {
  if (field === "filter") supportFilterExprSig.set(value);
  else if (field === "score") supportScoreExprSig.set(value);
  else stopConditionExprSig.set(value);
}

export function applySupportPresetToDraft(): boolean {
  const cat = catalogSig();
  const taskSpec = cat?.tasks.find((t) => t.entry === selectedTaskSig()) ?? null;
  if (!taskSupportsFormation(taskSpec)) {
    errorSig.set("Selected task does not support formation/support presets.");
    return false;
  }
  if (
    !supportFilterValidation().valid ||
    !supportScoreValidation().valid ||
    !stopConditionValidation().valid
  ) {
    errorSig.set("Fix rule syntax errors before applying the support preset.");
    return false;
  }
  const presetMeta = SUPPORT_RULE_PRESETS.find((p) => p.id === selectedPresetIdSig());
  errorSig.set(null);
  appliedSupportPresetSig.set({
    presetId: selectedPresetIdSig(),
    label: presetMeta?.label ?? selectedPresetIdSig(),
    filter: supportFilterExprSig().trim(),
    score: supportScoreExprSig().trim(),
    stopCondition: stopConditionExprSig().trim(),
  });
  previewCommitmentSig.set(null);
  statusTextSig.set(`Applied support preset '${selectedPresetIdSig()}' to ${selectedTaskSig()}`);
  return true;
}

export function resolveEffectiveOptionCase(
  cat: CatalogDescribeResult | null,
  optName: string,
  choices: Record<string, string>,
): string | null {
  const spec = cat?.options[optName];
  if (!spec || (spec.type !== "select" && spec.type !== "switch")) return null;
  const explicit = choices[optName];
  if (explicit !== undefined && explicit !== "") return explicit;
  if (spec.defaultCase) return spec.defaultCase;
  const cases = spec.cases ?? [];
  const leafCases = cases.filter((c) => !c.childOptions || c.childOptions.length === 0);
  const preferred = leafCases.find((c) => c.name === "金币n3" || c.name === "coin.n3");
  if (preferred) return preferred.name;
  if (leafCases.length > 0) return leafCases[0].name;
  return cases[0]?.name ?? null;
}

export function resolveEffectiveCheckboxCases(
  cat: CatalogDescribeResult | null,
  optName: string,
  choices: Record<string, string[]>,
): string[] {
  const spec = cat?.options[optName];
  if (!spec || spec.type !== "checkbox") return [];
  if (Object.prototype.hasOwnProperty.call(choices, optName)) {
    return choices[optName];
  }
  if (spec.defaultCases && spec.defaultCases.length > 0) {
    return spec.defaultCases;
  }
  if (spec.defaultCase) {
    return [spec.defaultCase];
  }
  return [];
}

export function resolveInputFieldValue(
  cat: CatalogDescribeResult | null,
  optName: string,
  fieldName: string,
  values: Record<string, string>,
): string {
  const key = `${optName}.${fieldName}`;
  if (Object.prototype.hasOwnProperty.call(values, key)) {
    return values[key];
  }
  const spec = cat?.options[optName];
  const field = spec?.inputs?.find((f) => f.name === fieldName);
  return field?.default ?? "";
}

/** Walks task options recursively in depth-first order for currently active cases. */
export function resolveVisibleOptions(
  cat: CatalogDescribeResult | null,
  taskSpec: CatalogTaskSpec | null | undefined,
  choices: Record<string, string>,
  cbChoices: Record<string, string[]>,
): VisibleOptionNode[] {
  if (!cat || !taskSpec) return [];
  const hidden = getReplacedHiddenOptions(taskSpec);
  const visited = new Set<string>();
  const result: VisibleOptionNode[] = [];

  const visit = (optName: string, depth: number) => {
    if (hidden.has(optName) || visited.has(optName)) return;
    const spec = cat.options[optName];
    if (!spec) return;
    visited.add(optName);
    result.push({ name: optName, depth });

    if (spec.type === "select" || spec.type === "switch") {
      const effective = resolveEffectiveOptionCase(cat, optName, choices);
      const chosenCase = spec.cases?.find((c) => c.name === effective);
      for (const childOpt of chosenCase?.childOptions ?? []) {
        visit(childOpt, depth + 1);
      }
    } else if (spec.type === "checkbox") {
      const selected = resolveEffectiveCheckboxCases(cat, optName, cbChoices);
      for (const caseName of selected) {
        const chosenCase = spec.cases?.find((c) => c.name === caseName);
        for (const childOpt of chosenCase?.childOptions ?? []) {
          visit(childOpt, depth + 1);
        }
      }
    }
  };

  for (const optName of taskSpec.options) {
    visit(optName, 0);
  }
  return result;
}

export const hasInvalidVisibleInputs = computed(() => {
  const cat = catalogSig();
  const taskSpec = cat?.tasks.find((t) => t.entry === selectedTaskSig()) ?? null;
  const visible = resolveVisibleOptions(cat, taskSpec, optionChoicesSig(), checkboxChoicesSig());
  const inVals = inputValuesSig();
  for (const node of visible) {
    const spec = cat?.options[node.name];
    if (spec?.type !== "input") continue;
    for (const field of spec.inputs ?? []) {
      const val = resolveInputFieldValue(cat, node.name, field.name, inVals);
      if (!validateInputVerify(val, field.verify, field.default, node.name, field.name).valid) {
        return true;
      }
    }
  }
  return false;
});

export function buildCurrentDraft(): RunDraft {
  const entry = selectedTaskSig();
  const cat = catalogSig();
  const taskSpec = cat?.tasks.find((t) => t.entry === entry);
  const choices = optionChoicesSig();
  const cbChoices = checkboxChoicesSig();
  const inVals = inputValuesSig();
  const options: Record<string, OptionValue> = {};

  const visible = resolveVisibleOptions(cat, taskSpec, choices, cbChoices);
  for (const node of visible) {
    const optName = node.name;
    const spec = cat?.options[optName];
    if (!spec) continue;

    if (spec.type === "select" || spec.type === "switch") {
      const effective = resolveEffectiveOptionCase(cat, optName, choices);
      if (effective) {
        options[optName] = { value: effective };
      }
    } else if (spec.type === "checkbox") {
      const selected = resolveEffectiveCheckboxCases(cat, optName, cbChoices);
      const edited = Object.prototype.hasOwnProperty.call(cbChoices, optName);
      if (selected.length > 0 || edited) {
        options[optName] = { selectedCases: selected };
      }
    } else if (spec.type === "input") {
      const inputsMap: Record<string, string> = {};
      for (const field of spec.inputs ?? []) {
        const key = `${optName}.${field.name}`;
        const edited = Object.prototype.hasOwnProperty.call(inVals, key);
        const val = edited ? inVals[key] : (field.default ?? "");
        // Match StrictOptionCompiler: only attach inputs when spec.type === "input"
        // and the field is non-empty or explicitly edited by the user.
        if (edited || val !== "") {
          inputsMap[field.name] = val;
        }
      }
      if (Object.keys(inputsMap).length > 0) {
        options[optName] = { inputs: inputsMap };
      }
    }
  }

  const appliedPreset = appliedSupportPresetSig();
  if (taskSupportsFormation(taskSpec) && appliedPreset) {
    const enabledSpec = cat?.options["haa_support_enabled"];
    const enabledCase =
      enabledSpec?.cases?.find((c) => c.name.toLowerCase() === "true")?.name ?? "true";
    options["haa_support_enabled"] = { value: enabledCase };
    options["haa_support_preset"] = { value: appliedPreset.presetId };
  }

  return {
    tasks: [{ taskEntry: entry, options }],
    budget: {
      maxSpentAp: 75,
      maxRuns: 3,
      allowPremium: false,
      maxMiniPotions: 0,
      maxHalfPotions: 0,
      maxFullPotions: 0,
    },
    languageCode: "zh_cn",
  };
}

function mergeEvents(prev: RunEventRecord[], incoming: RunEventRecord[]): RunEventRecord[] {
  if (incoming.length === 0) return prev;
  const bySeq = new Map<number, RunEventRecord>();
  for (const evt of prev) {
    bySeq.set(evt.seq, evt);
  }
  for (const evt of incoming) {
    bySeq.set(evt.seq, evt);
  }
  return [...bySeq.values()].sort((a, b) => a.seq - b.seq).slice(-200);
}

function serializedReadEvents(
  limit: number,
  waitTimeoutMs: number,
  epoch = storeEpoch,
  explicitAfterSeq?: number,
): Promise<EventsReadResult> {
  const run = async (): Promise<EventsReadResult> => {
    if (epoch !== storeEpoch) {
      return { events: [], nextAfterSeq: eventCursorSig(), hasMore: false, latestReceipt: null };
    }
    const t = getTransport();
    const afterSeq = explicitAfterSeq ?? eventCursorSig();
    const res = await t.readEvents(afterSeq, limit, waitTimeoutMs);
    if (epoch !== storeEpoch) return res;
    if (explicitAfterSeq === 0) {
      eventsSig.set(mergeEvents([], res.events));
      eventCursorSig.set(res.nextAfterSeq);
    } else {
      if (res.events.length > 0) {
        eventsSig.update((prev) => mergeEvents(prev, res.events));
      }
      if (res.nextAfterSeq > eventCursorSig()) {
        eventCursorSig.set(res.nextAfterSeq);
      }
    }
    return res;
  };
  const next = eventsReadChain.then(run, run);
  eventsReadChain = next.catch(() => undefined);
  return next;
}

export async function refreshAll(): Promise<void> {
  let t = getTransport();
  const epoch = storeEpoch;
  transportModeSig.set(t.mode);
  errorSig.set(null);
  busySig.set(true);
  try {
    let ping;
    try {
      ping = await t.ping();
      if (autoProbePending) {
        autoProbePending = false;
        if (t instanceof SubprocessStdioTransport) {
          t.setDefaultTimeoutMs(15000);
        }
      }
    } catch (probeErr) {
      if (!autoProbePending) {
        throw probeErr;
      }
      if (epoch !== storeEpoch) return;
      autoProbePending = false;
      autoFallbackCompleted = true;
      t.dispose();
      t = new InMemoryDemoTransport();
      transport = t;
      transportModeSig.set("demo");
      ping = await t.ping();
    }
    if (epoch !== storeEpoch) return;
    connectedSig.set(ping.ok);
    const [cat, snap, diag, inv] = await Promise.all([
      t.catalog("zh_cn"),
      t.state(),
      t.diagnose(),
      t.inventoryQuery(),
      serializedReadEvents(100, 0, epoch, 0),
    ]);
    if (epoch !== storeEpoch) return;
    catalogSig.set(cat);
    stateSig.set(snap);
    diagnosticsSig.set(diag);
    inventorySig.set(inv.spaces.flatMap((s) => s.items));
    if (cat.tasks.length > 0 && !cat.tasks.some((x) => x.entry === selectedTaskSig())) {
      selectedTaskSig.set(cat.tasks[0].entry);
    }
    const ap = snap.appState?.ap;
    if (ap) {
      planCurrentApSig.set(String(ap.value));
      if (ap.upperLimit) planMaxApSig.set(String(ap.upperLimit));
    }
    statusTextSig.set(t.mode === "live" ? "Connected to HAA-engine (stdio RPC)" : "Ready (Demo mode)");
  } catch (err) {
    connectedSig.set(false);
    errorSig.set(err instanceof Error ? err.message : String(err));
    statusTextSig.set("Connection failed");
  } finally {
    busySig.set(false);
  }
}

export async function pollEventsOnce(waitTimeoutMs = 5000): Promise<void> {
  if (pollActive || autoProbePending || !connectedSig()) return;
  pollActive = true;
  try {
    await serializedReadEvents(100, waitTimeoutMs, storeEpoch);
  } catch (err) {
    errorSig.set(err instanceof Error ? err.message : String(err));
  } finally {
    pollActive = false;
  }
}

export async function previewDraft(customDraft?: RunDraft): Promise<void> {
  if (!customDraft && hasInvalidVisibleInputs()) {
    errorSig.set("Fix invalid task input fields before compiling preview.");
    return;
  }
  const t = getTransport();
  errorSig.set(null);
  busySig.set(true);
  try {
    const draft = customDraft ?? buildCurrentDraft();
    const res = await t.preview(draft);
    if (res.ok && res.commitment) {
      previewCommitmentSig.set(res.commitment);
      statusTextSig.set(`Preview compiled: ${res.commitment.contentDigest.slice(0, 18)}`);
    } else {
      previewCommitmentSig.set(null);
      const firstErr = res.errors[0];
      errorSig.set(firstErr ? `${firstErr.code}: ${firstErr.message}` : "Preview compilation failed.");
    }
  } catch (err) {
    errorSig.set(err instanceof Error ? err.message : String(err));
  } finally {
    busySig.set(false);
  }
}

async function watchIntentUntilTerminal(intentId: string, epoch: number): Promise<void> {
  for (let i = 0; i < 14400; i++) {
    if (epoch !== storeEpoch || !transport) return;
    try {
      const ev = await serializedReadEvents(100, 500, epoch);
      if (epoch !== storeEpoch || !transport) return;
      const matchEvt = [...ev.events].reverse().find((e) => e.intentId === intentId && isTerminalRunState(e.state));
      const snap = await getTransport().state();
      if (epoch !== storeEpoch || !transport) return;
      stateSig.set(snap);
      const receiptState = ev.latestReceipt?.intentId === intentId ? ev.latestReceipt.terminalState : null;
      const activeId = snap.activeIntentId ?? snap.activeRun?.intentId;
      const activeState = snap.activeState ?? snap.activeRun?.state;
      const snapState =
        activeId === intentId
          ? (activeState ?? null)
          : snap.recentIntents.find((r) => r.intentId === intentId)?.state ?? null;
      const resolved = matchEvt?.state ?? receiptState ?? snapState;
      if (resolved) {
        lastIntentStateSig.set(resolved);
        if (isTerminalRunState(resolved)) {
          statusTextSig.set(`Run ${intentId} ${resolved}`);
          return;
        }
      }
    } catch {
      if (epoch !== storeEpoch || !transport) return;
    }
  }
}

export async function submitPreviewedRun(): Promise<void> {
  const commitment = previewCommitmentSig();
  if (!commitment) {
    errorSig.set("Compile a preview commitment before submitting.");
    return;
  }
  const t = getTransport();
  const epoch = storeEpoch;
  errorSig.set(null);
  busySig.set(true);
  try {
    const key = `shell_${Date.now()}_${commitment.previewId}`;
    const res = await t.submit(commitment.contentDigest, key);
    if (res.ok) {
      lastIntentIdSig.set(res.intentId ?? null);
      lastIntentStateSig.set(res.state ?? null);
      statusTextSig.set(`Submitted ${res.intentId ?? ""} (${res.state ?? "Pending"})`);
      await serializedReadEvents(100, 0, epoch);
      if (res.intentId && !isTerminalRunState(res.state)) {
        void watchIntentUntilTerminal(res.intentId, epoch);
      }
    } else {
      errorSig.set(`${res.errorCode ?? "SUBMIT_FAILED"}: ${res.message ?? "Submit failed."}`);
    }
  } catch (err) {
    errorSig.set(err instanceof Error ? err.message : String(err));
  } finally {
    busySig.set(false);
  }
}

export async function cancelActiveRun(force: boolean): Promise<void> {
  const snap = stateSig();
  const intentId = snap?.activeIntentId ?? snap?.activeRun?.intentId ?? lastIntentIdSig();
  if (!intentId) return;
  const t = getTransport();
  cancelBusySig.set(true);
  errorSig.set(null);
  try {
    const res = await t.cancel(intentId, force);
    if (res.ok) {
      lastIntentStateSig.set(res.state ?? "Stopped");
      statusTextSig.set(res.message ?? "Cancel requested.");
    } else {
      errorSig.set(`${res.errorCode ?? "CANCEL_FAILED"}: ${res.message ?? "Cancel failed."}`);
    }
  } catch (err) {
    errorSig.set(err instanceof Error ? err.message : String(err));
  } finally {
    cancelBusySig.set(false);
  }
}

export async function runApPlan(): Promise<void> {
  const t = getTransport();
  errorSig.set(null);
  busySig.set(true);
  try {
    const currentAp = Math.max(0, Number.parseInt(planCurrentApSig(), 10) || 0);
    const maxAp = Math.max(1, Number.parseInt(planMaxApSig(), 10) || 120);
    const horizonMinutes = Math.max(0, Number.parseInt(planHorizonSig(), 10) || 0);
    const stageOpt = catalogData()?.options["choose_stage_AP"];
    const leafCases = (stageOpt?.cases ?? []).filter((c) => !c.childOptions || c.childOptions.length === 0);
    const picked: typeof leafCases = [];
    const coinCase = leafCases.find((c) => c.name === "金币n3" || c.name === "coin.n3");
    const expCase = leafCases.find((c) => c.name === "经验n3" || c.name === "exp.n3");
    if (coinCase) picked.push(coinCase);
    if (expCase) picked.push(expCase);
    for (const c of leafCases) {
      if (picked.length >= 2) break;
      if (!picked.some((p) => p.name === c.name)) picked.push(c);
    }
    const stages =
      picked.length > 0
        ? picked.map((c, idx) => ({
            stageId: c.name,
            label: c.label || c.name,
            apCost: 25,
            utility: idx === 0 ? 25 : 22,
            taskEntry: "Combat.Entry",
            taskOptions: { choose_stage_AP: { value: c.name } },
          }))
        : [
            { stageId: "coin.n3", label: "Coin Quest (AP 25)", apCost: 25, utility: 25, taskEntry: "Combat.Entry" },
            { stageId: "exp.n3", label: "EXP Quest (AP 25)", apCost: 25, utility: 22, taskEntry: "Combat.Entry" },
          ];
    const res = await t.planAp({
      currentAp,
      maxAp,
      horizonMinutes,
      allowPotions: allowPotionsSig(),
      stages,
      languageCode: "en_us",
    });
    planResultSig.set(res);
    statusTextSig.set(`AP plan computed: ${res.totalSpentAp} AP across ${res.runs.length} stage(s)`);
  } catch (err) {
    errorSig.set(err instanceof Error ? err.message : String(err));
  } finally {
    busySig.set(false);
  }
}

export async function sendPlanToPreview(): Promise<void> {
  const draft = planResultSig()?.suggestedDraft;
  if (!draft) {
    errorSig.set("No suggested draft available from the current AP plan.");
    return;
  }
  await previewDraft(draft);
  setActiveTab("overview");
}

export function disposeStore(): void {
  storeEpoch++;
  autoProbePending = false;
  autoFallbackCompleted = false;
  if (transport) {
    transport.dispose();
    transport = null;
  }
}
