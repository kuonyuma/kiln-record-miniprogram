# 窑炉生产记录小程序（微信云开发 · 模块化 / 组件化 / 插件化）

面向窑炉产线场景的极简生产记录小程序，覆盖**产量称重（支持班中转料与跨天批次自动汇总）**、**炉温巡检（含异常温度防呆）**、**工艺事件流**、**班次天然气消耗**与 **CSV 报表导出**。

## 架构设计

```text
shared/                          # 单一真相源（前后端共享纯函数与领域规则）
├── constants.js                 # 集合名、班次、默认字典、防呆阈值
├── date.js                      # 生产日推算（含东八区无状态推算）与时间组装
├── domainRules.js               # 统一校验、自动开炉/转料状态机、软删除与文档构建
├── recordData.js                # 历史批次匹配、燃气版本与旧数据去重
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

# 校验共享模块、依赖边界、组件绑定、云函数事务与页面回归
node ./scripts/verify.js
```

## 如何扩展一个新记录插件

1. 在 `miniprogram/plugins/` 新增 `xxx.plugin.js`，声明元数据与钩子（`id / title / collection / needsFurnace / productRequired / quickAction / activityCategory / reportTabs / buildActivities / submit`）；
2. 在 `miniprogram/components/` 新增对应表单（接入统一 `reset-token` 协议）与报表视图组件，并在 `pages/record` / `pages/report` 挂载；
3. 在 `miniprogram/plugins/index.js` 注册 `registry.register(xxxPlugin)`，配置页开关、看板快捷按钮、动态流筛选、录入页 Tab 与报表视图自动联动。

## 快速运行

- **本地演示**用微信开发者工具运行开发版，保留 `miniprogram/app.js` 中的空 `env`。示例数据保存在各设备。体验版和正式版需要有效的云环境。
- **云端运行**在 `miniprogram/app.js` 中填入云环境 ID，再上传并部署 `cloudfunctions/productionService`，选择云端安装依赖。

## 云端权限与首次初始化

1. 在数据库中为应用集合设置「仅管理端可读写」。新增集合为 `users`、`service_settings` 和 `mutation_requests`。可先在控制台创建并锁定集合，再进行首次初始化。检查旧版 `exports/` 云存储对象的访问规则。新版 CSV 由报表页在本机生成。
2. 员工从「配置」页取得自己的 OpenID，由管理员在 `users` 写入授权。示例为 `{ "_id": "员工的 OpenID", "role": "operator", "active": true }`。首位管理员可直接写入 `role: "admin"`，也可把已知 OpenID 写入云函数环境变量 `KILN_ADMIN_OPENIDS`，多个值用逗号分隔。
3. 用管理员账号进入「配置」，点击「初始化云端集合」。空字典会写入默认配置，已有字典保留。随后在函数控制台将 `productionService` 的超时设为 20 秒，并在微信公众平台核对剪贴板相关隐私声明。云函数依赖固定为包含 `throwOnNotFound` 修复的 `wx-server-sdk 3.0.4`。 [函数超时配置](https://docs.cloudbase.net/en/cloud-function/function-configuration/config) · [SDK 更新日志](https://github.com/wechat-miniprogram/wx-server-sdk/blob/master/CHANGELOG.md)

| 角色 | 权限 |
| --- | --- |
| `viewer` | 查看和导出 |
| `operator`、`leader` | 查看、导出、录入、调整炉况、撤销本人记录 |
| `admin` | 初始化和管理配置、维护全厂模块开关、撤销任意业务记录 |

## 索引和旧数据

在云控制台按实际查询建立下列索引。括号内字段按给出的顺序设置，查询分页统一按 `_id` 升序。[CloudBase 索引管理](https://docs.cloudbase.net/database/data-index)

| 集合 | 索引字段 |
| --- | --- |
| `output_records` | `(bizDate, _id)`、`(runId, bizDate)` |
| `temperature_records` | `(bizDate, _id)`、`(furnaceCode, bizDate, _id)` |
| `process_events` | `(bizDate, _id)` |
| `energy_records` | `(bizDate, _id)`、`(bizDate, shift)` 唯一 |
| `production_runs` | `(status, startDate)`、`(endDate, startDate)`、`(furnaceCode, status, startDate)`、`(furnaceCode, endDate, startDate)` |
| `furnaces`、`products`、`staff` | 分别设置 `code`、`code`、`name` 唯一索引 |

升级存量环境时，备份后核对重复窑炉、产品、班组长、班次燃气，以及没有被窑炉引用的旧在产批次。先确定应保留的配置和批次，再归档重复项并建立唯一索引。旧版燃气随机主键可以继续使用。已知旧夜班时间错误会在读取时校正。没有匹配批次的历史补录计入日报，批次归属留空供人工核对。

## 真机验证

先在测试环境确认未授权账号只能取得自己的 OpenID，操作员只能撤销本人记录，管理员可以初始化和修改配置。再用同一台停炉窑炉做并发首笔录入，核对 10 笔产量归到同一在产批次。按实际云环境套餐和班次数据量验证交接班高峰的延迟和限流，并在真机试一次夜班跨日、CSV 转发及剪贴板授权。
