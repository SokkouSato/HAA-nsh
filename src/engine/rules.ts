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
    filter: "is_friend && level >= 80",
    score: "level * 2 + skill * 15 + is_friend * 100",
    stopCondition: "runs >= 3 || remaining_ap < 25",
  },
  {
    id: "high_bonus_event",
    label: "Max Event Bonus",
    description: "Filter supports by AR level >= 50 and skill >= 80; stop on target drops or 6 runs.",
    filter: "ar_lv >= 50 && skill >= 80",
    score: "ar_lv * 3 + sa_lv * 40 + level",
    stopCondition: 'drops["event_medal"] >= 500 || runs >= 6 || remaining_ap < 15',
  },
  {
    id: "fast_clear_atk",
    label: "Fast Clear (Max ATK)",
    description: "Require high ATK and SA level >= 2; stop on 1200s elapsed, 2 potions, or 5 runs.",
    filter: "atk >= 12000 && sa_lv >= 2",
    score: "atk / 100 + sa_lv * 60 + skill * 20",
    stopCondition: "elapsed_sec >= 1200 || potions_used >= 2 || runs >= 5",
  },
];

type TokenKind =
  | "number"
  | "string"
  | "ident"
  | "bool"
  | "lparen"
  | "rparen"
  | "lbracket"
  | "rbracket"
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
const TWO_CHAR_OPS = new Set(["==", "!=", ">=", "<=", "&&", "||", "~=", "!~"]);
const ONE_CHAR_BINARY_OPS = new Set(["+", "-", "*", "/", "%", ">", "<"]);
const STRING_ONLY_OPS = new Set(["~=", "!~"]);
const STRING_CMP_OPS = new Set(["==", "!=", "~=", "!~"]);
const LOGICAL_OPS = new Set(["&&", "||", "and", "or"]);

const SUPPORT_NUMERIC_FIELDS = new Set([
  "hp",
  "atk",
  "lv",
  "level",
  "skl",
  "skill",
  "sa",
  "sal",
  "salv",
  "sa_lv",
  "s_a_lv",
  "arlv",
  "ar_lv",
  "slv",
  "slevel",
  "sskl",
  "sskill",
  "shp",
  "satk",
  "frd",
  "friend",
  "isfriend",
  "is_friend",
]);

const SUPPORT_STRING_FIELDS = new Set(["char", "character", "ar", "areff", "elem", "element"]);
const SCORE_FUNCTIONS = new Set(["min", "max"]);
const STOP_CONDITION_FIELDS = new Set([
  "spent_ap",
  "runs",
  "remaining_ap",
  "potions_used",
  "elapsed_sec",
]);

type OperandType = "number" | "string" | "string_field" | "bool";

function isIdentStart(ch: string): boolean {
  return (ch >= "a" && ch <= "z") || (ch >= "A" && ch <= "Z") || ch === "_";
}

function isIdentPart(ch: string): boolean {
  return isIdentStart(ch) || (ch >= "0" && ch <= "9");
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
    if (ch === "[") {
      tokens.push({ kind: "lbracket", value: "[", pos: i });
      i++;
      continue;
    }
    if (ch === "]") {
      tokens.push({ kind: "rbracket", value: "]", pos: i });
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

function isStringOperand(type: OperandType | null): boolean {
  return type === "string" || type === "string_field";
}

/**
 * Validates Support Filter, Support Score, and `stop_condition.v1` expressions
 * for lexical tokens, balanced parentheses, operator placement, and domain allowlists.
 */
export function validateRuleExpression(expr: string, kind: RuleExpressionKind): RuleValidationResult {
  const trimmed = expr.trim();
  if (trimmed.length === 0) {
    return { valid: false, errors: ["Expression cannot be empty."], tokenCount: 0 };
  }

  const { tokens, errors } = tokenizeRuleExpression(trimmed);
  const parenStack: Array<{ pos: number; prevWasIdent: boolean; argCount: number }> = [];
  let expectingOperand = true;
  let lastOpValue = "";
  let prevToken: ExprToken | null = null;
  let lastOperandType: OperandType | null = null;
  let pendingBinaryOp: string | null = null;
  let pendingLeftType: OperandType | null = null;

  const checkStandaloneStringAtBoundary = (boundaryLabel: string) => {
    if (!expectingOperand && isStringOperand(lastOperandType) && !pendingBinaryOp) {
      errors.push(`String expression requires comparison operator before ${boundaryLabel}.`);
    }
  };

  for (let idx = 0; idx < tokens.length; idx++) {
    const tok = tokens[idx];

    if (tok.kind === "lparen") {
      if (!expectingOperand) {
        if (prevToken?.kind === "ident") {
          const fnName = prevToken.value.toLowerCase();
          if (kind !== "score" || !SCORE_FUNCTIONS.has(fnName)) {
            errors.push(`Function '${prevToken.value}(...)' is not allowed in ${kind} expressions.`);
          }
          parenStack.push({ pos: tok.pos, prevWasIdent: true, argCount: 0 });
          expectingOperand = true;
          lastOperandType = null;
          pendingBinaryOp = null;
          pendingLeftType = null;
          prevToken = tok;
          continue;
        }
        errors.push(`Missing operator before '(' at position ${tok.pos + 1}.`);
      }
      parenStack.push({ pos: tok.pos, prevWasIdent: false, argCount: 0 });
      expectingOperand = true;
      lastOperandType = null;
      prevToken = tok;
      continue;
    }

    if (tok.kind === "rparen") {
      checkStandaloneStringAtBoundary("')'");
      if (parenStack.length === 0) {
        errors.push(`Unmatched closing parenthesis ')' at position ${tok.pos + 1}.`);
      } else {
        const opened = parenStack.pop()!;
        if (prevToken?.kind === "lparen") {
          if (opened.prevWasIdent) {
            errors.push(`Function call requires at least 1 argument at position ${opened.pos + 1}.`);
          } else {
            errors.push(`Empty parentheses '()' at position ${opened.pos + 1}.`);
          }
        } else if (expectingOperand) {
          errors.push(`Incomplete expression before ')' at position ${tok.pos + 1}.`);
        }
      }
      expectingOperand = false;
      lastOperandType = "number";
      pendingBinaryOp = null;
      pendingLeftType = null;
      prevToken = tok;
      continue;
    }

    if (tok.kind === "comma") {
      checkStandaloneStringAtBoundary("','");
      const top = parenStack[parenStack.length - 1];
      if (!top || !top.prevWasIdent) {
        errors.push(`Unexpected ',' outside function arguments at position ${tok.pos + 1}.`);
      } else if (expectingOperand) {
        errors.push(`Missing expression before ',' at position ${tok.pos + 1}.`);
      } else {
        top.argCount++;
      }
      expectingOperand = true;
      lastOpValue = ",";
      lastOperandType = null;
      pendingBinaryOp = null;
      pendingLeftType = null;
      prevToken = tok;
      continue;
    }

    if (tok.kind === "lbracket" || tok.kind === "rbracket") {
      errors.push(`Unexpected '${tok.value}' at position ${tok.pos + 1}.`);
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
          expectingOperand = true;
          lastOpValue = tok.value;
          prevToken = tok;
          continue;
        }
        const afterInfo =
          prevToken && prevToken.kind !== "lparen"
            ? `after '${lastOpValue || prevToken.value}'`
            : "with missing left operand";
        errors.push(`Operator '${tok.value}' cannot appear ${afterInfo} (position ${tok.pos + 1}).`);
      } else {
        if (STRING_ONLY_OPS.has(tok.value)) {
          if (kind !== "filter") {
            errors.push(`Operator '${tok.value}' is only allowed in filter expressions.`);
          } else if (!isStringOperand(lastOperandType)) {
            errors.push(`Operator '${tok.value}' requires a string field or string literal.`);
          }
        } else if (LOGICAL_OPS.has(tok.value.toLowerCase())) {
          if (isStringOperand(lastOperandType)) {
            errors.push(`String expression requires comparison operator before '${tok.value}'.`);
          }
        } else if (!STRING_CMP_OPS.has(tok.value) && isStringOperand(lastOperandType)) {
          errors.push(`Operator '${tok.value}' cannot be used with string operand.`);
        }
        pendingBinaryOp = tok.value;
        pendingLeftType = lastOperandType;
      }
      expectingOperand = true;
      lastOpValue = tok.value;
      lastOperandType = null;
      prevToken = tok;
      continue;
    }

    // Operand: number | string | ident | bool
    if (!expectingOperand) {
      errors.push(`Missing operator before '${tok.value}' at position ${tok.pos + 1}.`);
    }

    let operandType: OperandType = "number";

    if (tok.kind === "bool") {
      if (kind !== "stop_condition") {
        errors.push(`Boolean literal '${tok.value}' is not supported in ${kind} expressions.`);
      }
      operandType = "bool";
    } else if (tok.kind === "string") {
      if (kind !== "filter") {
        errors.push(`String literal ${tok.value} is not supported in ${kind} expressions.`);
      }
      operandType = "string";
    } else if (tok.kind === "ident") {
      const lower = tok.value.toLowerCase();
      const isFunctionCall = tokens[idx + 1]?.kind === "lparen";

      if (lower === "drops") {
        if (kind !== "stop_condition") {
          errors.push(`'drops[...]' is only allowed in stop_condition expressions.`);
        }
        const t1 = tokens[idx + 1];
        const t2 = tokens[idx + 2];
        const t3 = tokens[idx + 3];
        if (t1?.kind === "lbracket" && t2?.kind === "string" && t3?.kind === "rbracket") {
          const inner = t2.value.slice(1, -1);
          if (inner.trim().length === 0) {
            errors.push(`'drops[...]' key cannot be empty at position ${t2.pos + 1}.`);
          }
          idx += 3;
          operandType = "number";
          expectingOperand = false;
          prevToken = t3;
          if (pendingBinaryOp) {
            if (STRING_ONLY_OPS.has(pendingBinaryOp)) {
              errors.push(`Operator '${pendingBinaryOp}' requires a string field or string literal.`);
            } else if (isStringOperand(pendingLeftType)) {
              errors.push(`Cannot compare string and numeric values with '${pendingBinaryOp}'.`);
            }
          }
          lastOperandType = operandType;
          pendingBinaryOp = null;
          pendingLeftType = null;
          continue;
        } else {
          errors.push(`'drops' must be indexed with non-empty string key, e.g. drops["item_key"].`);
        }
      } else if (isFunctionCall) {
        // Function name validation happens on the immediately following '(' token.
        operandType = "number";
      } else if (kind === "filter") {
        if (SUPPORT_STRING_FIELDS.has(lower)) {
          operandType = "string_field";
        } else if (SUPPORT_NUMERIC_FIELDS.has(lower)) {
          operandType = "number";
        } else {
          errors.push(`Unknown filter field '${tok.value}'.`);
        }
      } else if (kind === "score") {
        if (!SUPPORT_NUMERIC_FIELDS.has(lower)) {
          errors.push(`Unknown score field '${tok.value}'.`);
        }
        operandType = "number";
      } else {
        if (!STOP_CONDITION_FIELDS.has(lower)) {
          errors.push(`Unknown stop_condition field '${tok.value}'.`);
        }
        operandType = "number";
      }
    }

    if (pendingBinaryOp) {
      if (STRING_ONLY_OPS.has(pendingBinaryOp)) {
        if (!isStringOperand(operandType)) {
          errors.push(`Operator '${pendingBinaryOp}' requires a string field or string literal.`);
        }
      } else if (pendingBinaryOp === "==" || pendingBinaryOp === "!=") {
        if (isStringOperand(pendingLeftType) !== isStringOperand(operandType)) {
          errors.push(`Cannot compare string and numeric values with '${pendingBinaryOp}'.`);
        }
      } else if (LOGICAL_OPS.has(pendingBinaryOp.toLowerCase())) {
        if (isStringOperand(operandType)) {
          errors.push(`String expression requires comparison operator after '${pendingBinaryOp}'.`);
        }
      } else if (isStringOperand(operandType)) {
        errors.push(`Operator '${pendingBinaryOp}' cannot be used with string operand.`);
      }
    }

    expectingOperand = false;
    lastOperandType =
      pendingBinaryOp && (STRING_CMP_OPS.has(pendingBinaryOp) || !["+", "-", "*", "/", "%"].includes(pendingBinaryOp))
        ? "bool"
        : operandType;
    pendingBinaryOp = null;
    pendingLeftType = null;
    prevToken = tok;
  }

  checkStandaloneStringAtBoundary("end of expression");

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
