const HIGHLIGHT_DURATION_MS = 2 * 60 * 1000;

function extractTimeShort(isoStr) {
  if (!isoStr || isoStr.length < 16) return "--:--";
  return isoStr.slice(11, 16);
}

/**
 * 聚合所有已启用插件生成的动态项，并按发生时间与创建时间戳倒序排列
 */
function buildDailyActivities(report = {}, enabledPlugins = []) {
  const activities = [];

  (enabledPlugins || []).forEach((plugin) => {
    if (plugin && typeof plugin.buildActivities === "function") {
      const items = plugin.buildActivities(report) || [];
      activities.push(...items);
    }
  });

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
  extractTimeShort,
  buildDailyActivities,
  findLatestHighlight,
};
