const dataService = require("../core/dataService");
const { COLLECTIONS } = require("../shared/constants");
const { extractTimeShort } = require("../utils/activityFeed");
const { getStatusBadge } = require("../utils/statusTheme");

function buildTempSummary(t) {
  const parts = [];
  if (t.actualTemp !== null && t.actualTemp !== undefined) parts.push(`实 ${t.actualTemp}°`);
  if (t.furnaceTemp !== null && t.furnaceTemp !== undefined) parts.push(`炉 ${t.furnaceTemp}°`);
  if (t.avgFurnaceTemp !== null && t.avgFurnaceTemp !== undefined) parts.push(`均 ${t.avgFurnaceTemp}°`);
  if (t.note) parts.push(t.note);
  return parts.join(" · ") || "温度巡检";
}

/**
 * 插件 2：炉温巡检模块（可自由启停）
 */
module.exports = {
  id: "temp",
  title: "炉温巡检",
  shortTitle: "炉温",
  description: "记录实际温度、炉温、平均炉温及异常炉况，含超范围防呆提醒",
  order: 2,
  required: false,
  defaultEnabled: true,
  collection: COLLECTIONS.TEMPERATURES,

  needsFurnace: true,
  needsProduct: true,
  productRequired: false,
  needsShift: false,
  needsLeader: false,

  quickAction: { label: "+ 记温度", primary: false, order: 2 },
  activityCategory: { label: "炉温", value: "temp", order: 2 },
  reportTabs: [{ id: "temp", title: "炉温台账", order: 3 }],

  buildActivities(report = {}) {
    return (report.temperatures || []).map((t) => {
      const sortTime = t.measuredAt || `${report.bizDate || ""} 00:00:00`;
      const statusBadge = getStatusBadge(t.statusTag);
      return {
        _id: `tmp_${t._id}`,
        category: "temp",
        categoryLabel: "炉温",
        sortTime,
        createdAtMs: Number(t.createdAtMs || 0),
        timeShort: extractTimeShort(sortTime),
        furnaceCode: t.furnaceCode,
        furnaceName: t.furnaceName || t.furnaceCode,
        productCode: t.productCode || "",
        tagText: statusBadge ? `炉温·${statusBadge.text}` : "炉温",
        badgeKey: statusBadge ? statusBadge.styleKey : "cyan",
        summary: buildTempSummary(t),
      };
    });
  },

  submit: (payload) => dataService.addTempRecord(payload),
};
