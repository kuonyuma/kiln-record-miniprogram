# 窑炉生产记录小程序（微信云开发 · 模块化 / 组件化 / 插件化）

面向窑炉产线场景的极简生产记录小程序，覆盖**产量称重（支持班中转料与跨天批次自动汇总）**、**炉温巡检（含异常温度防呆）**、**工艺事件流**、**班次天然气消耗**与 **CSV 报表导出**。

## 架构设计

```text
cloudfunctions/productionService/
├── index.js                 # Action 路由注册中心
├── lib/                     # 数据库分页工具、常量、报表聚合纯函数
└── handlers/                # 按业务域拆分的独立处理器（master / furnace / records / report）

miniprogram/
├── core/
│   ├── pluginRegistry.js    # 插件注册中心（动态启停 + 持久化）
│   ├── dataService.js       # 统一数据门面
│   └── storage/             # 可插拔存储驱动（cloudAdapter / localAdapter / seedData）
├── plugins/                 # 4 个独立记录插件（output / temp / event / energy）
├── components/              # 9 个高复用极简 UI 与表单组件
├── utils/                   # 日期推算、常量、报表计算、统一 UI 提示
└── pages/                   # 4 个极薄页面编排层（dashboard / record / report / settings）
```

## 如何扩展一个新记录插件（3 步）

1. 在 `miniprogram/plugins/` 新增 `xxx.plugin.js`，声明 `id / title / order / needsFurnace / reportTabs / submit`；
2. 在 `miniprogram/components/` 新增对应表单组件并在 `pages/record/index` 挂载；
3. 在 `miniprogram/plugins/index.js` 注册一行 `registry.register(xxxPlugin)`，配置页的开关、录入页 Tab 和报表页视图自动联动。

## 快速运行

- **零配置本地演示**：用微信开发者工具打开本项目即可直接运行，内置基于《产量统计表 11.28》与《5号炉温度表》的示例数据。
- **切入微信云开发**：在 `miniprogram/app.js` 填入 `env` → 部署 `cloudfunctions/productionService` → 在「配置」页点 **初始化云端集合**。
