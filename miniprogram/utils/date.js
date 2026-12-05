function pad2(n) {
  return n < 10 ? `0${n}` : `${n}`;
}

function formatDate(dateObj) {
  const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function formatTime(dateObj) {
  const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function formatDateTime(dateObj) {
  const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
  return `${formatDate(d)} ${formatTime(d)}:${pad2(d.getSeconds())}`;
}

function shiftDate(dateStr, offsetDays) {
  const parts = dateStr.split("-").map(Number);
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  d.setDate(d.getDate() + offsetDays);
  return formatDate(d);
}

/**
 * 推算当前归属生产日与班次：
 * - 08:00 - 15:59 -> 当日 白班 (day)
 * - 16:00 - 23:59 -> 当日 中班 (mid)
 * - 00:00 - 07:59 -> 前一日 夜班 (night)
 */
function inferBizDateAndShift(now = new Date()) {
  const hour = now.getHours();
  if (hour >= 8 && hour < 16) {
    return { bizDate: formatDate(now), shift: "day" };
  }
  if (hour >= 16) {
    return { bizDate: formatDate(now), shift: "mid" };
  }
  const prev = new Date(now.getTime());
  prev.setDate(prev.getDate() - 1);
  return { bizDate: formatDate(prev), shift: "night" };
}

function daysBetweenInclusive(startDateStr, endDateStr) {
  if (!startDateStr || !endDateStr) return 1;
  const s = startDateStr.split("-").map(Number);
  const e = endDateStr.split("-").map(Number);
  const startMs = Date.UTC(s[0], s[1] - 1, s[2]);
  const endMs = Date.UTC(e[0], e[1] - 1, e[2]);
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return 1;
  return Math.max(1, Math.floor((endMs - startMs) / 86400000) + 1);
}

module.exports = {
  pad2,
  formatDate,
  formatTime,
  formatDateTime,
  shiftDate,
  inferBizDateAndShift,
  daysBetweenInclusive,
};
