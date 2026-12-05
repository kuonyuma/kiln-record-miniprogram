const dataService = require("../core/dataService");

/**
 * 插件 3：工艺事件模块（可自由启停）
 */
module.exports = {
  id: "event",
  title: "工艺事件",
  shortTitle: "事件",
  description: "快捷点选加料、开火、转料、扒炉、换设备、堵料等节点",
  order: 3,
  required: false,
  defaultEnabled: true,
  needsFurnace: true,
  needsProduct: true,
  needsShift: true,
  needsLeader: false,
  reportTabs: [{ id: "events", title: "工艺日志", order: 4 }],
  submit: (payload) => dataService.addProcessEvent(payload),
};
