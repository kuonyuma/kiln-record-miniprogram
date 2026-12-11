const dataService = require("../core/dataService");
const { COLLECTIONS } = require("../shared/constants");
const { roundNumber } = require("../shared/reportCalc");
const { extractTimeShort } = require("../utils/activityFeed");

/**
 * 插件 1：产量称重模块（核心必选模块）
 */
module.exports = {
  id: "output",
  title: "产量称重",
  shortTitle: "产量",
  description: "记录单笔出料重量，自动按班次与跨天炉次汇总",
  order: 1,
  required: true,
  defaultEnabled: true,
  collection: COLLECTIONS.OUTPUTS,

  needsFurnace: true,
  needsProduct: true,
  productRequired: true,
  needsShift: true,
  needsLeader: true,

  quickAction: { label: "+ 记产量", primary: true, order: 1 },
  activityCategory: { label: "产量", value: "output", order: 1 },
  reportTabs: [
    { id: "daily", title: "产量日报", order: 1 },
    { id: "runs", title: "跨天批次", order: 2 },
  ],

  buildActivities(report = {}) {
    const list = [];
    (report.furnaceReports || []).forEach((fr) => {
      (fr.shifts || []).forEach((s) => {
        (s.items || []).forEach((it) => {
          if (it.kind !== "weight") return;
          const sortTime = it.recordedAt || `${report.bizDate || ""} 00:00:00`;
          const noteSuffix = it.note ? ` · ${it.note}` : "";
          list.push({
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
    return list;
  },

  extractRecordHints(report = {}, { furnaceCode } = {}) {
    const fr = (report.furnaceReports || []).find((f) => f.furnaceCode === furnaceCode);
    const recentOutputs = [];
    if (fr && fr.shifts) {
      fr.shifts.forEach((s) => {
        (s.items || []).forEach((it) => {
          if (it.kind === "weight") {
            recentOutputs.push({
              _id: it._id,
              shiftShort: s.shortName,
              productCode: it.productCode,
              weightKg: it.weightKg,
              canDelete: it.canDelete,
            });
          }
        });
      });
    }
    return {
      recentOutputs,
      recentOutputSum: roundNumber(
        recentOutputs.reduce((sum, r) => sum + Number(r.weightKg || 0), 0)
      ),
    };
  },

  submit: (payload) => dataService.addOutputRecord(payload),
};
