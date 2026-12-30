import { cleanup, mount, Text, View } from "nsh";
import { Button, TitleBar } from "nsh/base";
import { currentWindow, Window } from "nsh/desktop";
import {
  activeTab,
  disposeShellUi,
  lastError,
  refreshAll,
  setActiveTab,
  type ShellTab,
} from "./src/engine/store";
import { CopilotScreen } from "./src/screens/CopilotScreen";
import { RunScreen } from "./src/screens/RunScreen";
import { SettingsScreen } from "./src/screens/SettingsScreen";
import { ToolboxScreen } from "./src/screens/ToolboxScreen";
import {
  UiErrorBar,
  UiIcon,
  UiTabBar,
  type UiTabItem,
  windowSize,
} from "./src/ui";

const TABS: readonly UiTabItem[] = [
  { id: "run", label: "一键长草", testID: "nav-run" },
  { id: "copilot", label: "编队与策略", testID: "nav-copilot" },
  { id: "toolbox", label: "小工具", testID: "nav-toolbox" },
  { id: "settings", label: "设置", testID: "nav-settings" },
];

function currentScreen(tab: ShellTab) {
  if (tab === "copilot") return <CopilotScreen />;
  if (tab === "toolbox") return <ToolboxScreen />;
  if (tab === "settings") return <SettingsScreen />;
  return <RunScreen />;
}

function AppTitleBar() {
  return (
    <TitleBar testID="shell-titlebar" class="flex-row items-center px-[12px] bg-card h-[32px]">
      <Text class="text-[13px] leading-[18px] font-normal text-foreground">HAA</Text>
      <View class="flex-1" />
      <Button
        testID="titlebar-minimize"
        accessibilityLabel="最小化"
        onPress={() => currentWindow().minimize()}
        desktop={{ windowControl: "minimize" }}
        class="w-[30px] h-[24px] items-center justify-center rounded-[4px] bg-transparent hover:bg-accent"
      >
        <UiIcon name="minimize" size={12} colorToken="foreground" />
      </Button>
      <Button
        testID="titlebar-maximize"
        accessibilityLabel="最大化"
        onPress={() => {
          const win = currentWindow();
          win.setMode(win.state()?.mode === "maximized" ? "normal" : "maximized");
        }}
        desktop={{ windowControl: "maximize" }}
        class="w-[30px] h-[24px] items-center justify-center rounded-[4px] bg-transparent hover:bg-accent"
      >
        <UiIcon name="maximize" size={11} colorToken="foreground" />
      </Button>
      <Button
        testID="titlebar-close"
        accessibilityLabel="关闭"
        onPress={() => currentWindow().close()}
        desktop={{ windowControl: "close" }}
        class="w-[30px] h-[24px] items-center justify-center rounded-[4px] bg-transparent hover:bg-accent"
      >
        <UiIcon name="close" size={12} colorToken="foreground" />
      </Button>
    </TitleBar>
  );
}

function ShellRoot() {
  cleanup(() => disposeShellUi());

  return (
    <View class="flex-1 bg-card">
      <AppTitleBar />
      <UiTabBar
        testID="shell-tabs"
        accessibilityLabel="主导航"
        items={TABS}
        active={activeTab()}
        onSelect={(id) => setActiveTab(id as ShellTab)}
      />
      <If when={lastError()}>
        {(err) => (
          <UiErrorBar
            testID="shell-error"
            label={err()}
            actionLabel="重试"
            onAction={() => void refreshAll()}
          />
        )}
      </If>
      <View testID="work-area" class="flex-1 basis-0 bg-card pt-[12px]">
        {currentScreen(activeTab())}
      </View>
    </View>
  );
}

void refreshAll();

mount(() => (
  <Window
    id="main"
    title="HAA"
    titleBar={{ style: "hidden", controls: "app" }}
    defaultSize={{ width: windowSize.width, height: windowSize.height }}
    minSize={{ width: windowSize.minWidth, height: windowSize.minHeight }}
  >
    <ShellRoot />
  </Window>
));
