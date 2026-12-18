import { SAAS_TOOLS } from "./data.js";

export function clampSeats(seats) {
  const num = Math.round(Number(seats));
  if (!Number.isFinite(num) || num < 1) return 15;
  return Math.min(500, Math.max(1, num));
}

export function computeBilledSeats(tool, actualSeats) {
  const safeSeats = clampSeats(actualSeats);
  const effectiveMin = Math.max(safeSeats, tool.seatMinimum || 1);
  if (Array.isArray(tool.seatBuckets) && tool.seatBuckets.length > 0) {
    for (const bucket of tool.seatBuckets) {
      if (bucket >= effectiveMin) return bucket;
    }
    return Math.ceil(effectiveMin / 10) * 10;
  }
  return effectiveMin;
}

export function calculateToolAnnualTco(tool, options) {
  const actualSeats = clampSeats(options.seats);
  const billedSeats = computeBilledSeats(tool, actualSeats);
  const emptySeats = Math.max(0, billedSeats - actualSeats);
  const billingCycle = options.billingCycle === "monthly" ? "monthly" : "annual";
  const includeAi = Boolean(options.includeAi);
  const includeSso = Boolean(options.includeSso);
  const includeHiddenFees = Boolean(options.includeHiddenFees);

  const seatRateMonthly = billingCycle === "monthly" ? tool.monthlySeatUsd : tool.annualSeatUsd;

  // Base sticker cost for actual active headcount
  const activeBaseAnnual = actualSeats * seatRateMonthly * 12;
  // Phantom seat waste forced by seat minimums / buckets
  const bucketWasteAnnual = emptySeats * seatRateMonthly * 12;
  // SAML SSO upgrade tax across all billed seats
  const ssoAnnual = includeSso ? billedSeats * tool.ssoTaxSeatUsd * 12 : 0;
  // AI add-on cost (avoid double-counting when SSO tier already bundles AI, e.g., Notion Business)
  const effectiveAiSeat = includeAi && !(includeSso && tool.ssoIncludesAi) ? tool.aiAddonSeatUsd : 0;
  const aiAnnual = billedSeats * effectiveAiSeat * 12;

  const subtotalBeforeTaxes = activeBaseAnnual + bucketWasteAnnual + ssoAnnual + aiAnnual;
  const telecomTaxAnnual = includeHiddenFees ? subtotalBeforeTaxes * (tool.telecomTaxPct || 0) : 0;
  const onboardingYear1 = includeHiddenFees ? (tool.onboardingUsd || 0) : 0;
  const hiddenFeesAnnual = bucketWasteAnnual + telecomTaxAnnual + onboardingYear1;

  const totalAnnualTco = activeBaseAnnual + aiAnnual + ssoAnnual + hiddenFeesAnnual;
  const hiddenMultiplierPct =
    activeBaseAnnual > 0 ? ((totalAnnualTco - activeBaseAnnual) / activeBaseAnnual) * 100 : 0;

  return {
    tool,
    actualSeats,
    billedSeats,
    emptySeats,
    activeBaseAnnual,
    aiAnnual,
    ssoAnnual,
    bucketWasteAnnual,
    telecomTaxAnnual,
    onboardingYear1,
    hiddenFeesAnnual,
    totalAnnualTco,
    effectivePerSeatMonthly: totalAnnualTco / (actualSeats * 12),
    hiddenMultiplierPct,
  };
}

export function calculateStackTco(selectedIds, options, catalog = SAAS_TOOLS) {
  const idSet = new Set(selectedIds);
  const rows = catalog.map((tool) => ({
    ...calculateToolAnnualTco(tool, options),
    selected: idSet.has(tool.id),
  }));

  const chosen = rows.filter((r) => r.selected);
  const activeBaseAnnual = chosen.reduce((s, r) => s + r.activeBaseAnnual, 0);
  const aiAnnual = chosen.reduce((s, r) => s + r.aiAnnual, 0);
  const ssoAnnual = chosen.reduce((s, r) => s + r.ssoAnnual, 0);
  const hiddenFeesAnnual = chosen.reduce((s, r) => s + r.hiddenFeesAnnual, 0);
  const totalAnnualTco = chosen.reduce((s, r) => s + r.totalAnnualTco, 0);
  const seats = clampSeats(options.seats);

  return {
    seats,
    selectedCount: chosen.length,
    activeBaseAnnual,
    aiAnnual,
    ssoAnnual,
    hiddenFeesAnnual,
    totalAnnualTco,
    effectivePerSeatMonthly: seats > 0 ? totalAnnualTco / (seats * 12) : 0,
    hiddenMultiplierPct:
      activeBaseAnnual > 0 ? ((totalAnnualTco - activeBaseAnnual) / activeBaseAnnual) * 100 : 0,
    rows,
  };
}

export function formatUsd(amount, decimals = 0) {
  if (!Number.isFinite(amount)) return "$0";
  return `$${amount.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}
