const dataService = require("../core/dataService");
const { COLLECTIONS } = require("../shared/constants");

/**
 * 插件 4：班次燃气模块（可自由启停）
 */
module.exports = {
  id: "energy",
  title: "班次燃气",
  shortTitle: "燃气",
  description: "按白/中/夜记录天然气消耗，支持直接录入或起止表读数相减",
  order: 4,
  required: false,
  defaultEnabled: true,
  collection: COLLECTIONS.ENERGIES,

  needsFurnace: false,
  needsProduct: false,
  productRequired: false,
  needsShift: true,
  needsLeader: true,
  reportTabs: [],

  extractRecordHints(report = {}, { shift } = {}) {
    const shiftSummary = (report.shiftSummaries || []).find((s) => s.code === shift);
    return {
      currentShiftGas: shiftSummary?.hasEnergy ? String(shiftSummary.gasM3) : "",
      energyRevision: shiftSummary?.energyRevision ?? null,
    };
  },

  submit: (payload) => dataService.saveEnergyRecord(payload),
};
