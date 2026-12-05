const dataService = require("../../core/dataService");
const { registry } = require("../../plugins/index");
const { inferBizDateAndShift } = require("../../utils/date");
const { buildDailyActivities } = require("../../utils/activityFeed");
const ui = require("../../utils/ui");

Page({
  data: {
    bizDate: "",
    modeInfo: { mode: "local", label: "" },
    plugins: { temp: true, event: true, energy: true },
    runningCount: 0,
    products: [],
    switchVisible: false,
    switchTarget: {},
    eventDrawerOpen: false,
    pageStyle: "",
    activities: [],
    report: {
      grandTotalWeightKg: 0,
      grandTotalGasM3: 0,
      shiftSummaries: [],
      furnaceReports: [],
      events: [],
    },
  },

  onLoad() {
    this.setData({ bizDate: inferBizDateAndShift().bizDate });
  },

  onShow() {
    this.loadData();
  },

  onPullDownRefresh() {
    this.loadData().finally(() => wx.stopPullDownRefresh());
  },

  async loadData() {
    const plugins = {
      temp: registry.isEnabled("temp"),
      event: registry.isEnabled("event"),
      energy: registry.isEnabled("energy"),
    };
    this.setData({
      modeInfo: dataService.getModeInfo(),
      plugins,
    });

    try {
      const [report, master] = await Promise.all([
        dataService.getDailyReport(this.data.bizDate),
        dataService.getMasterData(),
      ]);

      const furnaceReports = (report.furnaceReports || []).map((fr) => ({
        ...fr,
        latestTemp: fr.latestTemp
          ? { ...fr.latestTemp, measuredAtShort: (fr.latestTemp.measuredAt || "").slice(5, 16) }
          : null,
      }));
      const events = (report.events || []).map((e) => ({
        ...e,
        timeShort: (e.eventTime || "").slice(11, 16) || "--:--",
      }));
      const activities = buildDailyActivities(report, plugins);

      this.setData({
        runningCount: furnaceReports.filter((f) => f.status === "running").length,
        products: master.products || [],
        activities,
        report: { ...report, furnaceReports, events },
      });
    } catch (err) {
      ui.toast(err.message || "加载数据失败");
    }
  },

  onDateChange(e) {
    this.setData({ bizDate: e.detail.value }, () => this.loadData());
  },

  goSettings() {
    wx.switchTab({ url: "/pages/settings/index" });
  },

  onQuickRecord(e) {
    const { furnaceCode, tab } = e.detail;
    getApp().globalData.pendingRecordIntent = { tab, furnaceCode, bizDate: this.data.bizDate };
    wx.switchTab({ url: "/pages/record/index" });
  },

  onQuickEvent() {
    getApp().globalData.pendingRecordIntent = { tab: "event", bizDate: this.data.bizDate };
    wx.switchTab({ url: "/pages/record/index" });
  },

  syncPageScrollLock(switchVisible, eventDrawerOpen) {
    const locked = Boolean(switchVisible || eventDrawerOpen);
    this.setData({
      switchVisible,
      eventDrawerOpen,
      pageStyle: locked ? "overflow: hidden;" : "",
    });
  },

  onEventDrawerToggle(e) {
    this.syncPageScrollLock(this.data.switchVisible, Boolean(e.detail.visible));
  },

  onOpenSwitch(e) {
    this.setData({ switchTarget: e.detail.furnace || {} });
    this.syncPageScrollLock(true, this.data.eventDrawerOpen);
  },

  onCloseSwitch() {
    this.syncPageScrollLock(false, this.data.eventDrawerOpen);
  },

  async onConfirmSwitch(e) {
    const { furnaceCode, actionType, newProduct, detail } = e.detail;
    try {
      await ui.withLoading("正在更新...", () =>
        dataService.switchFurnaceState({
          furnaceCode,
          actionType,
          newProduct,
          detail,
          bizDate: this.data.bizDate,
          shift: inferBizDateAndShift().shift,
        })
      );
      ui.success(actionType === "stop" ? "已停炉" : "状态已切换");
      this.syncPageScrollLock(false, this.data.eventDrawerOpen);
      this.loadData();
    } catch (err) {
      ui.toast(err.message || "操作失败");
    }
  },
});
