const dataService = require("../core/dataService");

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
  needsFurnace: false,
  needsProduct: false,
  needsShift: true,
  needsLeader: true,
  reportTabs: [],
  submit: (payload) => dataService.saveEnergyRecord(payload),
};
