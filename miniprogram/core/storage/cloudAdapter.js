/**
 * 微信云开发存储驱动：所有操作统一转发至 productionService 云函数
 */
async function callCloud(action, payload = {}) {
  const res = await wx.cloud.callFunction({
    name: "productionService",
    data: { action, payload },
  });
  const result = res && res.result;
  if (!result || !result.success) {
    throw new Error((result && result.errMsg) || "云函数调用失败");
  }
  return result.data;
}

module.exports = {
  name: "cloud",
  initCloudCollections: () => callCloud("initCollections"),
  getMasterData: () => callCloud("getMasterData"),
  getDailyReport: (bizDate) => callCloud("getDailyReport", { bizDate }),
  addOutputRecord: (payload) => callCloud("addOutputRecord", payload),
  addTempRecord: (payload) => callCloud("addTempRecord", payload),
  addProcessEvent: (payload) => callCloud("addProcessEvent", payload),
  switchFurnaceState: (payload) => callCloud("switchFurnaceState", payload),
  saveEnergyRecord: (payload) => callCloud("saveEnergyRecord", payload),
  deleteRecord: (collection, id) => callCloud("deleteRecord", { collection, id }),
  manageMasterData: (payload) => callCloud("manageMasterData", payload),
  exportDailyCsv: (bizDate, exportType = "daily") =>
    callCloud("exportDailyCsv", { bizDate, exportType, uploadToCloud: true }),
};
