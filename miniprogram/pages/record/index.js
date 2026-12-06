const dataService = require("../../core/dataService");
const { consumeRecordIntent } = require("../../core/navigationIntent");
const { registry } = require("../../plugins/index");
const { SHIFTS } = require("../../shared/constants");
const { inferBizDateAndShift } = require("../../shared/date");
const ui = require("../../utils/ui");

Page({
  data: {
    pluginTabs: [],
    activePluginId: "output",
    activePlugin: {},
    formResetToken: 0,

    bizDate: "",
    shift: "day",
    leaderName: SHIFTS[0].defaultLeader,
    shifts: SHIFTS,

    furnaces: [],
    products: [],
    staff: [],

    furnaceCode: "",
    selectedFurnaceName: "",
    currentFurnaceProduct: "",
    productCode: "",

    recentOutputs: [],
    recentOutputSum: 0,
    currentShiftGas: "",
  },

  onLoad() {
    const { bizDate, shift } = inferBizDateAndShift();
    const meta = SHIFTS.find((s) => s.code === shift) || SHIFTS[0];
    this.setData({ bizDate, shift, leaderName: meta.defaultLeader });
  },

  async onShow() {
    this.syncPlugins();
    const intent = consumeRecordIntent();
    if (intent) {
      const patch = {};
      if (intent.bizDate) patch.bizDate = intent.bizDate;
      if (intent.furnaceCode) patch.furnaceCode = intent.furnaceCode;
      const targetPluginId = intent.pluginId || intent.tab;
      if (targetPluginId && registry.isEnabled(targetPluginId)) {
        patch.activePluginId = targetPluginId;
        patch.activePlugin = registry.get(targetPluginId);
      }
      this.setData(patch);
    }
    await this.loadContext();
  },

  syncPlugins() {
    const enabled = registry.listEnabled();
    const tabs = enabled.map((p) => ({ id: p.id, title: p.shortTitle || p.title }));
    let activeId = this.data.activePluginId;
    if (!enabled.some((p) => p.id === activeId)) {
      activeId = (enabled[0] && enabled[0].id) || "output";
    }
    this.setData({
      pluginTabs: tabs,
      activePluginId: activeId,
      activePlugin: registry.get(activeId) || {},
    });
  },

  async loadContext() {
    try {
      const master = await dataService.getMasterData();
      const furnaces = master.furnaces || [];
      let code = this.data.furnaceCode;
      if (!code || !furnaces.some((f) => f.code === code)) {
        code = ((furnaces.find((f) => f.status === "running") || furnaces[0]) || {}).code || "";
      }
      const furnace = furnaces.find((f) => f.code === code);
      const currentProduct = (furnace && furnace.currentProduct) || "";

      this.setData({
        furnaces,
        products: master.products || [],
        staff: master.staff || [],
        furnaceCode: code,
        selectedFurnaceName: (furnace && furnace.name) || "",
        currentFurnaceProduct: currentProduct,
        productCode: currentProduct || this.data.productCode,
      });
      await this.loadDailyHints();
    } catch (err) {
      ui.toast(err.message || "加载基础配置失败");
    }
  },

  async loadDailyHints() {
    const hintPlugins = registry
      .listEnabled()
      .filter((p) => typeof p.extractRecordHints === "function");
    if (hintPlugins.length === 0) return;

    try {
      const report = await dataService.getDailyReport(this.data.bizDate);
      const ctx = { furnaceCode: this.data.furnaceCode, shift: this.data.shift };
      const patch = {};
      hintPlugins.forEach((p) => {
        Object.assign(patch, p.extractRecordHints(report, ctx) || {});
      });
      this.setData(patch);
    } catch (_) {
      // 忽略辅助回显错误
    }
  },

  onPluginTabChange(e) {
    const id = e.detail.id;
    this.setData({ activePluginId: id, activePlugin: registry.get(id) || {} });
  },

  onBizDateChange(e) {
    this.setData({ bizDate: e.detail.value }, () => this.loadDailyHints());
  },

  onShiftChange(e) {
    const code = e.currentTarget.dataset.code;
    const staffMatch = this.data.staff.find((s) => s.defaultShift === code);
    const shiftMeta = SHIFTS.find((s) => s.code === code);
    this.setData(
      {
        shift: code,
        leaderName: (staffMatch && staffMatch.name) || (shiftMeta && shiftMeta.defaultLeader) || this.data.leaderName,
      },
      () => this.loadDailyHints()
    );
  },

  onLeaderChange(e) {
    this.setData({ leaderName: e.detail.value });
  },

  onFurnaceChange(e) {
    const code = e.detail.value;
    const furnace = this.data.furnaces.find((f) => f.code === code);
    const currentProduct = (furnace && furnace.currentProduct) || "";
    this.setData(
      {
        furnaceCode: code,
        selectedFurnaceName: (furnace && furnace.name) || "",
        currentFurnaceProduct: currentProduct,
        productCode: currentProduct,
      },
      () => this.loadDailyHints()
    );
  },

  onProductChange(e) {
    this.setData({ productCode: e.detail.value });
  },

  onProductInput(e) {
    this.setData({ productCode: e.detail.value });
  },

  async onPluginSubmit(e) {
    const { pluginId, payload } = e.detail;
    const plugin = registry.get(pluginId);
    if (!plugin || typeof plugin.submit !== "function") return;

    if (plugin.needsFurnace && !this.data.furnaceCode) {
      ui.toast("请选择窑炉");
      return;
    }
    if (plugin.needsProduct && plugin.productRequired && !this.data.productCode.trim()) {
      ui.toast("请选择或输入产品型号");
      return;
    }

    const fullPayload = {
      ...payload,
      bizDate: this.data.bizDate,
      shift: this.data.shift,
      leaderName: this.data.leaderName,
      furnaceCode: this.data.furnaceCode,
      productCode: this.data.productCode.trim(),
    };

    try {
      await ui.withLoading("正在保存...", () => plugin.submit(fullPayload));
      ui.success("已保存");
      this.setData({ formResetToken: this.data.formResetToken + 1 });
      await this.loadContext();
    } catch (err) {
      ui.toast(err.message || "保存失败");
    }
  },

  async onDeleteRecord(e) {
    const { pluginId, id } = e.detail;
    const plugin = registry.get(pluginId);
    if (!plugin || !plugin.collection) return;

    const ok = await ui.confirm("撤销记录", "确定删除这条记录？");
    if (!ok) return;
    try {
      await dataService.deleteRecord(plugin.collection, id);
      ui.success("已删除");
      await this.loadDailyHints();
    } catch (err) {
      ui.toast(err.message || "删除失败");
    }
  },
});
