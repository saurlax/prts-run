export function BondRing({ segments = 6, lit, tiers = [3, 6], animate = false }: {
  segments?: number; lit: number; tiers?: number[]; animate?: boolean;
}) {
  const circumference = 2 * Math.PI * 13;
  const length = circumference / segments;
  return (
    <svg aria-hidden="true" viewBox="0 0 42 44" className="prts-bond">
      <circle cx="21" cy="25" r="9" fill="none" stroke="var(--line-2)" />
      {Array.from({ length: segments }, (_, i) => (
        <circle key={i} cx="21" cy="25" r="13" fill="none" stroke={i < lit ? "var(--primary)" : "var(--line-2)"}
          strokeWidth="3" strokeDasharray={`${Math.max(1, length - circumference / 60)} ${circumference}`}
          transform={`rotate(${-87 + i * 360 / segments} 21 25)`} />
      ))}
      {tiers.map((tier, i) => <rect key={tier} x={21 - tiers.length * 2.5 + i * 5} y={8 - 2 * i} width="3" height={4 + 2 * i} fill={lit >= tier ? "var(--primary)" : "var(--line-2)"} />)}
      <path d="m21 20 5 5-5 5-5-5Z" fill="var(--primary)" opacity=".64" />
      {animate && tiers.includes(lit) && <circle key={lit} cx="21" cy="25" r="16" fill="none" stroke="var(--mint)" className="prts-bond-flash" />}
    </svg>
  );
}
