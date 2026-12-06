const dataService = require("../../core/dataService");
const { navigateToRecord } = require("../../core/navigationIntent");
const { registry } = require("../../plugins/index");
const { inferBizDateAndShift } = require("../../shared/date");
const { buildDailyActivities } = require("../../utils/activityFeed");
const ui = require("../../utils/ui");

Page({
  data: {
    bizDate: "",
    modeInfo: { mode: "local", label: "" },
    showEnergyKpi: true,
    quickActions: [],
    feedAction: null,
    activityCategories: [],
    runningCount: 0,
    products: [],
    switchVisible: false,
    switchTarget: {},
    drawerVisible: false,
    pageStyle: "",
    activities: [],
    report: {
      grandTotalWeightKg: 0,
      grandTotalGasM3: 0,
      shiftSummaries: [],
      furnaceReports: [],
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
    const enabledPlugins = registry.listEnabled();
    this.setData({
      modeInfo: dataService.getModeInfo(),
      showEnergyKpi: registry.isEnabled("energy"),
      quickActions: registry.listFurnaceQuickActions(),
      feedAction: registry.getPrimaryFeedAction(),
      activityCategories: registry.listActivityCategories(),
    });

    try {
      const [report, master] = await Promise.all([
        dataService.getDailyReport(this.data.bizDate),
        dataService.getMasterData(),
      ]);

      const furnaceReports = report.furnaceReports || [];
      const activities = buildDailyActivities(report, enabledPlugins);

      this.setData({
        runningCount: furnaceReports.filter((f) => f.status === "running").length,
        products: master.products || [],
        activities,
        report: {
          grandTotalWeightKg: report.grandTotalWeightKg || 0,
          grandTotalGasM3: report.grandTotalGasM3 || 0,
          shiftSummaries: report.shiftSummaries || [],
          furnaceReports,
        },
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
    const { furnaceCode, pluginId } = e.detail;
    navigateToRecord({ pluginId, furnaceCode, bizDate: this.data.bizDate });
  },

  onQuickFeedAction() {
    const action = this.data.feedAction;
    if (!action) return;
    this.syncOverlayState(this.data.switchVisible, false);
    navigateToRecord({ pluginId: action.pluginId, bizDate: this.data.bizDate });
  },

  syncOverlayState(switchVisible, drawerVisible) {
    const locked = Boolean(switchVisible || drawerVisible);
    this.setData({
      switchVisible,
      drawerVisible,
      pageStyle: locked ? "overflow: hidden;" : "",
    });
  },

  onOpenActivityDrawer() {
    this.syncOverlayState(this.data.switchVisible, true);
  },

  onCloseActivityDrawer() {
    this.syncOverlayState(this.data.switchVisible, false);
  },

  onOpenSwitch(e) {
    this.setData({ switchTarget: e.detail.furnace || {} });
    this.syncOverlayState(true, this.data.drawerVisible);
  },

  onCloseSwitch() {
    this.syncOverlayState(false, this.data.drawerVisible);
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
      this.syncOverlayState(false, this.data.drawerVisible);
      this.loadData();
    } catch (err) {
      ui.toast(err.message || "操作失败");
    }
  },
});
