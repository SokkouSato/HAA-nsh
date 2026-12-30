import { expect, open, test } from "nsh/test";
import type { LayoutTreeNode } from "nsh/test";
import { control, fieldAction, pageAction, rowColumn, space } from "./src/ui/theme";

const WINDOW = { platform: "windows", width: 980, height: 660 } as const;

async function openShell() {
  const app = await open("./App.tsx", WINDOW);
  await app.waitFor("HAA");
  return app;
}

test("top underline tabs stay aligned and keep constant width when selected", async () => {
  const app = await openShell();

  const ids = ["nav-run", "nav-copilot", "nav-toolbox", "nav-settings"];
  const before = ids.map((id) => app.layout(`id:${id}`));
  for (const frame of before) expect(frame).not.toBe(null);

  const y0 = before[0]!.y;
  const h0 = before[0]!.height;
  for (const frame of before) {
    expect(Math.abs(frame!.y - y0)).toBeLessThan(0.5);
    expect(Math.abs(frame!.height - h0)).toBeLessThan(0.5);
    expect(frame!.clipped).toBe(false);
  }

  // Selecting a tab must never bold text and alter its width.
  const runWidthIdle = before[0]!.width;
  const copilotWidthIdle = before[1]!.width;
  await app.press("id:nav-copilot");
  await app.waitFor("id:btn-apply-support-preset");
  const runAfter = app.layout("id:nav-run");
  const copilotAfter = app.layout("id:nav-copilot");
  expect(Math.abs((runAfter?.width ?? 0) - runWidthIdle)).toBeLessThan(0.5);
  expect(Math.abs((copilotAfter?.width ?? 0) - copilotWidthIdle)).toBeLessThan(0.5);
});

test("three-column run workspace sits aligned with evenly spaced bottom buttons", async () => {
  const app = await openShell();
  await app.waitFor("id:btn-preview");

  const logRow = app.layout("id:run-log-title-row");
  const logActions = app.layout("id:run-log-actions");
  const preview = app.layout("id:btn-preview");
  const submit = app.layout("id:btn-submit");
  for (const frame of [logRow, logActions, preview, submit]) expect(frame).not.toBe(null);

  expect(preview?.clipped).toBe(false);
  expect(submit?.clipped).toBe(false);
  expect(Math.abs((preview?.y ?? 0) - (submit?.y ?? 0))).toBeLessThan(0.5);
  expect(Math.abs((preview?.height ?? 0) - (submit?.height ?? 0))).toBeLessThan(0.5);

  const gapBetween = (submit?.x ?? 0) - ((preview?.x ?? 0) + (preview?.width ?? 0));
  expect(Math.abs(gapBetween - space.sm)).toBeLessThan(1);

  const rowRight = (logRow?.x ?? 0) + (logRow?.width ?? 0);
  const actionsRight = (logActions?.x ?? 0) + (logActions?.width ?? 0);
  expect(actionsRight).toBeLessThanOrEqual(rowRight + 0.5);
});

test("queue row actions form one right-aligned group centred on the row", async () => {
  const app = await openShell();
  await app.press("id:task-select");
  await app.press("周常任务");
  await app.waitFor("无可配置项");

  const findKey = (nodes: readonly LayoutTreeNode[]): string | null => {
    for (const node of nodes) {
      const id = node.testID;
      if (id && id.startsWith("queue-up-")) return id.slice("queue-up-".length);
      const found = findKey(node.children);
      if (found) return found;
    }
    return null;
  };
  const key = findKey(app.layoutTree()) ?? "";
  expect(key.length).toBeGreaterThan(0);

  const row = app.layout(`id:queue-row-${key}`);
  const group = app.layout(`id:queue-actions-${key}`);
  const up = app.layout(`id:queue-up-${key}`);
  const down = app.layout(`id:queue-down-${key}`);
  const remove = app.layout(`id:queue-remove-${key}`);
  for (const frame of [row, group, up, down, remove]) expect(frame).not.toBe(null);

  const rowRight = (row?.x ?? 0) + (row?.width ?? 0);
  const groupRight = (group?.x ?? 0) + (group?.width ?? 0);
  expect(groupRight).toBeLessThanOrEqual(rowRight + 0.5);

  const heights = [up, down, remove].map((f) => f?.height ?? 0);
  for (const h of heights) expect(Math.abs(h - heights[0])).toBeLessThan(0.5);

  const rowMiddle = (row?.y ?? 0) + (row?.height ?? 0) / 2;
  const groupMiddle = (group?.y ?? 0) + (group?.height ?? 0) / 2;
  expect(Math.abs(rowMiddle - groupMiddle)).toBeLessThan(1);
});

test("copilot toolbar aligns preset control and apply button on center axis", async () => {
  const app = await openShell();
  await app.press("id:nav-copilot");
  await app.waitFor("id:btn-apply-support-preset");

  const preset = app.layout("id:preset-select-control");
  const button = app.layout("id:btn-apply-support-preset");
  expect(preset).not.toBe(null);
  expect(button).not.toBe(null);

  const presetCenterY = (preset?.y ?? 0) + (preset?.height ?? 0) / 2;
  const buttonCenterY = (button?.y ?? 0) + (button?.height ?? 0) / 2;
  expect(Math.abs(presetCenterY - buttonCenterY)).toBeLessThan(1.5);
  expect((button?.x ?? 0) - ((preset?.x ?? 0) + (preset?.width ?? 0))).toBeGreaterThanOrEqual(8);
  expect(button?.clipped).toBe(false);
});

test("toolbox 205px rail + 1px divider, AP inputs align, and inventory counts share right edge", async () => {
  const app = await openShell();
  await app.press("id:nav-toolbox");
  await app.waitFor("id:btn-run-plan");

  const rail = app.layout("id:toolbox-rail");
  const divider = app.layout("id:toolbox-divider");
  expect(Math.abs((rail?.width ?? 0) - 205)).toBeLessThan(0.5);
  expect(Math.abs((divider?.width ?? 0) - 1)).toBeLessThan(0.5);

  const row = app.layout("id:planner-title-row");
  const zone = app.layout("id:planner-title-actions");
  const btn = app.layout("id:btn-run-plan");
  expect(btn?.clipped).toBe(false);
  expect((zone?.x ?? 0) + (zone?.width ?? 0)).toBeLessThanOrEqual((row?.x ?? 0) + (row?.width ?? 0) + 0.5);
  expect(btn?.width).toBeGreaterThanOrEqual(control.compactHeight);
  expect(pageAction.trailing).toBe(24);

  const ap1 = app.layout("id:plan-current-ap");
  const ap2 = app.layout("id:plan-max-ap");
  const ap3 = app.layout("id:plan-horizon");
  expect(Math.abs((ap1?.y ?? 0) - (ap2?.y ?? 0))).toBeLessThan(0.5);
  expect(Math.abs((ap2?.y ?? 0) - (ap3?.y ?? 0))).toBeLessThan(0.5);

  const ids = ["potion_mini", "potion_half", "coin_medal"];
  const frames = ids.map((id) => app.layout(`id:inventory-count-${id}`));
  expect(frames).not.toContain(null);
  const rights = frames.map((f) => (f?.x ?? 0) + (f?.width ?? 0));
  for (const r of rights) expect(Math.abs(r - rights[0])).toBeLessThan(1);
  expect(rowColumn.count).toContain("w-[64px]");
});

test("the three window buttons hover with the same neutral wash", async () => {
  const app = await openShell();

  const ids = ["titlebar-minimize", "titlebar-maximize", "titlebar-close"];
  for (const id of ids) expect(app.viewStyle(`id:${id}`)?.backgroundColor ?? null).toBe(null);

  await app.hover("id:titlebar-close");
  expect(app.viewStyle("id:titlebar-close")?.backgroundColor ?? null).not.toBe(null);
  expect(app.viewStyle("id:titlebar-minimize")?.backgroundColor ?? null).toBe(null);
});
