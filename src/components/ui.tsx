export function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-4 shadow-[var(--shadow)]">
      <div className="text-sm text-[var(--muted)]">{label}</div>
      <div className="mt-2 text-2xl font-semibold tracking-tight text-[var(--ink)]">
        {value}
      </div>
      {hint ? <div className="mt-1 text-xs text-[var(--muted)]">{hint}</div> : null}
    </div>
  );
}

export function SectionTitle({
  title,
  desc,
  action,
}: {
  title: string;
  desc?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-[var(--ink)]">{title}</h2>
        {desc ? <p className="mt-1 text-sm text-[var(--muted)]">{desc}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--panel)] px-6 py-12 text-center text-sm text-[var(--muted)]">
      {text}
    </div>
  );
}

export function Chip({
  children,
  tone = "default",
}: {
  children: React.ReactNode;
  tone?: "default" | "brand" | "warn" | "ok";
}) {
  const tones = {
    default: "bg-[var(--chip)] text-[var(--muted)]",
    brand: "bg-[var(--brand-soft)] text-[var(--brand)]",
    warn: "bg-[#FFF1E6] text-[#B85C38]",
    ok: "bg-[#E7F6EE] text-[#1F7A4D]",
  };
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function ProgressBar({ value }: { value: number }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--chip)]">
      <div
        className="h-full rounded-full bg-[var(--brand)] transition-all"
        style={{ width: `${v}%` }}
      />
    </div>
  );
}

export function SimpleBars({
  items,
}: {
  items: { label: string; value: number }[];
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="space-y-3">
      {items.map((item) => (
        <div key={item.label}>
          <div className="mb-1 flex justify-between text-xs text-[var(--muted)]">
            <span>{item.label}</span>
            <span>{item.value}%</span>
          </div>
          <div className="h-2.5 rounded-full bg-[var(--chip)]">
            <div
              className="h-full rounded-full bg-[var(--accent)]"
              style={{ width: `${(item.value / max) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
