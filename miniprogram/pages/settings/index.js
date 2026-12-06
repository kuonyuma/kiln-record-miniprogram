const dataService = require("../../core/dataService");
const { registry } = require("../../plugins/index");
const ui = require("../../utils/ui");

const MASTER_ITEM_BUILDERS = {
  furnace: (value) => ({ name: value, category: "production" }),
  product: (value) => ({ code: value }),
  staff: (value) => ({ name: value, role: "班组长" }),
};

Page({
  data: {
    modeInfo: { mode: "local", env: "", label: "" },
    plugins: [],
    furnaces: [],
    products: [],
    staff: [],
    resetTokens: {
      furnace: 0,
      product: 0,
      staff: 0,
    },
  },

  onShow() {
    this.loadData();
  },

  async loadData() {
    this.setData({
      modeInfo: dataService.getModeInfo(),
      plugins: registry.listAll(),
    });
    try {
      const master = await dataService.getMasterData();
      this.setData({
        furnaces: master.furnaces || [],
        products: master.products || [],
        staff: master.staff || [],
      });
    } catch (err) {
      ui.toast(err.message || "加载配置失败");
    }
  },

  onTogglePlugin(e) {
    const id = e.currentTarget.dataset.id;
    const enabled = Boolean(e.detail.value);
    registry.setEnabled(id, enabled);
    this.setData({ plugins: registry.listAll() });
    ui.toast(enabled ? "已启用模块" : "已关闭模块");
  },

  async onInitCloud() {
    try {
      const res = await ui.withLoading("正在初始化...", () => dataService.initCloudCollections());
      await ui.alert(
        "初始化完成",
        `已确认 ${(res.collections || []).length} 个云数据库集合并写入默认配置。`
      );
      this.loadData();
    } catch (err) {
      await ui.alert(
        "提示",
        err.message || "请先填写 env 并部署 productionService 云函数。"
      );
    }
  },

  async onResetDemo() {
    const ok = await ui.confirm("重置演示数据", "将恢复初始 11.28 产量与 5 号炉温度示例数据？");
    if (!ok) return;
    dataService.resetLocalDemoData();
    ui.success("已重置");
    this.loadData();
  },

  async onAddMasterItem(e) {
    const { entity, value } = e.detail;
    const buildItem = MASTER_ITEM_BUILDERS[entity];
    if (!buildItem) return;

    try {
      await dataService.manageMasterData({
        entity,
        op: "add",
        item: buildItem(value),
      });
      this.setData({
        [`resetTokens.${entity}`]: (this.data.resetTokens[entity] || 0) + 1,
      });
      ui.success("已添加");
      this.loadData();
    } catch (err) {
      ui.toast(err.message || "添加失败");
    }
  },

  async onRemoveMasterItem(e) {
    const { entity, id, label } = e.detail;
    const ok = await ui.confirm("确认移除", `确定移除「${label}」吗？（不影响历史统计）`);
    if (!ok) return;

    try {
      await dataService.manageMasterData({ entity, op: "remove", id });
      ui.success("已移除");
      this.loadData();
    } catch (err) {
      ui.toast(err.message || "移除失败");
    }
  },
});
