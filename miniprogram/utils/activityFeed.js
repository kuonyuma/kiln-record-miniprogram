const { getStatusBadge } = require("./statusTheme");

const HIGHLIGHT_DURATION_MS = 2 * 60 * 1000;

function extractTimeShort(isoStr) {
  if (!isoStr || isoStr.length < 16) return "--:--";
  return isoStr.slice(11, 16);
}

function buildTempSummary(t) {
  const parts = [];
  if (t.actualTemp !== null && t.actualTemp !== undefined) parts.push(`实 ${t.actualTemp}°`);
  if (t.furnaceTemp !== null && t.furnaceTemp !== undefined) parts.push(`炉 ${t.furnaceTemp}°`);
  if (t.avgFurnaceTemp !== null && t.avgFurnaceTemp !== undefined) parts.push(`均 ${t.avgFurnaceTemp}°`);
  if (t.note) parts.push(t.note);
  return parts.join(" · ") || "温度巡检";
}

/**
 * 将当日「工艺事件 + 产量称重 + 炉温巡检」合并为统一时间轴动态流（按时间倒序）
 */
function buildDailyActivities(report = {}, enabledPlugins = {}) {
  const includeTemp = enabledPlugins.temp !== false;
  const includeEvent = enabledPlugins.event !== false;
  const activities = [];

  (report.furnaceReports || []).forEach((fr) => {
    (fr.shifts || []).forEach((s) => {
      (s.items || []).forEach((it) => {
        if (it.kind !== "weight") return;
        const sortTime = it.recordedAt || `${report.bizDate || ""} 00:00:00`;
        const noteSuffix = it.note ? ` · ${it.note}` : "";
        activities.push({
          _id: `out_${it._id}`,
          category: "output",
          categoryLabel: "产量",
          sortTime,
          createdAtMs: Number(it.createdAtMs || 0),
          timeShort: extractTimeShort(sortTime),
          furnaceCode: fr.furnaceCode,
          furnaceName: fr.furnaceName,
          productCode: it.productCode || "",
          tagText: "产量",
          badgeKey: "running",
          summary: `${s.shiftName} · ${it.productCode || "-"} · ${it.weightKg} kg${noteSuffix}`,
        });
      });
    });
  });

  if (includeTemp) {
    (report.temperatures || []).forEach((t) => {
      const sortTime = t.measuredAt || `${report.bizDate || ""} 00:00:00`;
      const statusBadge = getStatusBadge(t.statusTag);
      const tagText = statusBadge ? `炉温·${statusBadge.text}` : "炉温";
      const badgeKey = statusBadge ? statusBadge.styleKey : "cyan";

      activities.push({
        _id: `tmp_${t._id}`,
        category: "temp",
        categoryLabel: "炉温",
        sortTime,
        createdAtMs: Number(t.createdAtMs || 0),
        timeShort: extractTimeShort(sortTime),
        furnaceCode: t.furnaceCode,
        furnaceName: t.furnaceName || t.furnaceCode,
        productCode: t.productCode || "",
        tagText,
        badgeKey,
        summary: buildTempSummary(t),
      });
    });
  }

  if (includeEvent) {
    (report.events || []).forEach((ev) => {
      const sortTime = ev.eventTime || `${report.bizDate || ""} 00:00:00`;
      const badge = getStatusBadge(ev.eventType);
      activities.push({
        _id: `evt_${ev._id}`,
        category: "event",
        categoryLabel: "事件",
        sortTime,
        createdAtMs: Number(ev.createdAtMs || 0),
        timeShort: extractTimeShort(sortTime),
        furnaceCode: ev.furnaceCode,
        furnaceName: ev.furnaceName || ev.furnaceCode,
        productCode: ev.productCode || "",
        tagText: ev.eventType || "事件",
        badgeKey: badge ? badge.styleKey : "blue",
        summary: ev.detail || ev.productCode || "无补充说明",
      });
    });
  }

  return activities.sort((a, b) => {
    const tCmp = (b.sortTime || "").localeCompare(a.sortTime || "");
    if (tCmp !== 0) return tCmp;
    return (b.createdAtMs || 0) - (a.createdAtMs || 0);
  });
}

/**
 * 找出创建时间最新且距离现在不足 durationMs（默认 2 分钟）的一条动态
 */
function findLatestHighlight(activities = [], nowMs = Date.now(), durationMs = HIGHLIGHT_DURATION_MS) {
  let latest = null;
  for (let i = 0; i < activities.length; i++) {
    const item = activities[i];
    const ts = Number(item.createdAtMs || 0);
    if (ts <= 0) continue;
    if (!latest || ts > latest.createdAtMs) {
      latest = item;
    }
  }
  if (!latest) return { highlightId: "", remainingMs: 0 };

  const elapsed = nowMs - latest.createdAtMs;
  if (elapsed >= durationMs) {
    return { highlightId: "", remainingMs: 0 };
  }
  return {
    highlightId: latest._id,
    remainingMs: Math.max(0, durationMs - Math.max(0, elapsed)),
  };
}

module.exports = {
  HIGHLIGHT_DURATION_MS,
  buildDailyActivities,
  findLatestHighlight,
};
