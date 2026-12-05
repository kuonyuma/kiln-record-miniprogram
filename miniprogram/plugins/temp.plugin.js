const dataService = require("../core/dataService");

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
  needsFurnace: true,
  needsProduct: true,
  needsShift: false,
  needsLeader: false,
  reportTabs: [{ id: "temp", title: "炉温台账", order: 3 }],
  submit: (payload) => dataService.addTempRecord(payload),
};
