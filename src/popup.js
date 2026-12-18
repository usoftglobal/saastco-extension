import { SAAS_TOOLS } from "./data.js";
import { calculateStackTco, formatUsd } from "./calculator.js";

const $ = (id) => document.getElementById(id);

const billAnnualBtn = $("bill-annual");
const billMonthlyBtn = $("bill-monthly");
const seatsInput = $("seats-input");
const seatsRange = $("seats-range");
const toggleAi = $("toggle-ai");
const toggleSso = $("toggle-sso");
const toggleHidden = $("toggle-hidden");

let billingCycle = "annual";
const selectedIds = new Set(SAAS_TOOLS.filter((t) => t.defaultSelected).map((t) => t.id));

function render() {
  const seats = Number(seatsInput.value);
  const result = calculateStackTco(selectedIds, {
    seats,
    billingCycle,
    includeAi: toggleAi.checked,
    includeSso: toggleSso.checked,
    includeHiddenFees: toggleHidden.checked,
  });

  $("kpi-total").textContent = formatUsd(result.totalAnnualTco, 0);
  $("kpi-per-seat").textContent = formatUsd(result.effectivePerSeatMonthly, 2);
  $("kpi-sticker").textContent = formatUsd(result.activeBaseAnnual, 0);
  $("kpi-uplift").textContent = `+${Math.round(result.hiddenMultiplierPct)}%`;

  const total = Math.max(1, result.totalAnnualTco);
  $("bar-base").style.width = `${(result.activeBaseAnnual / total) * 100}%`;
  $("bar-ai").style.width = `${(result.aiAnnual / total) * 100}%`;
  $("bar-sso").style.width = `${(result.ssoAnnual / total) * 100}%`;
  $("bar-hidden").style.width = `${(result.hiddenFeesAnnual / total) * 100}%`;

  $("leg-base").textContent = formatUsd(result.activeBaseAnnual, 0);
  $("leg-ai").textContent = formatUsd(result.aiAnnual, 0);
  $("leg-sso").textContent = formatUsd(result.ssoAnnual, 0);
  $("leg-hidden").textContent = formatUsd(result.hiddenFeesAnnual, 0);
  $("stack-meta").textContent = `${result.selectedCount} tools · ${result.seats} seats`;

  const tbody = $("tools-body");
  tbody.textContent = "";

  for (const row of result.rows) {
    const tr = document.createElement("tr");
    if (row.selected) tr.className = "row-selected";

    const tdTool = document.createElement("td");
    const labelWrap = document.createElement("div");
    labelWrap.className = "tool-cell";

    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = row.selected;
    cb.setAttribute("aria-label", `Include ${row.tool.name}`);
    cb.addEventListener("change", (ev) => {
      ev.stopPropagation();
      if (cb.checked) selectedIds.add(row.tool.id);
      else selectedIds.delete(row.tool.id);
      render();
    });

    const textBox = document.createElement("div");
    const nameEl = document.createElement("span");
    nameEl.className = "tool-name";
    nameEl.textContent = row.tool.name;
    const subEl = document.createElement("span");
    subEl.className = "tool-sub";
    const bucketTag = row.emptySeats > 0 ? ` · ${row.billedSeats} billed` : "";
    subEl.textContent = `${row.tool.category}${bucketTag}`;
    textBox.append(nameEl, subEl);
    labelWrap.append(cb, textBox);
    tdTool.appendChild(labelWrap);

    const tdSticker = document.createElement("td");
    tdSticker.className = "num muted";
    tdSticker.textContent = formatUsd(row.activeBaseAnnual, 0);

    const tdTrue = document.createElement("td");
    tdTrue.className = "num strong";
    tdTrue.textContent = formatUsd(row.totalAnnualTco, 0);

    const tdUplift = document.createElement("td");
    tdUplift.className = "num warn";
    tdUplift.textContent = `+${Math.round(row.hiddenMultiplierPct)}%`;

    tr.append(tdTool, tdSticker, tdTrue, tdUplift);
    tr.addEventListener("click", (ev) => {
      if (ev.target === cb) return;
      if (selectedIds.has(row.tool.id)) selectedIds.delete(row.tool.id);
      else selectedIds.add(row.tool.id);
      render();
    });
    tbody.appendChild(tr);
  }
}

function setBilling(next) {
  billingCycle = next;
  const isAnnual = billingCycle === "annual";
  billAnnualBtn.classList.toggle("active", isAnnual);
  billAnnualBtn.setAttribute("aria-selected", String(isAnnual));
  billMonthlyBtn.classList.toggle("active", !isAnnual);
  billMonthlyBtn.setAttribute("aria-selected", String(!isAnnual));
  render();
}

billAnnualBtn.addEventListener("click", () => setBilling("annual"));
billMonthlyBtn.addEventListener("click", () => setBilling("monthly"));

seatsInput.addEventListener("input", () => {
  const v = Math.min(100, Math.max(1, Number(seatsInput.value) || 1));
  seatsRange.value = String(v);
  render();
});

seatsRange.addEventListener("input", () => {
  seatsInput.value = seatsRange.value;
  render();
});

[toggleAi, toggleSso, toggleHidden].forEach((el) => el.addEventListener("input", render));

document.querySelectorAll("[data-seats]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const val = btn.getAttribute("data-seats");
    seatsInput.value = val;
    seatsRange.value = String(Math.min(100, Number(val)));
    render();
  });
});

render();
