import type { Tier } from "@/lib/membership";

export function TierBadge({ tier }: { tier: Tier }) {
  return (
    <span
      className="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-white ring-1 ring-white/30"
      style={{ backgroundColor: tier.color }}
    >
      {tier.name}
    </span>
  );
}
