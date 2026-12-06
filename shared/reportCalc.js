// AUTO-SYNCED SHARED MODULE — 请仅修改仓库根目录 shared/reportCalc.js，并运行 pwsh ./scripts/sync-shared.ps1

const { SHIFTS } = require("./constants");
const { daysBetweenInclusive } = require("./date");

function roundNumber(value, digits = 2) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  const factor = Math.pow(10, digits);
  return Math.round(num * factor) / factor;
}

function escapeCsvCell(value) {
  const raw = value === null || value === undefined ? "" : String(value);
  return /[",\r\n]/.test(raw) ? `"${raw.replace(/"/g, '""')}"` : raw;
}

function buildShiftTimeline(records = []) {
  const timeline = [];
  let prevProduct = "";

  records.forEach((rec) => {
    const currentProd = rec.productCode || "";
    if (prevProduct && currentProd && currentProd !== prevProduct) {
      timeline.push({
        kind: "switch",
        label: `转料 ${currentProd}`,
        productCode: currentProd,
      });
    }
    timeline.push({
      kind: "weight",
      _id: rec._id,
      weightKg: roundNumber(rec.weightKg),
      productCode: currentProd,
      recordedAt: rec.recordedAt,
      createdAtMs: rec.createdAtMs || 0,
      note: rec.note || "",
    });
    if (currentProd) prevProduct = currentProd;
  });

  return timeline;
}

function buildDailyReport({
  bizDate,
  furnaces = [],
  outputs = [],
  temperatures = [],
  events = [],
  energies = [],
  runs = [],
  runOutputs = [],
}) {
  const sortedFurnaces = [...furnaces].sort(
    (a, b) => (a.sortOrder || 0) - (b.sortOrder || 0)
  );

  const shiftTotalsMap = {};
  const energyByShift = {};
  SHIFTS.forEach((s) => {
    shiftTotalsMap[s.code] = {
      code: s.code,
      name: s.name,
      shortName: s.shortName,
      leaderName: s.defaultLeader,
      totalWeightKg: 0,
      gasM3: 0,
    };
  });

  energies.forEach((item) => {
    if (!item || !item.shift) return;
    energyByShift[item.shift] = item;
    if (shiftTotalsMap[item.shift]) {
      shiftTotalsMap[item.shift].gasM3 = roundNumber(item.gasM3 || 0);
      if (item.leaderName) {
        shiftTotalsMap[item.shift].leaderName = item.leaderName;
      }
    }
  });

  const furnaceReports = sortedFurnaces.map((furnace) => {
    const fOutputs = outputs
      .filter((r) => r.furnaceCode === furnace.code)
      .sort((a, b) => (a.recordedAt || "").localeCompare(b.recordedAt || ""));
    const fEvents = events
      .filter((e) => e.furnaceCode === furnace.code)
      .sort((a, b) => (a.eventTime || "").localeCompare(b.eventTime || ""));
    const fTemps = temperatures
      .filter((t) => t.furnaceCode === furnace.code)
      .sort((a, b) => (b.measuredAt || "").localeCompare(a.measuredAt || ""));

    const shiftDetails = SHIFTS.map((shiftMeta) => {
      const items = fOutputs.filter((r) => r.shift === shiftMeta.code);
      const totalWeightKg = roundNumber(
        items.reduce((sum, r) => sum + Number(r.weightKg || 0), 0)
      );
      const leaderName =
        (items[0] && items[0].leaderName) ||
        (energyByShift[shiftMeta.code] && energyByShift[shiftMeta.code].leaderName) ||
        shiftMeta.defaultLeader;

      if (shiftTotalsMap[shiftMeta.code]) {
        shiftTotalsMap[shiftMeta.code].totalWeightKg = roundNumber(
          shiftTotalsMap[shiftMeta.code].totalWeightKg + totalWeightKg
        );
        if (items[0] && items[0].leaderName) {
          shiftTotalsMap[shiftMeta.code].leaderName = items[0].leaderName;
        }
      }

      return {
        shift: shiftMeta.code,
        shiftName: shiftMeta.name,
        shortName: shiftMeta.shortName,
        leaderName,
        products: Array.from(new Set(items.map((r) => r.productCode).filter(Boolean))),
        items: buildShiftTimeline(items),
        recordCount: items.length,
        totalWeightKg,
      };
    });

    const furnaceTotalKg = roundNumber(
      shiftDetails.reduce((sum, s) => sum + s.totalWeightKg, 0)
    );
    const productsToday = Array.from(
      new Set(
        [
          ...fOutputs.map((r) => r.productCode),
          furnace.status === "running" ? furnace.currentProduct : "",
        ].filter(Boolean)
      )
    );

    return {
      furnaceCode: furnace.code,
      furnaceName: furnace.name,
      category: furnace.category || "production",
      status: furnace.status || "stopped",
      currentProduct: furnace.currentProduct || "",
      currentRunId: furnace.currentRunId || "",
      productsToday,
      totalWeightKg: furnaceTotalKg,
      shifts: shiftDetails,
      events: fEvents,
      latestTemp: fTemps[0] || null,
      tempCount: fTemps.length,
    };
  });

  const shiftSummaries = SHIFTS.map((s) => shiftTotalsMap[s.code]);
  const grandTotalWeightKg = roundNumber(
    shiftSummaries.reduce((sum, s) => sum + s.totalWeightKg, 0)
  );
  const grandTotalGasM3 = roundNumber(
    shiftSummaries.reduce((sum, s) => sum + s.gasM3, 0)
  );

  const outputsByRunId = {};
  (runOutputs.length ? runOutputs : outputs).forEach((rec) => {
    if (!rec.runId) return;
    if (!outputsByRunId[rec.runId]) outputsByRunId[rec.runId] = [];
    outputsByRunId[rec.runId].push(rec);
  });

  const furnaceNameMap = Object.fromEntries(
    sortedFurnaces.map((f) => [f.code, f.name])
  );

  const runSummaries = runs
    .filter((run) => {
      const start = run.startDate || "";
      const end = run.endDate || bizDate;
      return !start || (start <= bizDate && end >= bizDate) || run.status === "active";
    })
    .map((run) => {
      const recs = (outputsByRunId[run._id] || []).filter(
        (r) => !bizDate || !r.bizDate || r.bizDate <= bizDate
      );
      const totalWeightKg = roundNumber(
        Number(run.initialWeightKg || 0) +
          recs.reduce((sum, r) => sum + Number(r.weightKg || 0), 0)
      );
      const effectiveEndDate =
        run.endDate && run.endDate <= bizDate ? run.endDate : bizDate;
      const startDate = run.startDate || bizDate;
      const days = daysBetweenInclusive(startDate, effectiveEndDate);

      return {
        runId: run._id,
        furnaceCode: run.furnaceCode,
        furnaceName: furnaceNameMap[run.furnaceCode] || run.furnaceCode,
        productCode: run.productCode,
        startDate,
        endDate: effectiveEndDate,
        status: run.status || "active",
        days,
        totalWeightKg,
        summaryText: `${run.productCode} ${startDate.slice(5)}～${effectiveEndDate.slice(5)} 共计${days}天 ${totalWeightKg} kg`,
      };
    })
    .sort((a, b) => a.furnaceCode.localeCompare(b.furnaceCode));

  return {
    bizDate,
    grandTotalWeightKg,
    grandTotalGasM3,
    shiftSummaries,
    furnaceReports,
    runSummaries,
    temperatures: [...temperatures].sort((a, b) =>
      (b.measuredAt || "").localeCompare(a.measuredAt || "")
    ),
    events: [...events].sort((a, b) =>
      (b.eventTime || "").localeCompare(a.eventTime || "")
    ),
  };
}

function generateDailyCsv(report) {
  const lines = [];
  const pushRow = (cells) => {
    lines.push(cells.map(escapeCsvCell).join(","));
  };

  pushRow([`产量统计表 ${report.bizDate}`]);
  pushRow([]);
  pushRow([
    "产线/窑炉",
    "状态",
    "涉及产品",
    "白班班长",
    "白班明细(kg)",
    "白班合计(kg)",
    "中班班长",
    "中班明细(kg)",
    "中班合计(kg)",
    "夜班班长",
    "夜班明细(kg)",
    "夜班合计(kg)",
    "日合计(kg)",
    "工艺事件与备注",
  ]);

  report.furnaceReports.forEach((fr) => {
    const byShift = Object.fromEntries((fr.shifts || []).map((s) => [s.shift, s]));
    const formatShiftItems = (s) => {
      if (!s || !s.items || !s.items.length) return "";
      return s.items
        .map((it) => (it.kind === "switch" ? `[${it.label}]` : `${it.weightKg}`))
        .join(" / ");
    };
    const eventText = (fr.events || [])
      .map((e) => `${(e.eventTime || "").slice(11, 16)} ${e.eventType}${e.detail ? `(${e.detail})` : ""}`)
      .join("；");

    const day = byShift.day || {};
    const mid = byShift.mid || {};
    const night = byShift.night || {};

    pushRow([
      fr.furnaceName,
      fr.status === "running" ? "运行中" : "停炉",
      (fr.productsToday || []).join(" / ") || (fr.status === "stopped" ? "停炉" : ""),
      day.leaderName || "",
      formatShiftItems(day),
      day.totalWeightKg || 0,
      mid.leaderName || "",
      formatShiftItems(mid),
      mid.totalWeightKg || 0,
      night.leaderName || "",
      formatShiftItems(night),
      night.totalWeightKg || 0,
      fr.totalWeightKg || 0,
      eventText,
    ]);
  });

  pushRow([]);
  pushRow(["班次汇总", "班次", "班组长", "班次总产量(kg)", "班次天然气(m³)"]);
  (report.shiftSummaries || []).forEach((s) => {
    pushRow(["", s.name, s.leaderName, s.totalWeightKg, s.gasM3]);
  });
  pushRow(["全厂总计", "", "", report.grandTotalWeightKg, report.grandTotalGasM3]);

  if (report.runSummaries && report.runSummaries.length) {
    pushRow([]);
    pushRow(["跨天产品批次统计", "窑炉", "产品", "起始日", "截止日", "累计天数", "累计产量(kg)"]);
    report.runSummaries.forEach((r) => {
      pushRow(["", r.furnaceName, r.productCode, r.startDate, r.endDate, r.days, r.totalWeightKg]);
    });
  }

  return "\uFEFF" + lines.join("\r\n");
}

function generateTempCsv(bizDate, temperatures = [], furnaceNameMap = {}) {
  const lines = [];
  const pushRow = (cells) => {
    lines.push(cells.map(escapeCsvCell).join(","));
  };

  pushRow([`窑炉温度巡检记录 ${bizDate || "全部"}`]);
  pushRow([
    "窑炉",
    "产品型号",
    "记录时间",
    "实际温度(℃)",
    "炉温(℃)",
    "平均炉温(℃)",
    "附加参数",
    "状态标签",
    "备注",
  ]);

  temperatures.forEach((t) => {
    pushRow([
      furnaceNameMap[t.furnaceCode] || t.furnaceName || t.furnaceCode,
      t.productCode || "",
      t.measuredAt || "",
      t.actualTemp !== null && t.actualTemp !== undefined ? t.actualTemp : "",
      t.furnaceTemp !== null && t.furnaceTemp !== undefined ? t.furnaceTemp : "",
      t.avgFurnaceTemp !== null && t.avgFurnaceTemp !== undefined ? t.avgFurnaceTemp : "",
      t.extraParam !== null && t.extraParam !== undefined ? t.extraParam : "",
      t.statusTag || "正常",
      t.note || "",
    ]);
  });

  return "\uFEFF" + lines.join("\r\n");
}

module.exports = {
  roundNumber,
  escapeCsvCell,
  buildShiftTimeline,
  buildDailyReport,
  generateDailyCsv,
  generateTempCsv,
};
