import { expect, open, test } from "nsh/test";
import { validateInputVerify, validateRuleExpression } from "./src/engine/rules";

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

test("edits task input fields with verify validation and expands recursive childOptions", async () => {
  const app = await open("./App.tsx", { platform: "windows", width: 960, height: 660 });
  await app.waitFor("HAA Shell");

  await app.press("label:Tasks");
  await app.waitFor("id:input-select_team-team_id");
  expect(app.value("id:input-select_team-team_id")).toBe("1");
  expect(app.enabled("id:tasks-preview-btn")).toBe(true);

  // Enter invalid team slot -> inline validation hint appears and Compile Preview disables.
  await app.clear("id:input-select_team-team_id");
  await app.type("id:input-select_team-team_id", "99");
  await app.waitFor("id:hint-select_team-team_id");
  expect(app.enabled("id:tasks-preview-btn")).toBe(false);

  // Fix team slot to valid value -> hint disappears and Compile Preview re-enables.
  await app.clear("id:input-select_team-team_id");
  await app.type("id:input-select_team-team_id", "5");
  await app.waitFor("id:hint-select_team-team_id", { state: "gone" });
  expect(app.enabled("id:tasks-preview-btn")).toBe(true);

  // Switch use_potion_prompt to Yes -> recursive child checkbox option appears.
  expect(app.shows("id:checkbox-potion_types-mini")).toBe(false);
  await app.press("id:option-use_potion_prompt");
  await app.waitFor("id:checkbox-potion_types-mini");
  await app.press("id:checkbox-potion_types-half");

  await app.press("id:tasks-preview-btn");
  await app.waitFor("id:commitment-card");
});

test("validates expressions on Rules tab and applies support preset to draft", async () => {
  const app = await open("./App.tsx", { platform: "windows", width: 960, height: 660 });
  await app.waitFor("HAA Shell");

  await app.press("label:Rules");
  await app.waitFor("Preset Templates");
  await app.waitFor("id:rules-formation-badge");
  expect(app.enabled("id:btn-apply-support-preset")).toBe(true);

  // Switch preset template.
  await app.press("id:preset-btn-high_bonus_event");
  expect(app.value("id:rules-filter-input")).toBe("ar_lv >= 50 && skill >= 80");

  // Introduce syntax error in stop_condition.v1 -> status becomes Invalid and Apply disables.
  await app.clear("id:rules-stop-input");
  await app.type("id:rules-stop-input", "(runs >= 3");
  await app.waitFor("id:rules-stop-error");
  expect(app.texts("id:rules-stop-status").join(" ")).toContain("Invalid");
  expect(app.enabled("id:btn-apply-support-preset")).toBe(false);

  // Restore valid expression and apply preset to draft.
  await app.clear("id:rules-stop-input");
  await app.type("id:rules-stop-input", "runs >= 4 || remaining_ap < 25");
  await app.waitFor("id:rules-stop-error", { state: "gone" });
  expect(app.enabled("id:btn-apply-support-preset")).toBe(true);

  await app.press("id:btn-apply-support-preset");
  await app.waitFor("id:applied-support-card");
  expect(app.texts("id:applied-support-card").join(" ")).toContain("haa_support_enabled=true");
  expect(app.texts("id:applied-support-card").join(" ")).toContain("haa_support_preset=high_bonus_event");

  await app.press("id:btn-rules-preview");
  await app.waitFor("id:commitment-card");
});

test("filters virtualized inventory list in Planner tab", async () => {
  const app = await open("./App.tsx", { platform: "windows", width: 960, height: 660 });
  await app.waitFor("HAA Shell");

  await app.press("label:Planner");
  await app.waitFor("id:inventory-list");
  await app.waitFor("text:Mini Stamina Drink");
  await app.waitFor("text:Event Medal");

  await app.type("id:inventory-filter-input", "event");
  await app.waitFor("text:Mini Stamina Drink", { state: "gone" });
  expect(app.shows("text:Event Medal")).toBe(true);

  await app.clear("id:inventory-filter-input");
  await app.type("id:inventory-filter-input", "no_such_item_999");
  await app.waitFor("text:No matching inventory items.");
});

test("rule expression validator and verify regex validator cover all required patterns", () => {
  expect(validateInputVerify("1", "^([1-9]|1[0-5])$").valid).toBe(true);
  expect(validateInputVerify("15", "^([1-9]|1[0-5])$").valid).toBe(true);
  expect(validateInputVerify("16", "^([1-9]|1[0-5])$").valid).toBe(false);
  expect(validateInputVerify("0", "^(0|[1-9]\\d*)$").valid).toBe(true);
  expect(validateInputVerify("0", "^[1-9]\\d*$").valid).toBe(false);
  expect(validateInputVerify("team.json", ".+\\.json$").valid).toBe(true);
  expect(validateInputVerify("123", "^(?!\\d+$).+$").valid).toBe(false);
  expect(validateInputVerify("alpha1", "^(?!\\d+$).+$").valid).toBe(true);
  expect(validateInputVerify("", ".+", "default_val").valid).toBe(false);
  expect(validateInputVerify("", "^([1-9]|1[0-5])$", "", "select_team", "输入队伍ID").valid).toBe(true);
  expect(validateInputVerify("", "^(?!\\d+$).+$", "", "custom_stage_Activity", "兑换物种类").valid).toBe(false);

  expect(validateRuleExpression("is_friend && level >= 80", "filter").valid).toBe(true);
  expect(validateRuleExpression('char ~= ".*"', "filter").valid).toBe(true);
  expect(validateRuleExpression("level * 2 + max(skill, 1) * 15", "score").valid).toBe(true);
  expect(validateRuleExpression('drops["medal"] >= 10 || (remaining_ap < 25 && runs >= 3)', "stop_condition").valid).toBe(true);
  expect(validateRuleExpression("rarity >= 4", "filter").valid).toBe(false);
  expect(validateRuleExpression("is_friend == true && level >= 80", "filter").valid).toBe(false);
  expect(validateRuleExpression("true", "filter").valid).toBe(false);
  expect(validateRuleExpression('drops[""] >= 10', "stop_condition").valid).toBe(false);
  expect(validateRuleExpression("min()", "score").valid).toBe(false);
  expect(validateRuleExpression("runs = 3", "stop_condition").valid).toBe(false);
  expect(validateRuleExpression("runs >= && remaining_ap < 25", "stop_condition").valid).toBe(false);
  expect(validateRuleExpression("(runs >= 3))", "stop_condition").valid).toBe(false);
});
