// Client-side expression validator and preset templates for HAA-shell Rules & Task inputs.

export interface InputValidationResult {
  valid: boolean;
  hint: string | null;
}

const KNOWN_VERIFY_HINTS: Record<string, string> = {
  "^([1-9]|1[0-5])$": "Must be an integer from 1 to 15.",
  "^(0|[1-9]\\d*)$": "Must be a non-negative integer (0 or greater).",
  "^[1-9]\\d*$": "Must be a positive integer (1 or greater).",
  ".+\\.json$": "Must be a non-empty .json file path or name.",
  "^(?!\\d+$).+$": "Must be non-empty and cannot consist of digits only.",
  ".+": "Must not be empty.",
};

const REQUIRED_INPUT_FIELDS = new Set<string>([
  "custom_stage_dungeon.自定义关卡",
  "custom_stage_AP.关卡名称关键词",
  "custom_stage_Activity.兑换物种类",
]);

export function isRequiredCatalogInputField(optName?: string, fieldName?: string): boolean {
  if (!optName || !fieldName) return false;
  return REQUIRED_INPUT_FIELDS.has(`${optName}.${fieldName}`);
}

/**
 * Validates a catalog input field value against an optional regex `verify` pattern,
 * matching StrictOptionCompiler.IsInputValueValid / IsRequiredInputField semantics.
 */
export function validateInputVerify(
  value: string,
  verify?: string | null,
  defaultValue?: string | null,
  optName?: string,
  fieldName?: string,
): InputValidationResult {
  const required = isRequiredCatalogInputField(optName, fieldName);
  if (value.trim() === "" && required) {
    return { valid: false, hint: "This field is required." };
  }
  if (value === "" && (defaultValue ?? "") === "" && !required) {
    return { valid: true, hint: null };
  }
  if (!verify) {
    return { valid: true, hint: null };
  }
  const knownHint = KNOWN_VERIFY_HINTS[verify] ?? `Must match pattern ${verify}`;
  try {
    const regex = new RegExp(verify);
    if (!regex.test(value)) {
      return { valid: false, hint: knownHint };
    }
    return { valid: true, hint: null };
  } catch {
    return { valid: false, hint: `Invalid verify pattern: ${verify}` };
  }
}

export type RuleExpressionKind = "filter" | "score" | "stop_condition";

export interface RuleValidationResult {
  valid: boolean;
  errors: string[];
  tokenCount: number;
}

export interface SupportRulePreset {
  id: string;
  label: string;
  description: string;
  filter: string;
  score: string;
  stopCondition: string;
}

export const SUPPORT_RULE_PRESETS: readonly SupportRulePreset[] = [
  {
    id: "balanced_friend",
    label: "Balanced Friend Support",
    description: "Prefer friend supports at level >= 80; stop after 3 runs or low AP.",
    filter: "is_friend == true && level >= 80",
    score: "level * 2 + skill_level * 15 + is_friend * 100",
    stopCondition: "runs >= 3 || ap < 25",
  },
  {
    id: "high_bonus_event",
    label: "Max Event Bonus",
    description: "Filter for limit-broken 4-star+ event supports; stop on target drops or 6 runs.",
    filter: "rarity >= 4 && limit_break >= 1",
    score: "limit_break * 250 + np_level * 40 + level",
    stopCondition: "drops >= target_drops || runs >= 6 || ap < 15",
  },
  {
    id: "fast_clear_atk",
    label: "Fast Clear (Max ATK)",
    description: "Require high ATK and NP >= 2; stop on 20 min elapsed, failure, or 5 runs.",
    filter: "atk >= 12000 && np_level >= 2",
    score: "atk / 100 + np_level * 60 + skill_level * 20",
    stopCondition: "elapsed_min >= 20 || failures >= 1 || runs >= 5",
  },
];

type TokenKind =
  | "number"
  | "string"
  | "ident"
  | "bool"
  | "lparen"
  | "rparen"
  | "comma"
  | "unary"
  | "op";

interface ExprToken {
  kind: TokenKind;
  value: string;
  pos: number;
}

const KEYWORD_BOOL = new Set(["true", "false"]);
const KEYWORD_BINARY_OP = new Set(["and", "or"]);
const KEYWORD_UNARY_OP = new Set(["not"]);
const TWO_CHAR_OPS = new Set(["==", "!=", ">=", "<=", "&&", "||"]);
const ONE_CHAR_BINARY_OPS = new Set(["+", "-", "*", "/", "%", ">", "<"]);

function isIdentStart(ch: string): boolean {
  return (ch >= "a" && ch <= "z") || (ch >= "A" && ch <= "Z") || ch === "_";
}

function isIdentPart(ch: string): boolean {
  return isIdentStart(ch) || (ch >= "0" && ch <= "9") || ch === ".";
}

function isDigit(ch: string): boolean {
  return ch >= "0" && ch <= "9";
}

function tokenizeRuleExpression(expr: string): { tokens: ExprToken[]; errors: string[] } {
  const tokens: ExprToken[] = [];
  const errors: string[] = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];
    if (ch === " " || ch === "\t" || ch === "\n" || ch === "\r") {
      i++;
      continue;
    }

    if (ch === "(") {
      tokens.push({ kind: "lparen", value: "(", pos: i });
      i++;
      continue;
    }
    if (ch === ")") {
      tokens.push({ kind: "rparen", value: ")", pos: i });
      i++;
      continue;
    }
    if (ch === ",") {
      tokens.push({ kind: "comma", value: ",", pos: i });
      i++;
      continue;
    }

    if (ch === '"' || ch === "'") {
      const quote = ch;
      const start = i;
      i++;
      let closed = false;
      while (i < expr.length) {
        if (expr[i] === "\\" && i + 1 < expr.length) {
          i += 2;
          continue;
        }
        if (expr[i] === quote) {
          closed = true;
          i++;
          break;
        }
        i++;
      }
      if (!closed) {
        errors.push(`Unclosed string literal starting at position ${start + 1}.`);
        break;
      }
      tokens.push({ kind: "string", value: expr.slice(start, i), pos: start });
      continue;
    }

    const two = expr.slice(i, i + 2);
    if (TWO_CHAR_OPS.has(two)) {
      tokens.push({ kind: "op", value: two, pos: i });
      i += 2;
      continue;
    }

    if (ch === "=") {
      errors.push(`Use '==' for equality instead of single '=' at position ${i + 1}.`);
      tokens.push({ kind: "op", value: "==", pos: i });
      i++;
      continue;
    }

    if (ch === "&" || ch === "|") {
      errors.push(`Use '${ch}${ch}' instead of single '${ch}' at position ${i + 1}.`);
      tokens.push({ kind: "op", value: ch + ch, pos: i });
      i++;
      continue;
    }

    if (ch === "!") {
      tokens.push({ kind: "unary", value: "!", pos: i });
      i++;
      continue;
    }

    if (ONE_CHAR_BINARY_OPS.has(ch)) {
      tokens.push({ kind: "op", value: ch, pos: i });
      i++;
      continue;
    }

    if (isDigit(ch)) {
      const start = i;
      let dots = 0;
      while (i < expr.length && (isDigit(expr[i]) || expr[i] === ".")) {
        if (expr[i] === ".") {
          dots++;
          if (dots > 1) {
            errors.push(`Malformed number literal at position ${start + 1}.`);
            break;
          }
        }
        i++;
      }
      if (expr[i - 1] === ".") {
        errors.push(`Number cannot end with '.' at position ${i}.`);
      }
      tokens.push({ kind: "number", value: expr.slice(start, i), pos: start });
      continue;
    }

    if (isIdentStart(ch)) {
      const start = i;
      while (i < expr.length && isIdentPart(expr[i])) {
        i++;
      }
      const word = expr.slice(start, i);
      const lower = word.toLowerCase();
      if (KEYWORD_BOOL.has(lower)) {
        tokens.push({ kind: "bool", value: word, pos: start });
      } else if (KEYWORD_BINARY_OP.has(lower)) {
        tokens.push({ kind: "op", value: word, pos: start });
      } else if (KEYWORD_UNARY_OP.has(lower)) {
        tokens.push({ kind: "unary", value: word, pos: start });
      } else {
        tokens.push({ kind: "ident", value: word, pos: start });
      }
      continue;
    }

    errors.push(`Unexpected character '${ch}' at position ${i + 1}.`);
    i++;
  }

  return { tokens, errors };
}

/**
 * Validates Support Filter, Support Score, and `stop_condition.v1` expressions
 * for lexical tokens, balanced parentheses, and operator placement.
 */
export function validateRuleExpression(expr: string, kind: RuleExpressionKind): RuleValidationResult {
  const trimmed = expr.trim();
  if (trimmed.length === 0) {
    return { valid: false, errors: ["Expression cannot be empty."], tokenCount: 0 };
  }

  const { tokens, errors } = tokenizeRuleExpression(trimmed);
  const parenStack: Array<{ pos: number; prevWasIdent: boolean }> = [];
  let expectingOperand = true;
  let lastOpValue = "";
  let prevToken: ExprToken | null = null;

  for (const tok of tokens) {
    if (tok.kind === "lparen") {
      if (!expectingOperand) {
        if (prevToken?.kind === "ident") {
          // Allow function call syntax such as min(a, b) or max(a, b) or clamp(x, 0, 100).
          parenStack.push({ pos: tok.pos, prevWasIdent: true });
          expectingOperand = true;
          prevToken = tok;
          continue;
        }
        errors.push(`Missing operator before '(' at position ${tok.pos + 1}.`);
      }
      parenStack.push({ pos: tok.pos, prevWasIdent: false });
      expectingOperand = true;
      prevToken = tok;
      continue;
    }

    if (tok.kind === "rparen") {
      if (parenStack.length === 0) {
        errors.push(`Unmatched closing parenthesis ')' at position ${tok.pos + 1}.`);
      } else {
        const opened = parenStack.pop()!;
        if (prevToken?.kind === "lparen" && !opened.prevWasIdent) {
          errors.push(`Empty parentheses '()' at position ${opened.pos + 1}.`);
        } else if (expectingOperand && prevToken?.kind !== "lparen") {
          errors.push(`Incomplete expression before ')' at position ${tok.pos + 1}.`);
        }
      }
      expectingOperand = false;
      prevToken = tok;
      continue;
    }

    if (tok.kind === "comma") {
      if (parenStack.length === 0) {
        errors.push(`Unexpected ',' outside function arguments at position ${tok.pos + 1}.`);
      } else if (expectingOperand) {
        errors.push(`Missing expression before ',' at position ${tok.pos + 1}.`);
      }
      expectingOperand = true;
      lastOpValue = ",";
      prevToken = tok;
      continue;
    }

    if (tok.kind === "unary") {
      if (!expectingOperand) {
        errors.push(`Missing operator before unary '${tok.value}' at position ${tok.pos + 1}.`);
      }
      expectingOperand = true;
      lastOpValue = tok.value;
      prevToken = tok;
      continue;
    }

    if (tok.kind === "op") {
      if (expectingOperand) {
        if (tok.value === "+" || tok.value === "-") {
          // Unary + or - is valid when expecting an operand.
          expectingOperand = true;
          lastOpValue = tok.value;
          prevToken = tok;
          continue;
        }
        const afterInfo = prevToken && prevToken.kind !== "lparen"
          ? `after '${lastOpValue || prevToken.value}'`
          : "with missing left operand";
        errors.push(`Operator '${tok.value}' cannot appear ${afterInfo} (position ${tok.pos + 1}).`);
      }
      expectingOperand = true;
      lastOpValue = tok.value;
      prevToken = tok;
      continue;
    }

    // Operand: number | string | ident | bool
    if (!expectingOperand) {
      errors.push(`Missing operator before '${tok.value}' at position ${tok.pos + 1}.`);
    }
    expectingOperand = false;
    prevToken = tok;
  }

  for (const unclosed of parenStack) {
    errors.push(`Unclosed '(' at position ${unclosed.pos + 1}.`);
  }

  if (tokens.length > 0 && expectingOperand && errors.length === 0) {
    errors.push(`Expression cannot end with operator '${lastOpValue || prevToken?.value || ""}'.`);
  }

  if (kind === "stop_condition" && tokens.length === 1 && tokens[0].kind === "number") {
    errors.push("stop_condition.v1 should evaluate to a boolean condition (e.g. runs >= 3).");
  }

  return {
    valid: errors.length === 0,
    errors,
    tokenCount: tokens.length,
  };
}
