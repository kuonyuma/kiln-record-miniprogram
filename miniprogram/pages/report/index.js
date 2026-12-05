const dataService = require("../../core/dataService");
const { registry } = require("../../plugins/index");
const { inferBizDateAndShift } = require("../../utils/date");
const { getStatusBadge, resolveFurnaceVisual } = require("../../utils/statusTheme");
const ui = require("../../utils/ui");

Page({
  data: {
    bizDate: "",
    reportTabs: [],
    activeTab: "daily",
    showEnergy: true,
    tempFilter: "ALL",
    furnaceFilters: [],
    filteredTemps: [],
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
      const raw = await dataService.getDailyReport(this.data.bizDate);
      const furnaceReports = (raw.furnaceReports || []).map((fr) => ({
        ...fr,
        badges: resolveFurnaceVisual(fr).badges,
        productsText: (fr.productsToday || []).join(" / "),
        events: (fr.events || []).map((e) => ({ ...e, timeShort: (e.eventTime || "").slice(11, 16) || "--:--" })),
      }));
      const temperatures = (raw.temperatures || []).map((t) => ({
        ...t,
        statusBadge: getStatusBadge(t.statusTag),
        timeShort: (t.measuredAt || "").slice(5, 16),
      }));
      const events = (raw.events || []).map((e) => ({
        ...e,
        timeShort: (e.eventTime || "").slice(11, 16) || "--:--",
      }));
      const furnaceFilters = [
        { label: "全部", value: "ALL" },
        ...furnaceReports.map((f) => ({ label: f.furnaceName, value: f.furnaceCode })),
      ];

      this.setData(
        {
          furnaceFilters,
          report: { ...raw, furnaceReports, temperatures, events },
        },
        () => this.applyTempFilter()
      );
    } catch (err) {
      ui.toast(err.message || "加载报表失败");
    }
  },

  applyTempFilter() {
    const code = this.data.tempFilter;
    const all = this.data.report.temperatures || [];
    this.setData({
      filteredTemps: code === "ALL" ? all : all.filter((t) => t.furnaceCode === code),
    });
  },

  onDateChange(e) {
    this.setData({ bizDate: e.detail.value }, () => this.loadReport());
  },

  onTabChange(e) {
    this.setData({ activeTab: e.detail.id });
  },

  onFilterChange(e) {
    this.setData({ tempFilter: e.detail.value }, () => this.applyTempFilter());
  },

  async onDeleteItem(e) {
    const { id, col } = e.currentTarget.dataset;
    const ok = await ui.confirm("确认删除", "删除后不可恢复，是否继续？");
    if (!ok) return;
    try {
      await dataService.deleteRecord(col, id);
      ui.success("已删除");
      this.loadReport();
    } catch (err) {
      ui.toast(err.message || "删除失败");
    }
  },

  async onExportCsv(e) {
    const exportType = e.currentTarget.dataset.type || "daily";
    try {
      const { fileName, csvContent } = await ui.withLoading("正在生成...", () =>
        dataService.exportDailyCsv(this.data.bizDate, exportType)
      );

      const filePath = `${wx.env.USER_DATA_PATH}/${fileName}`;
      wx.getFileSystemManager().writeFileSync(filePath, csvContent, "utf8");

      wx.showActionSheet({
        itemList: ["转发 CSV 文件（Excel 直接打开）", "复制 CSV 文本"],
        success: (act) => {
          if (act.tapIndex === 0 && typeof wx.shareFileMessage === "function") {
            wx.shareFileMessage({
              filePath,
              fileName,
              fail: () => this.copyCsvFallback(csvContent),
            });
          } else {
            this.copyCsvFallback(csvContent);
          }
        },
      });
    } catch (err) {
      ui.toast(err.message || "导出失败");
    }
  },

  copyCsvFallback(csvContent) {
    wx.setClipboardData({
      data: csvContent,
      success: () => ui.success("已复制 CSV"),
    });
  },
});
