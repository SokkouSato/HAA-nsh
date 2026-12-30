import { Canvas, token, type CanvasRenderingContext2D } from "nsh";

export type UiIconName =
  | "check"
  | "chevron-down"
  | "chevron-up"
  | "plus"
  | "arrow-up"
  | "arrow-down"
  | "trash"
  | "search"
  | "refresh"
  | "gear"
  | "minimize"
  | "maximize"
  | "close";

export type UiIconColorToken =
  | "foreground"
  | "muted-foreground"
  | "accent-text"
  | "primary-foreground"
  | "destructive";

export interface UiIconProps {
  name: UiIconName;
  size?: number;
  colorToken?: UiIconColorToken;
  color?: string;
  strokeWidth?: number;
  class?: string;
}

function drawGlyph(cx: CanvasRenderingContext2D, name: UiIconName): void {
  cx.beginPath();
  switch (name) {
    case "check":
      cx.moveTo(4.5, 10.5);
      cx.lineTo(8.5, 14.5);
      cx.lineTo(15.5, 6);
      break;
    case "chevron-down":
      cx.moveTo(5.5, 7.5);
      cx.lineTo(10, 12.5);
      cx.lineTo(14.5, 7.5);
      break;
    case "chevron-up":
      cx.moveTo(5.5, 12.5);
      cx.lineTo(10, 7.5);
      cx.lineTo(14.5, 12.5);
      break;
    case "plus":
      cx.moveTo(10, 4.5);
      cx.lineTo(10, 15.5);
      cx.moveTo(4.5, 10);
      cx.lineTo(15.5, 10);
      break;
    case "arrow-up":
      cx.moveTo(10, 15.5);
      cx.lineTo(10, 4.5);
      cx.moveTo(5.5, 9);
      cx.lineTo(10, 4.5);
      cx.lineTo(14.5, 9);
      break;
    case "arrow-down":
      cx.moveTo(10, 4.5);
      cx.lineTo(10, 15.5);
      cx.moveTo(5.5, 11);
      cx.lineTo(10, 15.5);
      cx.lineTo(14.5, 11);
      break;
    case "trash":
      cx.moveTo(4, 6);
      cx.lineTo(16, 6);
      cx.moveTo(8, 6);
      cx.lineTo(8, 4.2);
      cx.lineTo(12, 4.2);
      cx.lineTo(12, 6);
      cx.moveTo(5.6, 6);
      cx.lineTo(6.4, 15.8);
      cx.lineTo(13.6, 15.8);
      cx.lineTo(14.4, 6);
      cx.moveTo(8.7, 9);
      cx.lineTo(8.9, 13.2);
      cx.moveTo(11.3, 9);
      cx.lineTo(11.1, 13.2);
      break;
    case "search":
      cx.arc(8.8, 8.8, 4.5, 0, Math.PI * 2);
      cx.stroke();
      cx.beginPath();
      cx.moveTo(12.2, 12.2);
      cx.lineTo(16, 16);
      break;
    case "refresh": {
      const start = -Math.PI * 0.22;
      const end = Math.PI * 1.45;
      cx.arc(10, 10, 5, start, end);
      cx.stroke();
      cx.beginPath();
      const tipX = 10 + 5 * Math.cos(start);
      const tipY = 10 + 5 * Math.sin(start);
      cx.moveTo(tipX - 3.0, tipY - 0.5);
      cx.lineTo(tipX + 0.3, tipY + 0.4);
      cx.lineTo(tipX + 0.7, tipY - 2.9);
      break;
    }
    case "gear": {
      cx.arc(10, 10, 4.2, 0, Math.PI * 2);
      cx.stroke();
      cx.beginPath();
      cx.arc(10, 10, 1.8, 0, Math.PI * 2);
      cx.stroke();
      cx.beginPath();
      for (let i = 0; i < 8; i++) {
        const angle = (i * Math.PI) / 4;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        cx.moveTo(10 + 4.3 * cos, 10 + 4.3 * sin);
        cx.lineTo(10 + 6.2 * cos, 10 + 6.2 * sin);
      }
      break;
    }
    case "minimize":
      cx.moveTo(4.5, 10.5);
      cx.lineTo(15.5, 10.5);
      break;
    case "maximize":
      cx.rect(5, 5, 10, 10);
      break;
    case "close":
      cx.moveTo(5.2, 5.2);
      cx.lineTo(14.8, 14.8);
      cx.moveTo(14.8, 5.2);
      cx.lineTo(5.2, 14.8);
      break;
  }
  cx.stroke();
}

export function UiIcon(props: UiIconProps) {
  const size = () => props.size ?? 14;
  return (
    <Canvas
      class={props.class}
      style={{ pointerEvents: "none", width: size(), height: size() }}
      draw={(cx, { width }) => {
        const scale = width / 20;
        cx.save();
        cx.scale(scale, scale);
        cx.strokeStyle = props.color ?? token(props.colorToken ?? "foreground");
        cx.lineWidth = props.strokeWidth ?? 1.8;
        cx.lineCap = "round";
        cx.lineJoin = "round";
        drawGlyph(cx, props.name);
        cx.restore();
      }}
    />
  );
}
