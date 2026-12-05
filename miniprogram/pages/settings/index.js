const dataService = require("../../core/dataService");
const { registry } = require("../../plugins/index");
const ui = require("../../utils/ui");

Page({
  data: {
    modeInfo: { mode: "local", env: "", label: "" },
    plugins: [],
    furnaces: [],
    products: [],
    staff: [],
    newFurnaceName: "",
    newProductCode: "",
    newStaffName: "",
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
      wx.showModal({
        title: "初始化完成",
        content: `已确认 ${(res.collections || []).length} 个云数据库集合并写入默认配置。`,
        showCancel: false,
      });
      this.loadData();
    } catch (err) {
      wx.showModal({
        title: "提示",
        content: err.message || "请先填写 env 并部署 productionService 云函数。",
        showCancel: false,
      });
    }
  },

  async onResetDemo() {
    const ok = await ui.confirm("重置演示数据", "将恢复初始 11.28 产量与 5 号炉温度示例数据？");
    if (!ok) return;
    dataService.resetLocalDemoData();
    ui.success("已重置");
    this.loadData();
  },

  onInput(e) {
    this.setData({ [e.currentTarget.dataset.field]: e.detail.value });
  },

  async onAddFurnace() {
    const name = this.data.newFurnaceName.trim();
    if (!name) return ui.toast("请输入窑炉名称");
    try {
      await dataService.manageMasterData({
        entity: "furnace",
        op: "add",
        item: { name, category: "production" },
      });
      this.setData({ newFurnaceName: "" });
      ui.success("已添加");
      this.loadData();
    } catch (err) {
      ui.toast(err.message || "添加失败");
    }
  },

  async onAddProduct() {
    const code = this.data.newProductCode.trim();
    if (!code) return ui.toast("请输入产品型号");
    try {
      await dataService.manageMasterData({ entity: "product", op: "add", item: { code } });
      this.setData({ newProductCode: "" });
      ui.success("已添加");
      this.loadData();
    } catch (err) {
      ui.toast(err.message || "添加失败");
    }
  },

  async onAddStaff() {
    const name = this.data.newStaffName.trim();
    if (!name) return ui.toast("请输入班组长姓名");
    try {
      await dataService.manageMasterData({ entity: "staff", op: "add", item: { name, role: "班组长" } });
      this.setData({ newStaffName: "" });
      ui.success("已添加");
      this.loadData();
    } catch (err) {
      ui.toast(err.message || "添加失败");
    }
  },

  async onRemoveItem(e) {
    const { id, label, entity } = e.currentTarget.dataset;
    const ok = await ui.confirm("确认移除", `确定移除「${label}」吗？（不影响历史统计）`);
    if (!ok) return;
    await dataService.manageMasterData({ entity, op: "remove", id });
    this.loadData();
  },
});
