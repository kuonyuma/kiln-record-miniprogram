const dataService = require("../core/dataService");
const { COLLECTIONS } = require("../shared/constants");
const { extractTimeShort } = require("../utils/activityFeed");
const { getStatusBadge } = require("../utils/statusTheme");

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
  collection: COLLECTIONS.EVENTS,

  needsFurnace: true,
  needsProduct: true,
  productRequired: false,
  needsShift: true,
  needsLeader: false,

  feedAction: { label: "+ 记事件" },
  activityCategory: { label: "工艺事件", value: "event", order: 3 },
  reportTabs: [{ id: "events", title: "工艺日志", order: 4 }],

  buildActivities(report = {}) {
    return (report.events || []).map((ev) => {
      const sortTime = ev.eventTime || `${report.bizDate || ""} 00:00:00`;
      const badge = getStatusBadge(ev.eventType);
      return {
        _id: `evt_${ev._id}`,
        category: "event",
        categoryLabel: "事件",
        sortTime,
        createdAtMs: Number(ev.createdAtMs || 0),
        timeShort: extractTimeShort(sortTime),
        furnaceCode: ev.furnaceCode,
        furnaceName: ev.furnaceName || ev.furnaceCode,
        productCode: ev.productCode || "",
        tagText: ev.eventType || "事件",
        badgeKey: badge ? badge.styleKey : "blue",
        summary: ev.detail || ev.productCode || "无补充说明",
      };
    });
  },

  submit: (payload) => dataService.addProcessEvent(payload),
};
