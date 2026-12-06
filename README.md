# 窑炉生产记录小程序（微信云开发 · 模块化 / 组件化 / 插件化）

面向窑炉产线场景的极简生产记录小程序，覆盖**产量称重（支持班中转料与跨天批次自动汇总）**、**炉温巡检（含异常温度防呆）**、**工艺事件流**、**班次天然气消耗**与 **CSV 报表导出**。

## 架构设计

```text
shared/                          # 单一真相源（前后端共享纯函数与领域规则）
├── constants.js                 # 集合名、班次、默认字典、防呆阈值
├── date.js                      # 生产日推算（含东八区无状态推算）与时间组装
├── domainRules.js               # 统一校验、自动开炉/转料状态机、软删除与文档构建
└── reportCalc.js                # 班次时间轴、跨天批次聚合与 CSV 生成

cloudfunctions/productionService/
├── index.js                     # Action 路由注册中心
├── shared/                      # 由 scripts/sync-shared.ps1 自动同步的共享副本
├── lib/db.js                    # 云数据库分页拉取与上下文封装
└── handlers/                    # 按业务域拆分的薄处理器（master / furnace / records / report）

miniprogram/
├── shared/                      # 由 scripts/sync-shared.ps1 自动同步的共享副本
├── core/
│   ├── pluginRegistry.js        # 插件注册中心（动态启停、报表 Tab、快捷入口、动态分类）
│   ├── navigationIntent.js      # 跨 Tab 页快捷录入意图管理
│   ├── dataService.js           # 统一数据门面
│   └── storage/                 # 可插拔存储驱动（cloudAdapter / localAdapter / seedData）
├── plugins/                     # 4 个高内聚业务插件（output / temp / event / energy）
├── components/                  # 16 个职责单一的基础 UI、动态抽屉、表单与报表视图组件
├── utils/                       # 动态流聚合、状态色板、CSV 导出与统一 UI 反馈
└── pages/                       # 4 个极薄页面编排层（dashboard / record / report / settings）
```

## 常用维护命令（PowerShell 7）

```powershell
# 修改根目录 shared/*.js 后，一键同步至小程序端与云函数端
pwsh -NoProfile -File ./scripts/sync-shared.ps1

# 运行全链路架构校验（共享模块一致性、依赖边界、WXML/JSON 组件绑定、领域与插件单测）
node ./scripts/verify.js
```

## 如何扩展一个新记录插件

1. 在 `miniprogram/plugins/` 新增 `xxx.plugin.js`，声明元数据与钩子（`id / title / collection / needsFurnace / productRequired / quickAction / activityCategory / reportTabs / buildActivities / submit`）；
2. 在 `miniprogram/components/` 新增对应表单（接入统一 `reset-token` 协议）与报表视图组件，并在 `pages/record` / `pages/report` 挂载；
3. 在 `miniprogram/plugins/index.js` 注册 `registry.register(xxxPlugin)`，配置页开关、看板快捷按钮、动态流筛选、录入页 Tab 与报表视图自动联动。

## 快速运行

- **零配置本地演示**：用微信开发者工具打开本项目即可直接运行，内置基于《产量统计表 11.28》与《5号炉温度表》的示例数据。
- **切入微信云开发**：在 `miniprogram/app.js` 填入 `env` → 部署 `cloudfunctions/productionService` → 在「配置」页点 **初始化云端集合**。
