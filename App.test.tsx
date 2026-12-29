import { expect, open, test } from "nsh/test";

test("renders overview, compiles preview commitment, and submits run", async () => {
  const app = await open("./App.tsx", { platform: "windows", width: 960, height: 660 });
  await app.waitFor("HAA Shell");
  await app.waitFor("id:overview-ap");
  expect(app.enabled("id:btn-submit")).toBe(false);

  await app.press("id:btn-preview");
  await app.waitFor("id:commitment-card");
  expect(app.enabled("id:btn-submit")).toBe(true);

  await app.press("id:btn-submit");
  await app.waitFor("role:button[Submit]");
  await app.waitFor("text:Succeeded");
});

test("navigates across Tasks, Planner, and Diagnostics including Select and Switch", async () => {
  const app = await open("./App.tsx", { platform: "windows", width: 960, height: 660 });
  await app.waitFor("HAA Shell");

  await app.press("label:Tasks");
  await app.waitFor("Data-Driven Task Builder");
  await app.press("label:Task Entry");
  await app.press("Weekly Missions");
  await app.waitFor("This task has no selectable options.");

  await app.press("label:Planner");
  await app.waitFor("AP Planner");
  await app.press("id:plan-allow-potions");
  await app.press("id:btn-run-plan");
  await app.waitFor("id:plan-result-card");
  await app.press("id:btn-send-plan-preview");
  await app.waitFor("id:commitment-card");

  await app.press("label:Diagnostics");
  await app.waitFor("Health Checks");
  await app.waitFor("Execution Events");
  await app.waitFor("native_agent.handlers");
});
