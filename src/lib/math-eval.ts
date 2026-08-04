/**
 * 轻量表达式求值（仅用于题库内置函数作图，不执行任意用户代码）。
 * 支持：+ - * / ^ 括号，sin cos tan ln log sqrt abs，常量 pi e，变量 x。
 */
export function evalMathExpr(expr: string, x: number): number | null {
  try {
    let s = expr
      .trim()
      .replace(/\s+/g, "")
      .replace(/π/g, "pi")
      .replace(/·/g, "*")
      .replace(/\^/g, "**");

    // 隐式乘法：2x 3(x+1) )( xsin
    s = s
      .replace(/(\d)(x|pi|e|[a-z(])/gi, "$1*$2")
      .replace(/(x|pi|e|\))(\d|[a-z(])/gi, "$1*$2");

    const tokens = tokenize(s);
    if (!tokens.length) return null;
    let i = 0;

    function peek() {
      return tokens[i];
    }
    function eat(expected?: string) {
      const t = tokens[i++];
      if (expected && t !== expected) throw new Error("bad token");
      return t;
    }

    function parseExpr(): number {
      let v = parseTerm();
      while (peek() === "+" || peek() === "-") {
        const op = eat();
        const r = parseTerm();
        v = op === "+" ? v + r : v - r;
      }
      return v;
    }

    function parseTerm(): number {
      let v = parsePower();
      while (peek() === "*" || peek() === "/") {
        const op = eat();
        const r = parsePower();
        v = op === "*" ? v * r : v / r;
      }
      return v;
    }

    function parsePower(): number {
      let v = parseUnary();
      if (peek() === "**") {
        eat();
        const exp = parseUnary();
        v = v ** exp;
      }
      return v;
    }

    function parseUnary(): number {
      if (peek() === "+") {
        eat();
        return parseUnary();
      }
      if (peek() === "-") {
        eat();
        return -parseUnary();
      }
      return parsePrimary();
    }

    function parsePrimary(): number {
      const t = peek();
      if (t === "(") {
        eat("(");
        const v = parseExpr();
        eat(")");
        return v;
      }
      if (t === "x") {
        eat();
        return x;
      }
      if (t === "pi") {
        eat();
        return Math.PI;
      }
      if (t === "e") {
        eat();
        return Math.E;
      }
      const fns: Record<string, (n: number) => number> = {
        sin: Math.sin,
        cos: Math.cos,
        tan: Math.tan,
        ln: Math.log,
        log: Math.log10,
        sqrt: Math.sqrt,
        abs: Math.abs,
        exp: Math.exp,
      };
      if (t && fns[t]) {
        eat();
        eat("(");
        const v = parseExpr();
        eat(")");
        return fns[t](v);
      }
      if (t && /^-?\d+(\.\d+)?$/.test(t)) {
        eat();
        return Number(t);
      }
      throw new Error("unexpected");
    }

    const value = parseExpr();
    if (i !== tokens.length) throw new Error("trailing");
    if (!Number.isFinite(value)) return null;
    return value;
  } catch {
    return null;
  }
}

function tokenize(s: string): string[] {
  const out: string[] = [];
  let i = 0;
  while (i < s.length) {
    if (s.slice(i, i + 2) === "**") {
      out.push("**");
      i += 2;
      continue;
    }
    const ch = s[i];
    if ("+-*/()".includes(ch)) {
      out.push(ch);
      i += 1;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let j = i + 1;
      while (j < s.length && /[0-9.]/.test(s[j])) j += 1;
      out.push(s.slice(i, j));
      i = j;
      continue;
    }
    if (/[a-z]/i.test(ch)) {
      let j = i + 1;
      while (j < s.length && /[a-z]/i.test(s[j])) j += 1;
      out.push(s.slice(i, j).toLowerCase());
      i = j;
      continue;
    }
    throw new Error("bad char");
  }
  return out;
}

export function sampleCurve(
  expr: string,
  xMin: number,
  xMax: number,
  steps = 160,
): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i++) {
    const x = xMin + ((xMax - xMin) * i) / steps;
    const y = evalMathExpr(expr, x);
    if (y !== null && Math.abs(y) < 1e6) pts.push([x, y]);
  }
  return pts;
}
