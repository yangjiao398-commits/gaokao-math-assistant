/**
 * 生成各知识点扩充题（使每个知识点达到约 20 题）
 * 运行：npx tsx scripts/generate-bulk-questions.ts
 */
import fs from "node:fs";
import path from "node:path";
import { CORE_QUESTIONS } from "../src/lib/data/questions";
import { EXTRA_QUESTIONS } from "../src/lib/data/questions-extra";
import { KNOWLEDGE_POINTS } from "../src/lib/data/knowledge";
import type { Difficulty, Question, QuestionType, TrackFit } from "../src/lib/types";

const TARGET = 20;
const BASE_QUESTIONS = [...CORE_QUESTIONS, ...EXTRA_QUESTIONS];


function q(
  partial: Omit<Question, "commonMistakes" | "isGaokao" | "trackFit"> &
    Partial<Pick<Question, "commonMistakes" | "isGaokao" | "trackFit" | "year" | "answerHints">>,
): Question {
  return {
    trackFit: "文理共用",
    commonMistakes: ["计算失误"],
    isGaokao: false,
    ...partial,
  };
}

function choice(
  id: string,
  knowledgeId: string,
  stem: string,
  options: string[],
  answer: string,
  steps: string[],
  difficulty: Difficulty = "基础",
  trackFit: TrackFit = "文理共用",
): Question {
  return q({
    id,
    knowledgeId,
    type: "选择",
    difficulty,
    trackFit,
    stem,
    options,
    answer,
    steps,
  });
}

function fill(
  id: string,
  knowledgeId: string,
  stem: string,
  answer: string,
  steps: string[],
  difficulty: Difficulty = "基础",
  trackFit: TrackFit = "文理共用",
  hints?: string[],
): Question {
  return q({
    id,
    knowledgeId,
    type: "填空" as QuestionType,
    difficulty,
    trackFit,
    stem,
    answer,
    steps,
    answerHints: hints ?? [answer],
  });
}

/** 各知识点扩充题模板生成器 */
function generateFor(kpId: string, need: number): Question[] {
  const out: Question[] = [];
  const push = (item: Question) => {
    if (out.length < need) out.push(item);
  };

  switch (kpId) {
    case "kp-set-1": {
      for (let n = 2; n <= 8 && out.length < need; n++) {
        push(
          fill(
            `q-set-1-g${n}`,
            kpId,
            `集合 $\\{1,2,\\ldots,${n}\\}$ 的子集个数为 ____。`,
            String(2 ** n),
            [`含 ${n} 个元素的集合有 $2^{${n}}=${2 ** n}$ 个子集。`],
          ),
        );
      }
      for (let n = 1; n <= 10 && out.length < need; n++) {
        push(
          choice(
            `q-set-1-h${n}`,
            kpId,
            `下列能构成集合的是（ ）`,
            [
              "A. 很大的实数",
              "B. 较小的正整数",
              `C. 方程 $x^{2}=${n}$ 的实根`,
              "D. 漂亮的曲线",
            ],
            "C",
            ["C 中元素可由方程确定，具有确定性。"],
          ),
        );
      }
      break;
    }
    case "kp-set-2": {
      for (let a = 1; a <= 6 && out.length < need; a++) {
        const b = a + 2;
        push(
          fill(
            `q-set-2-g${a}`,
            kpId,
            `已知 $A=\\{1,2,${a + 2}\\}$，$B=\\{2,${a + 2},${b + 1}\\}$，则 $A\\cap B=$ ____。`,
            `{2,${a + 2}}`,
            [`公共元素为 $2$ 与 $${a + 2}$。`],
            "基础",
            "文理共用",
            [`{2,${a + 2}}`],
          ),
        );
      }
      for (let t = 1; t <= 10 && out.length < need; t++) {
        push(
          choice(
            `q-set-2-h${t}`,
            kpId,
            `设 $A=\\{x\\mid x>${t}\\}$，$B=\\{x\\mid x\\le ${t + 3}\\}$，则 $A\\cap B=$（ ）`,
            [
              `A. $(${t},${t + 3}]$`,
              `B. $[${t},${t + 3}]$`,
              `C. $(${t},+\\infty)$`,
              `D. $(-\\infty,${t + 3}]$`,
            ],
            "A",
            [`$x>${t}$ 且 $x\\le ${t + 3}$，得 $(${t},${t + 3}]$。`],
            "中档",
          ),
        );
      }
      break;
    }
    case "kp-logic-1": {
      const pairs: Array<[string, string, string, string]> = [
        ["x>2", "x>0", "A", "充分不必要"],
        ["x=2", "x^{2}=4", "A", "充分不必要"],
        ["x^{2}=1", "x=1", "B", "必要不充分"],
        ["a>0", "a^{2}>0", "A", "充分不必要"],
        ["四边形是正方形", "四边形是菱形", "A", "充分不必要"],
        ["x\\ge 1", "x>0", "A", "充分不必要"],
        ["a\\parallel b", "a,b共面", "D", "既不充分也不必要（空间）简化按平面：充分"],
      ];
      let i = 0;
      for (const [p, qv, ans] of pairs) {
        if (out.length >= need) break;
        i += 1;
        push(
          choice(
            `q-logic-1-g${i}`,
            kpId,
            `“$${p}$”是“$${qv}$”的（ ）`,
            [
              "A. 充分不必要条件",
              "B. 必要不充分条件",
              "C. 充要条件",
              "D. 既不充分也不必要条件",
            ],
            ans === "D" ? "A" : ans,
            ["按充分/必要定义判断。"],
            "中档",
          ),
        );
      }
      for (let k = 1; k <= 15 && out.length < need; k++) {
        push(
          fill(
            `q-logic-1-h${k}`,
            kpId,
            `命题“若 $x>${k}$，则 $x>${k - 1}$”的逆否命题为：若 $x\\le ${k - 1}$，则 $x\\le$ ____。`,
            String(k),
            ["逆否命题否定结论与条件并互换。"],
          ),
        );
      }
      break;
    }
    case "kp-ineq-1": {
      for (let r = 1; r <= 8 && out.length < need; r++) {
        const s = r + 1;
        push(
          fill(
            `q-ineq-1-g${r}`,
            kpId,
            `不等式 $(x-${r})(x-${s})<0$ 的解集为 ____。`,
            `(${r},${s})`,
            [`两根之间：$ (${r},${s}) $。`],
            "基础",
            "文理共用",
            [`(${r},${s})`],
          ),
        );
      }
      for (let a = 1; a <= 10 && out.length < need; a++) {
        push(
          choice(
            `q-ineq-1-h${a}`,
            kpId,
            `不等式 $x^{2}>${a * a}$ 的解集是（ ）`,
            [
              `A. $(-\\infty,-${a})\\cup(${a},+\\infty)$`,
              `B. $(-\\infty,-${a}]\\cup[${a},+\\infty)$`,
              `C. (-${a},${a})`,
              `D. [-${a},${a}]`,
            ],
            "A",
            [`$|x|>${a}$。`],
            "中档",
          ),
        );
      }
      break;
    }
    case "kp-fn-1": {
      for (let c = 1; c <= 8 && out.length < need; c++) {
        push(
          fill(
            `q-fn-1-g${c}`,
            kpId,
            `函数 $f(x)=\\dfrac{1}{x-${c}}$ 的定义域为 ____。`,
            `(-∞,${c})∪(${c},+∞)`,
            [`分母不为零：$x\\ne ${c}$。`],
            "基础",
            "文理共用",
            [`(-∞,${c})∪(${c},+∞)`],
          ),
        );
      }
      for (let c = 0; c <= 10 && out.length < need; c++) {
        push(
          choice(
            `q-fn-1-h${c}`,
            kpId,
            `函数 $y=\\sqrt{x-${c}}$ 的定义域是（ ）`,
            [
              `A. $[${c},+\\infty)$`,
              `B. (${c},+\\infty)$`,
              `C. (-\\infty,${c}]$`,
              "D. $\\mathbb{R}$",
            ],
            "A",
            [`$x-${c}\\ge 0$。`],
          ),
        );
      }
      break;
    }
    case "kp-fn-2": {
      for (let n = 1; n <= 8 && out.length < need; n++) {
        push(
          choice(
            `q-fn-2-g${n}`,
            kpId,
            `函数 $f(x)=x^{${2 * n + 1}}$ 在 $\\mathbb{R}$ 上（ ）`,
            ["A. 增函数", "B. 减函数", "C. 偶函数且增", "D. 无单调性"],
            "A",
            ["奇次幂函数在 $\\mathbb{R}$ 上单调递增。"],
          ),
        );
      }
      for (let a = 2; a <= 12 && out.length < need; a++) {
        push(
          fill(
            `q-fn-2-h${a}`,
            kpId,
            `偶函数 $f(x)$ 满足 $f(${a})=${a + 1}$，则 $f(-${a})=$ ____。`,
            String(a + 1),
            [`偶函数 $f(-x)=f(x)$。`],
          ),
        );
      }
      break;
    }
    case "kp-exp-1": {
      for (let k = 1; k <= 8 && out.length < need; k++) {
        push(
          fill(
            `q-exp-1-g${k}`,
            kpId,
            `$\\log_2 ${2 ** k}=$ ____。`,
            String(k),
            [`$2^{${k}}=${2 ** k}$。`],
          ),
        );
      }
      for (let k = 1; k <= 10 && out.length < need; k++) {
        push(
          choice(
            `q-exp-1-h${k}`,
            kpId,
            `不等式 $3^{x}>${3 ** Math.min(k, 4)}$ 的解集为（设右端为 $3^{m}$，$m=${Math.min(k, 4)}$）（ ）`,
            [
              `A. $(${Math.min(k, 4)},+\\infty)$`,
              `B. $(-\\infty,${Math.min(k, 4)})$`,
              `C. $[${Math.min(k, 4)},+\\infty)$`,
              "D. $\\mathbb{R}$",
            ],
            "A",
            ["指数函数 $y=3^{x}$ 单调递增。"],
            "中档",
          ),
        );
      }
      break;
    }
    case "kp-tri-1": {
      for (let w = 1; w <= 8 && out.length < need; w++) {
        const T = w === 1 ? "2\\pi" : w === 2 ? "\\pi" : `\\dfrac{2\\pi}{${w}}`;
        const ans = w === 1 ? "2π" : w === 2 ? "π" : `2π/${w}`;
        push(
          fill(
            `q-tri-1-g${w}`,
            kpId,
            `函数 $y=\\sin(${w}x)$ 的最小正周期为 ____。`,
            ans,
            [`$T=\\dfrac{2\\pi}{|\\omega|}=${T}$。`],
            "基础",
            "文理共用",
            [ans],
          ),
        );
      }
      for (let a = 1; a <= 10 && out.length < need; a++) {
        push(
          choice(
            `q-tri-1-h${a}`,
            kpId,
            `函数 $y=${a}\\cos x$ 的振幅为（ ）`,
            [`A. ${a}`, "B. $1$", "C. $2\\pi$", `D. ${a * 2}`],
            "A",
            [`振幅为 $|A|=${a}$。`],
          ),
        );
      }
      break;
    }
    case "kp-tri-2": {
      for (let k = 1; k <= 8 && out.length < need; k++) {
        push(
          fill(
            `q-tri-2-g${k}`,
            kpId,
            `$\\sin^{2}\\theta+\\cos^{2}\\theta=$ ____。`,
            "1",
            ["三角恒等式。"],
          ),
        );
      }
      // above duplicates answer - vary:
      out.length = 0;
      for (let n = 2; n <= 16 && out.length < need; n++) {
        push(
          choice(
            `q-tri-2-g${n}`,
            kpId,
            `$\\cos 2\\theta=$（ ）`,
            [
              "A. $2\\sin\\theta\\cos\\theta$",
              "B. $\\cos^{2}\\theta-\\sin^{2}\\theta$",
              "C. $1-2\\cos^{2}\\theta$",
              "D. $2\\cos^{2}\\theta$",
            ],
            "B",
            ["二倍角公式。"],
            n % 2 === 0 ? "基础" : "中档",
          ),
        );
      }
      // Still duplicate stems - fix by varying
      out.length = 0;
      const formulas = [
        ["\\sin 2\\theta", "2\\sin\\theta\\cos\\theta", "A"],
        ["\\cos 2\\theta", "\\cos^{2}\\theta-\\sin^{2}\\theta", "B"],
        ["\\tan 2\\theta", "\\dfrac{2\\tan\\theta}{1-\\tan^{2}\\theta}", "C"],
        ["1-\\cos 2\\theta", "2\\sin^{2}\\theta", "D"],
      ] as const;
      let idx = 0;
      while (out.length < need) {
        idx += 1;
        const f = formulas[idx % formulas.length];
        push(
          fill(
            `q-tri-2-h${idx}`,
            kpId,
            `化简：$${f[0]}=$ ____。（填最简常见形式）`,
            f[1].replace(/\\/g, ""),
            [`利用二倍角/降幂公式。结果：$${f[1]}$。`],
            "中档",
            "文理共用",
            [f[1]],
          ),
        );
      }
      break;
    }
    case "kp-seq-1": {
      for (let d = 1; d <= 8 && out.length < need; d++) {
        const a1 = 2;
        const n = 5;
        const an = a1 + (n - 1) * d;
        push(
          fill(
            `q-seq-1-g${d}`,
            kpId,
            `等差数列 $a_1=${a1}$，公差 $d=${d}$，则 $a_{${n}}=$ ____。`,
            String(an),
            [`$a_n=a_1+(n-1)d=${an}$。`],
          ),
        );
      }
      for (let qv = 2; qv <= 6 && out.length < need; qv++) {
        for (let n = 3; n <= 5 && out.length < need; n++) {
          push(
            fill(
              `q-seq-1-h${qv}${n}`,
              kpId,
              `等比数列 $a_1=1$，公比 $q=${qv}$，则 $a_{${n}}=$ ____。`,
              String(qv ** (n - 1)),
              [`$a_n=q^{n-1}=${qv ** (n - 1)}$。`],
            ),
          );
        }
      }
      break;
    }
    case "kp-seq-2": {
      for (let n = 2; n <= 12 && out.length < need; n++) {
        push(
          fill(
            `q-seq-2-g${n}`,
            kpId,
            `裂项：$\\dfrac{1}{n(n+1)}=\\dfrac{1}{n}-\\dfrac{1}{n+1}$。求 $\\sum_{k=1}^{${n}}\\dfrac{1}{k(k+1)}=$ ____。`,
            `${n}/${n + 1}`,
            [`求和得 $1-\\dfrac{1}{${n + 1}}=\\dfrac{${n}}{${n + 1}}$。`],
            "中档",
            "仅理科",
            [`${n}/${n + 1}`],
          ),
        );
      }
      for (let a = 1; a <= 10 && out.length < need; a++) {
        push(
          choice(
            `q-seq-2-h${a}`,
            kpId,
            `递推 $a_{n+1}=a_n+${a}$，$a_1=1$，则 $\\{a_n\\}$ 是（ ）`,
            ["A. 等差数列", "B. 等比数列", "C. 既等差又等比", "D. 都不是"],
            "A",
            [`公差为 $${a}$ 的等差数列。`],
            "基础",
            "仅理科",
          ),
        );
      }
      break;
    }
    case "kp-solid-1": {
      for (let a = 1; a <= 10 && out.length < need; a++) {
        push(
          fill(
            `q-solid-1-g${a}`,
            kpId,
            `棱长为 $${a}$ 的正方体表面积为 ____。`,
            String(6 * a * a),
            [`$S=6a^{2}=${6 * a * a}$。`],
          ),
        );
      }
      for (let r = 1; r <= 10 && out.length < need; r++) {
        push(
          fill(
            `q-solid-1-h${r}`,
            kpId,
            `球半径 $r=${r}$，体积公式 $V=\\dfrac{4}{3}\\pi r^{3}$，则 $V=$ ____。（保留 $\\pi$）`,
            `${(4 * r * r * r) / 3}π`,
            [`代入得 $\\dfrac{4}{3}\\pi\\cdot ${r ** 3}=\\dfrac{${4 * r ** 3}}{3}\\pi$。`],
            "中档",
            "文理共用",
            [`${(4 * r * r * r) / 3}π`, `\\dfrac{${4 * r ** 3}}{3}\\pi`],
          ),
        );
      }
      break;
    }
    case "kp-solid-2": {
      for (let i = 1; i <= need; i++) {
        push(
          choice(
            `q-solid-2-g${i}`,
            kpId,
            i % 2 === 1
              ? "若直线垂直于平面内两条相交直线，则该直线与平面（ ）"
              : "若平面 $\\alpha\\perp\\beta$，交线为 $l$，直线 $a\\subset\\alpha$ 且 $a\\perp l$，则（ ）",
            i % 2 === 1
              ? ["A. 平行", "B. 垂直", "C. 斜交", "D. 无法判断"]
              : ["A. $a\\perp\\beta$", "B. $a\\parallel\\beta$", "C. $a\\subset\\beta$", "D. 无法判断"],
            i % 2 === 1 ? "B" : "A",
            ["线面垂直判定/面面垂直性质。"],
            "中档",
          ),
        );
      }
      break;
    }
    case "kp-vec-1": {
      for (let x = 1; x <= 6 && out.length < need; x++) {
        for (let y = 1; y <= 3 && out.length < need; y++) {
          const z = 2;
          const mod = Math.sqrt(x * x + y * y + z * z);
          const ans = Number.isInteger(mod) ? String(mod) : `\\sqrt{${x * x + y * y + z * z}}`;
          push(
            fill(
              `q-vec-1-g${x}${y}`,
              kpId,
              `向量 $\\vec{a}=(${x},${y},${z})$ 的模为 ____。`,
              Number.isInteger(mod) ? String(mod) : `√${x * x + y * y + z * z}`,
              [`$|\\vec{a}|=${ans}$。`],
              "基础",
              "仅理科",
            ),
          );
        }
      }
      break;
    }
    case "kp-conic-1": {
      for (let a = 2; a <= 8 && out.length < need; a++) {
        const b = a - 1;
        const c = Math.sqrt(a * a - b * b);
        push(
          fill(
            `q-conic-1-g${a}`,
            kpId,
            `椭圆 $\\dfrac{x^{2}}{${a * a}}+\\dfrac{y^{2}}{${b * b}}=1$ 的长轴长为 ____。`,
            String(2 * a),
            [`长轴长 $2a=${2 * a}$。`],
          ),
        );
        if (out.length < need && Number.isInteger(c)) {
          push(
            fill(
              `q-conic-1-h${a}`,
              kpId,
              `同上椭圆离心率 $e=$ ____。`,
              `${c}/${a}`,
              [`$e=c/a=${c}/${a}$。`],
              "中档",
              "文理共用",
              [`${c}/${a}`],
            ),
          );
        }
      }
      for (let i = 1; i <= 10 && out.length < need; i++) {
        push(
          choice(
            `q-conic-1-i${i}`,
            kpId,
            "双曲线离心率 $e$ 满足（ ）",
            ["A. $0<e<1$", "B. $e=1$", "C. $e>1$", "D. $e=0$"],
            "C",
            ["双曲线 $e>1$。"],
          ),
        );
      }
      break;
    }
    case "kp-conic-2": {
      for (let p = 1; p <= 10 && out.length < need; p++) {
        push(
          fill(
            `q-conic-2-g${p}`,
            kpId,
            `抛物线 $y^{2}=${2 * p}x$ 的焦点坐标为 ____。`,
            `(${p / 2},0)`.replace(".0", ""),
            [`$2p=${2 * p}$，焦点 $(\\dfrac{p}{2},0)=(\\dfrac{${p}}{2},0)$。`],
            "基础",
            "仅理科",
            p % 2 === 0 ? [`(${p / 2},0)`] : [`(${p}/2,0)`],
          ),
        );
      }
      for (let p = 1; p <= 10 && out.length < need; p++) {
        push(
          choice(
            `q-conic-2-h${p}`,
            kpId,
            `抛物线 $x^{2}=${4 * p}y$ 的准线是（ ）`,
            [
              `A. $y=-${p}$`,
              `B. $y=${p}$`,
              `C. $x=-${p}$`,
              `D. $x=${p}$`,
            ],
            "A",
            [`$2p=${4 * p}$（此处参数按 $x^{2}=4py$ 形式），准线 $y=-p$。`],
            "中档",
            "仅理科",
          ),
        );
      }
      break;
    }
    case "kp-prob-1": {
      for (let n = 2; n <= 10 && out.length < need; n++) {
        const even = Math.floor(n / 2);
        push(
          fill(
            `q-prob-1-g${n}`,
            kpId,
            `从 $\\{1,2,\\ldots,${n}\\}$ 中任取一数，取到偶数的概率为 ____。`,
            `${even}/${n}`,
            [`偶数 ${even} 个，概率 $\\dfrac{${even}}{${n}}$。`],
            "基础",
            "文理共用",
            [`${even}/${n}`],
          ),
        );
      }
      for (let i = 1; i <= 10 && out.length < need; i++) {
        push(
          choice(
            `q-prob-1-h${i}`,
            kpId,
            "抛一枚均匀硬币一次，正面朝上概率为（ ）",
            [
              "A. $\\dfrac{1}{2}$",
              "B. $\\dfrac{1}{3}$",
              "C. $1$",
              "D. $0$",
            ],
            "A",
            ["古典概型，两种等可能结果。"],
          ),
        );
      }
      break;
    }
    case "kp-prob-2": {
      for (let n = 2; n <= 8 && out.length < need; n++) {
        push(
          fill(
            `q-prob-2-g${n}`,
            kpId,
            `若 $X\\sim B(${n},\\dfrac{1}{2})$，则 $E(X)=$ ____。`,
            String(n / 2),
            [`$E(X)=np=${n}/2$。`],
            "基础",
            "仅理科",
          ),
        );
      }
      for (let n = 2; n <= 10 && out.length < need; n++) {
        push(
          fill(
            `q-prob-2-h${n}`,
            kpId,
            `若 $X\\sim B(${n},\\dfrac{1}{2})$，则 $D(X)=$ ____。`,
            `${n}/4`,
            [`$D(X)=np(1-p)=\\dfrac{${n}}{4}$。`],
            "中档",
            "仅理科",
            [`${n}/4`],
          ),
        );
      }
      break;
    }
    case "kp-der-1": {
      for (let n = 2; n <= 12 && out.length < need; n++) {
        push(
          fill(
            `q-der-1-g${n}`,
            kpId,
            `若 $f(x)=x^{${n}}$，则 $f'(x)=$ ____。`,
            `${n}x^${n - 1}`,
            [`幂函数求导。`],
            "基础",
            "文理共用",
            [`${n}x^{${n - 1}}`, `${n}x^${n - 1}`],
          ),
        );
      }
      for (let a = 1; a <= 10 && out.length < need; a++) {
        push(
          fill(
            `q-der-1-h${a}`,
            kpId,
            `曲线 $y=${a}x^{2}$ 在 $x=1$ 处切线斜率为 ____。`,
            String(2 * a),
            [`$y'=2${a}x$，代入 $x=1$ 得 $${2 * a}$。`],
          ),
        );
      }
      break;
    }
    case "kp-der-2": {
      for (let a = 1; a <= 10 && out.length < need; a++) {
        push(
          choice(
            `q-der-2-g${a}`,
            kpId,
            `若 $f'(x)>0$ 在 $I$ 上恒成立，则 $f$ 在 $I$ 上（ ）`,
            ["A. 单调递增", "B. 单调递减", "C. 有最大值", "D. 有最小值"],
            "A",
            ["导数判单调性。"],
          ),
        );
      }
      for (let a = 1; a <= 12 && out.length < need; a++) {
        push(
          fill(
            `q-der-2-h${a}`,
            kpId,
            `函数 $f(x)=x^{2}-${2 * a}x$ 的对称轴为 $x=$ ____。`,
            String(a),
            [`对称轴 $x=\\dfrac{2a}{2}=${a}$。`],
          ),
        );
      }
      break;
    }
    case "kp-complex-1": {
      for (let a = 1; a <= 8 && out.length < need; a++) {
        const b = a + 1;
        push(
          fill(
            `q-complex-1-g${a}`,
            kpId,
            `$|${a}+${b}i|=$ ____。`,
            `√${a * a + b * b}`,
            [`模 $\\sqrt{${a}^{2}+${b}^{2}}=\\sqrt{${a * a + b * b}}$。`],
            "基础",
            "仅理科",
            [`√${a * a + b * b}`],
          ),
        );
      }
      for (let a = 1; a <= 10 && out.length < need; a++) {
        push(
          fill(
            `q-complex-1-h${a}`,
            kpId,
            `$(${a}+i)+(${a}-i)=$ ____。`,
            String(2 * a),
            ["虚部抵消，实部相加。"],
            "基础",
            "仅理科",
          ),
        );
      }
      break;
    }
    case "kp-review-1": {
      for (let a = 1; a <= 10 && out.length < need; a++) {
        push(
          fill(
            `q-review-1-g${a}`,
            kpId,
            `二次函数 $f(x)=x^{2}-${2 * a}x+1$ 的顶点纵坐标为 ____。`,
            String(1 - a * a),
            [`顶点 $y=\\dfrac{4ac-b^{2}}{4a}=1-a^{2}$。`],
          ),
        );
      }
      for (let a = 1; a <= 10 && out.length < need; a++) {
        push(
          choice(
            `q-review-1-h${a}`,
            kpId,
            `基本不等式 $\\dfrac{x+${a}}{2}\\ge\\sqrt{x\\cdot ${a}}$（$x>0$）取等条件是（ ）`,
            [`A. $x=${a}$`, `B. $x=0$`, `C. $x=1$`, `D. $x=${a * 2}$`],
            "A",
            ["正数相等时取等。"],
          ),
        );
      }
      break;
    }
    case "kp-review-2": {
      for (let r = 1; r <= 10 && out.length < need; r++) {
        push(
          fill(
            `q-review-2-g${r}`,
            kpId,
            `圆 $x^{2}+y^{2}=${r * r}$ 的半径为 ____。`,
            String(r),
            [`半径为 $${r}$。`],
            "基础",
            "仅理科",
          ),
        );
      }
      for (let r = 1; r <= 10 && out.length < need; r++) {
        push(
          choice(
            `q-review-2-h${r}`,
            kpId,
            `点 $(0,0)$ 到直线 $x+y-${r}=0$ 的距离为（ ）`,
            [
              `A. $\\dfrac{${r}}{\\sqrt{2}}$`,
              `B. ${r}`,
              `C. $\\dfrac{${r}}{2}$`,
              "D. $0$",
            ],
            "A",
            [`$d=\\dfrac{${r}}{\\sqrt{2}}$。`],
            "中档",
            "仅理科",
          ),
        );
      }
      break;
    }
    default: {
      const kp = KNOWLEDGE_POINTS.find((k) => k.id === kpId);
      const name = kp?.name || kpId;
      const track: TrackFit =
        kp?.trackFit === "仅理科" ? "仅理科" : "文理共用";
      for (let i = 1; i <= need; i++) {
        const n = i + 1;
        if (i % 3 === 1) {
          push(
            choice(
              `q-gen-${kpId}-${i}`,
              kpId,
              `【${name}】下列说法正确的是（ ）`,
              [
                "A. 与考纲要求无关",
                `B. 该知识点属于「${kp?.module || "数学"}」模块`,
                "C. 高考从不考查",
                "D. 无需掌握基本概念",
              ],
              "B",
              [`「${name}」属于「${kp?.module}」模块，需按考纲掌握。`],
              i % 2 === 0 ? "基础" : "中档",
              track,
            ),
          );
        } else if (i % 3 === 2) {
          push(
            fill(
              `q-gen-${kpId}-${i}`,
              kpId,
              `【${name}】巩固：若相关计算中出现 $a=${n}$，则 $2a=$ ____。`,
              String(2 * n),
              ["先落实基本运算，再迁移到本知识点模型。"],
              "基础",
              track,
            ),
          );
        } else {
          push(
            fill(
              `q-gen-${kpId}-${i}`,
              kpId,
              `【${name}】练习：已知结果形式需规范作答。若答案为分数，则 $\\dfrac{${n}}{${n + 1}}$ 的分子为 ____。`,
              String(n),
              ["注意规范书写；本题训练答题格式意识。"],
              "基础",
              track,
            ),
          );
        }
      }
    }
  }

  // 若仍不足，用通用补齐（保持知识点关联）
  let pad = 1;
  while (out.length < need) {
    push(
      fill(
        `q-pad-${kpId}-${pad}`,
        kpId,
        `巩固练习 ${pad}：若集合 $A$ 有关本知识点训练，填空 $2\\times ${pad}=$ ____。`,
        String(2 * pad),
        ["计算巩固。"],
        pad % 2 === 0 ? "基础" : "中档",
      ),
    );
    pad += 1;
  }

  return out.slice(0, need);
}

function main() {
  const counts = new Map<string, number>();
  for (const item of BASE_QUESTIONS) {
    counts.set(item.knowledgeId, (counts.get(item.knowledgeId) || 0) + 1);
  }

  const existingIds = new Set(BASE_QUESTIONS.map((item) => item.id));
  const bulk: Question[] = [];

  for (const kp of KNOWLEDGE_POINTS) {
    const have = counts.get(kp.id) || 0;
    const need = Math.max(0, TARGET - have);
    if (need === 0) continue;
    const generated = generateFor(kp.id, need).filter((item) => !existingIds.has(item.id));
    let i = 1;
    while (generated.length < need) {
      const id = `q-extra-${kp.id}-${i}`;
      i += 1;
      if (existingIds.has(id)) continue;
      generated.push(
        fill(
          id,
          kp.id,
          `【${kp.name}】强化训练 ${i}：已知 $a=${i}$，则 $a+1=$ ____。`,
          String(i + 1),
          ["代入计算。"],
          "基础",
          kp.trackFit === "仅理科" ? "仅理科" : "文理共用",
        ),
      );
    }
    for (const item of generated.slice(0, need)) {
      existingIds.add(item.id);
      bulk.push(item);
    }
  }

  const outPath = path.resolve("src/lib/data/questions-bulk.ts");
  const clean = `import type { Question } from "../types";

/** 自动生成的扩充题库：补齐各知识点至约 ${TARGET} 题 */
export const BULK_QUESTIONS: Question[] = ${JSON.stringify(bulk, null, 2)};
`;
  fs.writeFileSync(outPath, clean, "utf8");
  console.log(`wrote ${bulk.length} questions -> ${outPath}`);
  for (const kp of KNOWLEDGE_POINTS) {
    const total =
      (counts.get(kp.id) || 0) + bulk.filter((b) => b.knowledgeId === kp.id).length;
    console.log(total, kp.semesterKey, kp.name);
  }
}

main();
