import { expect, open, test } from "nsh/test";
import type { LayoutTreeNode } from "nsh/test";
import { validateInputVerify, validateRuleExpression } from "./src/engine/rules";

test("renders 3-column run workspace, compiles preview commitment, and submits run", async () => {
  const app = await open("./App.tsx", { platform: "windows", width: 980, height: 660 });
  await app.waitFor("HAA");
  await app.waitFor("id:overview-ap");
  expect(app.enabled("id:btn-submit")).toBe(false);

  await app.press("id:btn-preview");
  await app.waitFor("id:commitment-card");
  expect(app.enabled("id:btn-submit")).toBe(true);

  await app.press("id:btn-submit");
  await app.waitFor("text:Succeeded");
});

test("navigates across all four WPF tabs including Select, Switch, Toolbox, and Settings Accordion", async () => {
  const app = await open("./App.tsx", { platform: "windows", width: 980, height: 660 });
  await app.waitFor("HAA");

  await app.press("id:task-select");
  await app.press("周常任务");
  await app.waitFor("无可配置项");

  await app.press("id:nav-toolbox");
  await app.waitFor("体力计算");
  await app.press("id:plan-allow-potions");
  await app.press("id:btn-run-plan");
  await app.waitFor("id:plan-result-card");
  await app.press("id:btn-send-plan-preview");
  await app.waitFor("id:commitment-card");

  await app.press("id:nav-settings");
  await app.waitFor("环境检查");
  await app.waitFor("事件明细");
  await app.waitFor("native_agent.handlers");

  await app.press("id:diagnostics-events-trigger");
  await app.waitFor("id:event-list", { state: "gone" });
  await app.press("id:diagnostics-events-trigger");
  await app.waitFor("id:event-list");
});

test("edits task input fields with verify validation and expands recursive childOptions", async () => {
  const app = await open("./App.tsx", { platform: "windows", width: 980, height: 660 });
  await app.waitFor("HAA");

  await app.waitFor("id:input-select_team-team_id");
  expect(app.value("id:input-select_team-team_id")).toBe("1");
  expect(app.enabled("id:btn-preview")).toBe(true);

  await app.clear("id:input-select_team-team_id");
  await app.type("id:input-select_team-team_id", "99");
  await app.waitFor("id:hint-select_team-team_id");
  expect(app.enabled("id:btn-preview")).toBe(false);

  await app.clear("id:input-select_team-team_id");
  await app.type("id:input-select_team-team_id", "5");
  await app.waitFor("id:hint-select_team-team_id", { state: "gone" });
  expect(app.enabled("id:btn-preview")).toBe(true);

  expect(app.shows("id:checkbox-potion_types-mini")).toBe(false);
  await app.press("id:option-use_potion_prompt");
  await app.waitFor("id:checkbox-potion_types-mini");
  await app.press("id:checkbox-potion_types-half");

  await app.press("id:btn-preview");
  await app.waitFor("id:commitment-card");
});

test("disables preview on empty queue, restores selection after delete, and re-enables on add", async () => {
  const app = await open("./App.tsx", { platform: "windows", width: 980, height: 660 });
  await app.waitFor("HAA");

  const findFirstRemove = (nodes: readonly LayoutTreeNode[]): string | null => {
    for (const node of nodes) {
      if (node.testID && node.testID.startsWith("queue-remove-")) {
        return node.testID;
      }
      const nested = findFirstRemove(node.children);
      if (nested) return nested;
    }
    return null;
  };

  const removeId = findFirstRemove(app.layoutTree());
  expect(removeId).not.toBe(null);
  await app.press(`id:${removeId}`);
  await app.waitFor("暂无任务");
  expect(app.enabled("id:btn-preview")).toBe(false);

  await app.press("id:task-select");
  await app.press("日常作战");
  await app.waitFor("id:input-select_team-team_id");
  expect(app.enabled("id:btn-preview")).toBe(true);
});

test("validates expressions on Copilot sub-tabs and auto-switches Preset to Custom on divergence", async () => {
  const app = await open("./App.tsx", { platform: "windows", width: 980, height: 660 });
  await app.waitFor("HAA");

  await app.press("id:nav-copilot");
  await app.waitFor("id:copilot-subtabs");
  expect(app.enabled("id:btn-apply-support-preset")).toBe(true);

  await app.press("id:preset-select");
  await app.press("text:活动加成优先");
  expect(app.value("id:rules-filter-input")).toBe("ar_lv >= 50 && skill >= 80");
  await app.press("id:btn-apply-support-preset");
  await app.waitFor("id:applied-support-card");
  expect(app.texts("id:applied-support-label").join(" ")).toContain("活动加成优先");

  await app.press("id:subtab-stop");
  await app.waitFor("id:rules-stop-input");
  await app.clear("id:rules-stop-input");
  await app.type("id:rules-stop-input", "(runs >= 3");
  await app.waitFor("id:rules-stop-error");
  expect(app.texts("id:rules-stop-status").join(" ")).toContain("语法错误");
  expect(app.enabled("id:btn-apply-support-preset")).toBe(false);

  await app.clear("id:rules-stop-input");
  await app.type("id:rules-stop-input", "runs >= 4 || remaining_ap < 25");
  await app.waitFor("id:rules-stop-error", { state: "gone" });
  expect(app.enabled("id:btn-apply-support-preset")).toBe(true);

  await app.press("id:btn-apply-support-preset");
  await app.waitFor("id:applied-support-card");
  expect(app.texts("id:applied-support-label").join(" ")).toContain("自定义");

  await app.press("id:btn-rules-preview");
  await app.waitFor("id:commitment-card");
});

test("filters virtualized inventory list in Toolbox tab and toggles queue checkboxes", async () => {
  const app = await open("./App.tsx", { platform: "windows", width: 980, height: 660 });
  await app.waitFor("HAA");

  expect(app.enabled("id:btn-preview")).toBe(true);
  await app.press("id:btn-clear-all");
  expect(app.enabled("id:btn-preview")).toBe(false);
  await app.press("id:btn-select-all");
  expect(app.enabled("id:btn-preview")).toBe(true);

  await app.press("id:nav-toolbox");
  await app.waitFor("id:inventory-list");
  await app.waitFor("text:微体力药");
  await app.waitFor("text:活动徽章");

  await app.type("id:inventory-filter-input", "活动");
  await app.waitFor("text:微体力药", { state: "gone" });
  expect(app.shows("text:活动徽章")).toBe(true);

  await app.clear("id:inventory-filter-input");
  await app.type("id:inventory-filter-input", "no_such_item_999");
  await app.waitFor("text:无匹配物品");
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
