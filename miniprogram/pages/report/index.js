const dataService = require("../../core/dataService");
const { registry } = require("../../plugins/index");
const { inferBizDateAndShift } = require("../../shared/date");
const { exportAndShareCsv } = require("../../utils/csvExport");
const ui = require("../../utils/ui");

Page({
  data: {
    bizDate: "",
    reportTabs: [],
    activeTab: "daily",
    showEnergy: true,
    report: {
      grandTotalWeightKg: 0,
      grandTotalGasM3: 0,
      shiftSummaries: [],
      furnaceReports: [],
      runSummaries: [],
      temperatures: [],
      events: [],
    },
  },

  onLoad() {
    this.setData({ bizDate: inferBizDateAndShift().bizDate });
  },

  onShow() {
    this.syncReportTabs();
    this.loadReport();
  },

  onPullDownRefresh() {
    this.loadReport().finally(() => wx.stopPullDownRefresh());
  },

  syncReportTabs() {
    const tabs = registry.listReportTabs();
    let activeTab = this.data.activeTab;
    if (!tabs.some((t) => t.id === activeTab)) {
      activeTab = (tabs[0] && tabs[0].id) || "daily";
    }
    this.setData({
      reportTabs: tabs,
      activeTab,
      showEnergy: registry.isEnabled("energy"),
    });
  },

  async loadReport() {
    try {
      const report = await dataService.getDailyReport(this.data.bizDate);
      this.setData({ report });
    } catch (err) {
      ui.toast(err.message || "加载报表失败");
    }
  },

  onDateChange(e) {
    this.setData({ bizDate: e.detail.value }, () => this.loadReport());
  },

  onTabChange(e) {
    this.setData({ activeTab: e.detail.id });
  },

  async onDeleteRecord(e) {
    const { pluginId, id } = e.detail;
    const plugin = registry.get(pluginId);
    if (!plugin || !plugin.collection) return;

    const ok = await ui.confirm("确认删除", "删除后不可恢复，是否继续？");
    if (!ok) return;
    try {
      await dataService.deleteRecord(plugin.collection, id);
      ui.success("已删除");
      this.loadReport();
    } catch (err) {
      ui.toast(err.message || "删除失败");
    }
  },

  async onExportCsv(e) {
    const exportType = (e.detail && e.detail.type) || "daily";
    try {
      await exportAndShareCsv(this.data.bizDate, exportType);
    } catch (err) {
      ui.toast(err.message || "导出失败");
    }
  },
});
