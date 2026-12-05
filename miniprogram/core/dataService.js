const cloudAdapter = require("./storage/cloudAdapter");
const localAdapter = require("./storage/localAdapter");

function isCloudReady() {
  try {
    const app = getApp();
    return Boolean(
      app &&
        app.globalData &&
        app.globalData.env &&
        app.globalData.env.trim() &&
        app.globalData.useCloud !== false &&
        typeof wx !== "undefined" &&
        wx.cloud
    );
  } catch (_) {
    return false;
  }
}

function getAdapter() {
  return isCloudReady() ? cloudAdapter : localAdapter;
}

function getModeInfo() {
  const app = typeof getApp === "function" ? getApp() : null;
  const env = (app && app.globalData && app.globalData.env) || "";
  const cloud = isCloudReady();
  return {
    mode: cloud ? "cloud" : "local",
    env,
    label: cloud ? `云开发已连接 · ${env}` : "本地演示模式",
  };
}

/**
 * 统一数据服务门面：页面与组件只依赖此模块，不感知云端/本地存储细节
 */
module.exports = {
  getModeInfo,
  resetLocalDemoData: () => localAdapter.resetDemoData(),
  initCloudCollections: () => getAdapter().initCloudCollections(),
  getMasterData: () => getAdapter().getMasterData(),
  getDailyReport: (bizDate) => getAdapter().getDailyReport(bizDate),
  addOutputRecord: (payload) => getAdapter().addOutputRecord(payload),
  addTempRecord: (payload) => getAdapter().addTempRecord(payload),
  addProcessEvent: (payload) => getAdapter().addProcessEvent(payload),
  switchFurnaceState: (payload) => getAdapter().switchFurnaceState(payload),
  saveEnergyRecord: (payload) => getAdapter().saveEnergyRecord(payload),
  deleteRecord: (collection, id) => getAdapter().deleteRecord(collection, id),
  manageMasterData: (payload) => getAdapter().manageMasterData(payload),
  exportDailyCsv: (bizDate, exportType) => getAdapter().exportDailyCsv(bizDate, exportType),
};
