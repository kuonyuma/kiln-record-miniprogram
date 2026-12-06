// AUTO-SYNCED SHARED MODULE — 请仅修改仓库根目录 shared/domainRules.js，并运行 pwsh ./scripts/sync-shared.ps1

const { DELETABLE_COLLECTIONS } = require("./constants");
const { roundNumber } = require("./reportCalc");

function parseOptionalNumber(val, digits = 1) {
  if (val === "" || val === null || val === undefined) return null;
  const num = Number(val);
  return Number.isFinite(num) ? roundNumber(num, digits) : null;
}

/**
 * 构建窑炉状态切换（开炉 / 转料 / 停炉）的统一执行计划
 */
function buildSwitchPlan(furnace, payload = {}, ctx = {}) {
  if (!payload.furnaceCode) throw new Error("缺少窑炉编号");
  if (!furnace) throw new Error("未找到对应窑炉");

  const bizDate = payload.bizDate || ctx.bizDate;
  const shift = payload.shift || ctx.shift || "day";
  const eventTime = payload.eventTime || ctx.nowStr;
  const nowStr = ctx.nowStr || eventTime;
  const nowMs = ctx.nowMs || Date.now();
  const operatorOpenId = ctx.operatorOpenId || "";
  const oldProduct = furnace.currentProduct || "";

  const finishRunPatch = furnace.currentRunId
    ? {
        runId: furnace.currentRunId,
        patch: { status: "finished", endDate: bizDate, endTime: eventTime },
      }
    : null;

  if (payload.actionType === "stop") {
    return {
      mode: "stop",
      finishRunPatch,
      newRunDoc: null,
      buildFurnacePatch: () => ({
        status: "stopped",
        currentProduct: "",
        currentRunId: "",
        updatedAt: eventTime,
      }),
      buildEventDoc: () => ({
        bizDate,
        shift,
        furnaceCode: furnace.code,
        furnaceName: furnace.name,
        runId: "",
        productCode: oldProduct,
        eventType: "停炉",
        eventTime,
        detail: (payload.detail || "").trim() || (oldProduct ? `结束 ${oldProduct} 生产并停炉` : "停炉"),
        operatorOpenId,
        createdAt: nowStr,
        createdAtMs: nowMs,
      }),
      buildResult: () => ({ status: "stopped", runId: "" }),
    };
  }

  const targetProduct = (payload.newProduct || "").trim();
  if (!targetProduct) throw new Error("请填写或选择新产品型号");

  const isSwitch = payload.actionType === "switch" || Boolean(oldProduct && oldProduct !== targetProduct);
  const newRunDoc = {
    furnaceCode: furnace.code,
    productCode: targetProduct,
    startDate: bizDate,
    startTime: eventTime,
    endDate: "",
    endTime: "",
    status: "active",
    initialWeightKg: 0,
    createdAt: eventTime,
  };

  return {
    mode: isSwitch ? "switch" : "start",
    finishRunPatch,
    newRunDoc,
    buildFurnacePatch: (runId) => ({
      status: "running",
      currentProduct: targetProduct,
      currentRunId: runId,
      updatedAt: eventTime,
    }),
    buildEventDoc: (runId) => ({
      bizDate,
      shift,
      furnaceCode: furnace.code,
      furnaceName: furnace.name,
      runId,
      productCode: targetProduct,
      eventType: isSwitch ? "转料" : "开炉",
      eventTime,
      detail:
        (payload.detail || "").trim() ||
        (isSwitch ? `${oldProduct || "空炉"} -> ${targetProduct}` : `开产 ${targetProduct}`),
      operatorOpenId,
      createdAt: nowStr,
      createdAtMs: nowMs,
    }),
    buildResult: (runId) => ({ status: "running", runId, productCode: targetProduct }),
  };
}

/**
 * 校验并构建产量称重记录（含自动开炉/转料判定）
 */
function prepareOutputCreation(furnace, payload = {}, ctx = {}) {
  const weightKg = roundNumber(payload.weightKg);
  if (!payload.furnaceCode || weightKg <= 0) {
    throw new Error("请选择窑炉并填写大于 0 的重量(kg)");
  }
  if (!furnace) throw new Error("未找到对应窑炉");

  const productCode = (payload.productCode || furnace.currentProduct || "").trim();
  if (!productCode) throw new Error("请先指定产品型号");

  const bizDate = payload.bizDate || ctx.bizDate;
  const shift = payload.shift || ctx.shift || "day";
  const recordedAt = payload.recordedAt || ctx.nowStr;
  const initialRunId = payload.runId || furnace.currentRunId || "";
  const needsAutoSwitch =
    !initialRunId || furnace.currentProduct !== productCode || furnace.status !== "running";

  return {
    initialRunId,
    needsAutoSwitch,
    autoSwitchPayload: needsAutoSwitch
      ? {
          furnaceCode: furnace.code,
          actionType: furnace.currentProduct && furnace.currentProduct !== productCode ? "switch" : "start",
          newProduct: productCode,
          bizDate,
          shift,
          eventTime: recordedAt,
          detail: `录入产量自动切换至 ${productCode}`,
        }
      : null,
    buildDoc: (runId) => ({
      bizDate,
      shift,
      leaderName: (payload.leaderName || "").trim(),
      furnaceCode: furnace.code,
      furnaceName: furnace.name,
      runId,
      productCode,
      weightKg,
      note: (payload.note || "").trim(),
      recordedAt,
      operatorOpenId: ctx.operatorOpenId || "",
      createdAt: ctx.nowStr || recordedAt,
      createdAtMs: ctx.nowMs || Date.now(),
    }),
  };
}

/**
 * 校验并构建炉温巡检记录
 */
function prepareTempCreation(furnace, payload = {}, ctx = {}) {
  if (!payload.furnaceCode) throw new Error("请选择窑炉");

  const actualTemp = parseOptionalNumber(payload.actualTemp, 1);
  const furnaceTemp = parseOptionalNumber(payload.furnaceTemp, 1);
  const avgFurnaceTemp = parseOptionalNumber(payload.avgFurnaceTemp, 1);

  if (actualTemp === null && furnaceTemp === null && avgFurnaceTemp === null) {
    throw new Error("请至少填写一项温度数值");
  }

  const measuredAt = payload.measuredAt || ctx.nowStr;
  return {
    bizDate: payload.bizDate || ctx.bizDate,
    furnaceCode: payload.furnaceCode,
    furnaceName: (furnace && furnace.name) || payload.furnaceName || payload.furnaceCode,
    runId: payload.runId || (furnace && furnace.currentRunId) || "",
    productCode: (payload.productCode || (furnace && furnace.currentProduct) || "").trim(),
    measuredAt,
    actualTemp,
    furnaceTemp,
    avgFurnaceTemp,
    extraParam: (payload.extraParam ?? "").toString().trim(),
    statusTag: (payload.statusTag || "正常").trim(),
    note: (payload.note || "").trim(),
    operatorOpenId: ctx.operatorOpenId || "",
    createdAt: ctx.nowStr || measuredAt,
    createdAtMs: ctx.nowMs || Date.now(),
  };
}

/**
 * 校验并构建工艺事件记录
 */
function prepareEventCreation(furnace, payload = {}, ctx = {}) {
  const eventType = (payload.eventType || "").trim();
  if (!payload.furnaceCode || !eventType) {
    throw new Error("请选择窑炉和事件类型");
  }

  const eventTime = payload.eventTime || ctx.nowStr;
  return {
    bizDate: payload.bizDate || ctx.bizDate,
    shift: payload.shift || ctx.shift || "day",
    furnaceCode: payload.furnaceCode,
    furnaceName: (furnace && furnace.name) || payload.furnaceCode,
    runId: payload.runId || (furnace && furnace.currentRunId) || "",
    productCode: (payload.productCode || (furnace && furnace.currentProduct) || "").trim(),
    eventType,
    eventTime,
    detail: (payload.detail || "").trim(),
    operatorOpenId: ctx.operatorOpenId || "",
    createdAt: ctx.nowStr || eventTime,
    createdAtMs: ctx.nowMs || Date.now(),
  };
}

/**
 * 校验并构建班次燃气消耗记录
 */
function prepareEnergyUpsert(payload = {}, ctx = {}) {
  const bizDate = payload.bizDate || ctx.bizDate;
  const shift = payload.shift || ctx.shift || "day";
  const gasM3 = roundNumber(payload.gasM3);
  if (gasM3 < 0) throw new Error("天然气消耗不能为负数");

  return {
    bizDate,
    shift,
    data: {
      bizDate,
      shift,
      leaderName: (payload.leaderName || "").trim(),
      gasM3,
      meterStart: parseOptionalNumber(payload.meterStart, 2),
      meterEnd: parseOptionalNumber(payload.meterEnd, 2),
      note: (payload.note || "").trim(),
      operatorOpenId: ctx.operatorOpenId || "",
      updatedAt: ctx.nowStr || "",
    },
  };
}

/**
 * 校验允许删除的目标集合与主键
 */
function validateDeleteTarget(collection, id) {
  if (!DELETABLE_COLLECTIONS.includes(collection) || !id) {
    throw new Error("无效的删除目标");
  }
}

/**
 * 统一校验并生成基础配置（窑炉 / 产品 / 班组长）变更指令（删除均统一为软删除 active: false）
 */
function prepareMasterMutation(payload = {}, context = {}) {
  const { entity, op, item = {}, id } = payload;
  const nowStr = context.nowStr || "";

  if (entity === "product") {
    if (op === "add") {
      const code = (item.code || "").trim();
      if (!code) throw new Error("产品型号不能为空");
      const existing = (context.existingProducts || []).find((p) => p.code === code);
      if (existing) {
        return {
          kind: "reactivate",
          targetId: existing._id,
          patch: { active: true },
          result: { _id: existing._id, code },
        };
      }
      const nextOrder = (context.productCount || 0) + 1;
      return {
        kind: "insert",
        doc: { code, active: true, sortOrder: nextOrder, createdAt: nowStr },
        buildResult: (_id) => ({ _id, code }),
      };
    }
    if (op === "remove" && id) {
      return {
        kind: "softRemove",
        targetId: id,
        patch: { active: false },
        result: { removed: true, id },
      };
    }
  }

  if (entity === "staff") {
    if (op === "add") {
      const name = (item.name || "").trim();
      if (!name) throw new Error("姓名不能为空");
      return {
        kind: "insert",
        doc: {
          name,
          role: (item.role || "班组长").trim(),
          defaultShift: item.defaultShift || "day",
          active: true,
          createdAt: nowStr,
        },
        buildResult: (_id) => ({ _id, name }),
      };
    }
    if (op === "remove" && id) {
      return {
        kind: "softRemove",
        targetId: id,
        patch: { active: false },
        result: { removed: true, id },
      };
    }
  }

  if (entity === "furnace" && op === "add") {
    const name = (item.name || "").trim();
    if (!name) throw new Error("窑炉名称不能为空");
    const nextIdx = (context.furnaceCount || 0) + 1;
    const code = (item.code || `F${nextIdx}`).trim();
    return {
      kind: "insert",
      doc: {
        code,
        name,
        category: item.category || "production",
        sortOrder: nextIdx,
        status: "stopped",
        currentProduct: "",
        currentRunId: "",
        updatedAt: nowStr,
      },
      buildResult: (_id) => ({ _id, code, name }),
    };
  }

  throw new Error("不支持的配置操作");
}

module.exports = {
  parseOptionalNumber,
  buildSwitchPlan,
  prepareOutputCreation,
  prepareTempCreation,
  prepareEventCreation,
  prepareEnergyUpsert,
  validateDeleteTarget,
  prepareMasterMutation,
};
