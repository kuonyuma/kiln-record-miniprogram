// AUTO-SYNCED SHARED MODULE — 请仅修改仓库根目录 shared/date.js，并运行 pwsh ./scripts/sync-shared.ps1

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
  const parts = String(dateStr || "").split("-").map(Number);
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  d.setDate(d.getDate() + offsetDays);
  return formatDate(d);
}

/**
 * 推算当前归属生产日与班次（本地时区）：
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

/**
 * 拼接生产日与 HH:mm 时间字符串为标准 YYYY-MM-DD HH:mm:ss
 */
function composeBizDateTime(bizDate, timeStr, fallbackNow = new Date()) {
  const datePart = bizDate || inferBizDateAndShift(fallbackNow).bizDate;
  const rawTime = (timeStr || "").trim() || formatTime(fallbackNow);
  const timePart = rawTime.length === 5 ? `${rawTime}:00` : rawTime;
  return `${datePart} ${timePart}`;
}

function daysBetweenInclusive(startDateStr, endDateStr) {
  if (!startDateStr || !endDateStr) return 1;
  const s = String(startDateStr).split("-").map(Number);
  const e = String(endDateStr).split("-").map(Number);
  const startMs = Date.UTC(s[0], s[1] - 1, s[2]);
  const endMs = Date.UTC(e[0], e[1] - 1, e[2]);
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return 1;
  return Math.max(1, Math.floor((endMs - startMs) / 86400000) + 1);
}

/**
 * 东八区当前时间字符串 YYYY-MM-DD HH:mm:ss（兼容云函数 UTC 容器环境）
 */
function nowEast8Str(nowMs = Date.now()) {
  const east8 = new Date(nowMs + 8 * 3600 * 1000);
  return east8.toISOString().replace("T", " ").slice(0, 19);
}

/**
 * 东八区归属生产日与班次（兼容云函数 UTC 容器环境）
 */
function inferEast8BizDateAndShift(nowMs = Date.now()) {
  const east8 = new Date(nowMs + 8 * 3600 * 1000);
  const hour = east8.getUTCHours();
  if (hour >= 8 && hour < 16) {
    return { bizDate: east8.toISOString().slice(0, 10), shift: "day" };
  }
  if (hour >= 16) {
    return { bizDate: east8.toISOString().slice(0, 10), shift: "mid" };
  }
  east8.setUTCDate(east8.getUTCDate() - 1);
  return { bizDate: east8.toISOString().slice(0, 10), shift: "night" };
}

function todayEast8BizDate(nowMs = Date.now()) {
  return inferEast8BizDateAndShift(nowMs).bizDate;
}

module.exports = {
  pad2,
  formatDate,
  formatTime,
  formatDateTime,
  shiftDate,
  inferBizDateAndShift,
  composeBizDateTime,
  daysBetweenInclusive,
  nowEast8Str,
  inferEast8BizDateAndShift,
  todayEast8BizDate,
};
