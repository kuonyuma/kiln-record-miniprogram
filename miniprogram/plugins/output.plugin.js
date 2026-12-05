const dataService = require("../core/dataService");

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
  needsFurnace: true,
  needsProduct: true,
  needsShift: true,
  needsLeader: true,
  reportTabs: [
    { id: "daily", title: "产量日报", order: 1 },
    { id: "runs", title: "跨天批次", order: 2 },
  ],
  submit: (payload) => dataService.addOutputRecord(payload),
};
