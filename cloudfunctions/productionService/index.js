const { cloud } = require("./lib/db");
const master = require("./handlers/master");
const furnace = require("./handlers/furnace");
const records = require("./handlers/records");
const report = require("./handlers/report");

/**
 * Action 路由表（插件式扩展：新增能力只需在此注册 handler）
 */
const ACTION_HANDLERS = {
  initCollections: master.initCollections,
  getMasterData: master.getMasterData,
  manageMasterData: master.manageMasterData,

  switchFurnaceState: furnace.switchFurnaceState,

  addOutputRecord: records.addOutputRecord,
  addTempRecord: records.addTempRecord,
  addProcessEvent: records.addProcessEvent,
  saveEnergyRecord: records.saveEnergyRecord,
  deleteRecord: records.deleteRecord,

  getDashboard: report.getDailyReport,
  getDailyReport: report.getDailyReport,
  exportDailyCsv: report.exportDailyCsv,
};

exports.main = async (event = {}) => {
  const { OPENID } = cloud.getWXContext();
  const action = event.action || event.type;
  const payload = event.payload || event;
  const handler = ACTION_HANDLERS[action];

  if (!handler) {
    return { success: false, errMsg: `未知操作: ${action}` };
  }

  try {
    const data = await handler(payload, OPENID);
    return { success: true, data };
  } catch (err) {
    return {
      success: false,
      errMsg: err && err.message ? err.message : String(err),
    };
  }
};
