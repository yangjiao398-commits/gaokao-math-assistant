"use client";

import { MathText } from "@/components/MathText";
import type { GraphVisual, NumberLineVisual, QuestionVisual } from "@/lib/types";
import { sampleCurve } from "@/lib/math-eval";

const COLORS = ["#2f6f4e", "#b85c38", "#3d6ea8", "#8a5a2b"];

export function SolutionVisual({ visual }: { visual: QuestionVisual }) {
  if (visual.kind === "function") return <FunctionGraph visual={visual} />;
  return <NumberLine visual={visual} />;
}

function FunctionGraph({ visual }: { visual: GraphVisual }) {
  const width = 520;
  const height = 300;
  const pad = 36;
  const { xMin, xMax, yMin, yMax } = visual;

  const sx = (x: number) =>
    pad + ((x - xMin) / (xMax - xMin || 1)) * (width - pad * 2);
  const sy = (y: number) =>
    height - pad - ((y - yMin) / (yMax - yMin || 1)) * (height - pad * 2);

  const xTicks = niceTicks(xMin, xMax, 6);
  const yTicks = niceTicks(yMin, yMax, 6);

  return (
    <div className="mt-4 overflow-hidden rounded-xl border border-[var(--line)] bg-white">
      {visual.title ? (
        <div className="border-b border-[var(--line)] px-3 py-2 text-sm font-medium">
          <MathText text={visual.title} />
        </div>
      ) : null}
      <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full">
        {visual.shadeX ? (
          <rect
            x={sx(visual.shadeX.from)}
            y={pad}
            width={Math.max(0, sx(visual.shadeX.to) - sx(visual.shadeX.from))}
            height={height - pad * 2}
            fill={visual.shadeX.color || "rgba(47,111,78,0.12)"}
          />
        ) : null}

        {xTicks.map((t) => (
          <line
            key={`vx-${t}`}
            x1={sx(t)}
            y1={pad}
            x2={sx(t)}
            y2={height - pad}
            stroke="#e4efe8"
            strokeWidth={1}
          />
        ))}
        {yTicks.map((t) => (
          <line
            key={`hy-${t}`}
            x1={pad}
            y1={sy(t)}
            x2={width - pad}
            y2={sy(t)}
            stroke="#e4efe8"
            strokeWidth={1}
          />
        ))}

        <line
          x1={pad}
          y1={sy(0)}
          x2={width - pad}
          y2={sy(0)}
          stroke="#5f7266"
          strokeWidth={1.5}
        />
        <line
          x1={sx(0)}
          y1={pad}
          x2={sx(0)}
          y2={height - pad}
          stroke="#5f7266"
          strokeWidth={1.5}
        />

        {xTicks.map((t) => (
          <text
            key={`xt-${t}`}
            x={sx(t)}
            y={height - 12}
            textAnchor="middle"
            fontSize="11"
            fill="#5f7266"
          >
            {formatTick(t)}
          </text>
        ))}
        {yTicks.map((t) => (
          <text key={`yt-${t}`} x={12} y={sy(t) + 4} fontSize="11" fill="#5f7266">
            {formatTick(t)}
          </text>
        ))}

        {visual.curves.map((curve, idx) => {
          const pts = sampleCurve(curve.expr, xMin, xMax);
          const d = pts
            .map(([x, y], i) => `${i === 0 ? "M" : "L"} ${sx(x)} ${sy(y)}`)
            .join(" ");
          return (
            <path
              key={`${curve.expr}-${idx}`}
              d={d}
              fill="none"
              stroke={curve.color || COLORS[idx % COLORS.length]}
              strokeWidth={2.4}
              strokeDasharray={curve.dashed ? "6 4" : undefined}
            />
          );
        })}

        {visual.points?.map((p, idx) => (
          <g key={`pt-${idx}`}>
            <circle cx={sx(p.x)} cy={sy(p.y)} r={4.5} fill={p.color || "#b85c38"} />
            {p.label ? (
              <text x={sx(p.x) + 8} y={sy(p.y) - 8} fontSize="12" fill="#1e2d24">
                {p.label}
              </text>
            ) : null}
          </g>
        ))}
      </svg>
      <div className="flex flex-wrap gap-3 border-t border-[var(--line)] px-3 py-2 text-xs text-[var(--muted)]">
        {visual.curves.map((c, i) => (
          <span key={c.expr + i} className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-0.5 w-4 rounded"
              style={{ background: c.color || COLORS[i % COLORS.length] }}
            />
            <MathText text={c.label || c.expr} />
          </span>
        ))}
      </div>
      {visual.caption ? (
        <div className="border-t border-[var(--line)] px-3 py-2 text-xs leading-5 text-[var(--muted)]">
          <MathText text={visual.caption} />
        </div>
      ) : null}
    </div>
  );
}

function NumberLine({ visual }: { visual: NumberLineVisual }) {
  const width = 520;
  const height = 110;
  const pad = 40;
  const y = 55;
  const sx = (v: number) =>
    pad + ((v - visual.min) / (visual.max - visual.min || 1)) * (width - pad * 2);

  return (
    <div className="mt-4 overflow-hidden rounded-xl border border-[var(--line)] bg-white">
      {visual.title ? (
        <div className="border-b border-[var(--line)] px-3 py-2 text-sm font-medium">
          <MathText text={visual.title} />
        </div>
      ) : null}
      <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full">
        <line x1={pad} y1={y} x2={width - pad} y2={y} stroke="#5f7266" strokeWidth={2} />
        {visual.intervals?.map((it, idx) => {
          const x1 = sx(it.from);
          const x2 = sx(it.to);
          return (
            <g key={idx}>
              <line
                x1={x1}
                y1={y}
                x2={x2}
                y2={y}
                stroke={it.color || "#2f6f4e"}
                strokeWidth={8}
                strokeLinecap="butt"
              />
              <circle
                cx={x1}
                cy={y}
                r={6}
                fill={it.openLeft ? "#fff" : it.color || "#2f6f4e"}
                stroke={it.color || "#2f6f4e"}
                strokeWidth={2}
              />
              <circle
                cx={x2}
                cy={y}
                r={6}
                fill={it.openRight ? "#fff" : it.color || "#2f6f4e"}
                stroke={it.color || "#2f6f4e"}
                strokeWidth={2}
              />
            </g>
          );
        })}
        {visual.marks?.map((m, idx) => (
          <g key={idx}>
            <line
              x1={sx(m.value)}
              y1={y - 10}
              x2={sx(m.value)}
              y2={y + 10}
              stroke="#5f7266"
            />
            <text
              x={sx(m.value)}
              y={y + 28}
              textAnchor="middle"
              fontSize="12"
              fill="#1e2d24"
            >
              {m.label ?? m.value}
            </text>
          </g>
        ))}
      </svg>
      {visual.caption ? (
        <div className="border-t border-[var(--line)] px-3 py-2 text-xs leading-5 text-[var(--muted)]">
          <MathText text={visual.caption} />
        </div>
      ) : null}
    </div>
  );
}

function niceTicks(min: number, max: number, count: number): number[] {
  const span = max - min || 1;
  const step = span / count;
  const ticks: number[] = [];
  for (let i = 0; i <= count; i++) {
    ticks.push(Number((min + step * i).toFixed(4)));
  }
  return ticks;
}

function formatTick(n: number): string {
  if (Math.abs(n) < 1e-9) return "0";
  if (Number.isInteger(n)) return String(n);
  return n.toFixed(1).replace(/\.0$/, "");
}
