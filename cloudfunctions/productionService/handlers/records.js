const { COLLECTIONS } = require("../lib/constants");
const { db, findOne, nowLocalStr, todayBizDate } = require("../lib/db");
const { roundNumber } = require("../lib/reportCalc");
const { switchFurnaceState } = require("./furnace");

function parseOptionalNumber(val, digits = 1) {
  if (val === "" || val === null || val === undefined) return null;
  const num = Number(val);
  return Number.isFinite(num) ? roundNumber(num, digits) : null;
}

async function addOutputRecord(payload, openid) {
  const weightKg = roundNumber(payload.weightKg);
  if (!payload.furnaceCode || weightKg <= 0) {
    throw new Error("请选择窑炉并填写大于 0 的重量(kg)");
  }

  const furnace = await findOne(COLLECTIONS.FURNACES, { code: payload.furnaceCode });
  if (!furnace) throw new Error("未找到对应窑炉");

  const productCode = (payload.productCode || furnace.currentProduct || "").trim();
  if (!productCode) throw new Error("请先指定产品型号");

  const bizDate = payload.bizDate || todayBizDate();
  const recordedAt = payload.recordedAt || nowLocalStr();
  let runId = payload.runId || furnace.currentRunId || "";

  if (!runId || furnace.currentProduct !== productCode || furnace.status !== "running") {
    const sw = await switchFurnaceState(
      {
        furnaceCode: furnace.code,
        actionType: furnace.currentProduct && furnace.currentProduct !== productCode ? "switch" : "start",
        newProduct: productCode,
        bizDate,
        shift: payload.shift || "day",
        eventTime: recordedAt,
        detail: `录入产量自动切换至 ${productCode}`,
      },
      openid
    );
    runId = sw.runId;
  }

  const doc = {
    bizDate,
    shift: payload.shift || "day",
    leaderName: (payload.leaderName || "").trim(),
    furnaceCode: furnace.code,
    furnaceName: furnace.name,
    runId,
    productCode,
    weightKg,
    note: (payload.note || "").trim(),
    recordedAt,
    operatorOpenId: openid || "",
    createdAt: nowLocalStr(),
    createdAtMs: Date.now(),
  };

  const res = await db.collection(COLLECTIONS.OUTPUTS).add({ data: doc });
  return { _id: res._id, ...doc };
}

async function addTempRecord(payload, openid) {
  if (!payload.furnaceCode) throw new Error("请选择窑炉");

  const actualTemp = parseOptionalNumber(payload.actualTemp, 1);
  const furnaceTemp = parseOptionalNumber(payload.furnaceTemp, 1);
  const avgFurnaceTemp = parseOptionalNumber(payload.avgFurnaceTemp, 1);

  if (actualTemp === null && furnaceTemp === null && avgFurnaceTemp === null) {
    throw new Error("请至少填写一项温度数值");
  }

  const furnace = await findOne(COLLECTIONS.FURNACES, { code: payload.furnaceCode });
  const doc = {
    bizDate: payload.bizDate || todayBizDate(),
    furnaceCode: payload.furnaceCode,
    furnaceName: (furnace && furnace.name) || payload.furnaceName || payload.furnaceCode,
    runId: payload.runId || (furnace && furnace.currentRunId) || "",
    productCode: (payload.productCode || (furnace && furnace.currentProduct) || "").trim(),
    measuredAt: payload.measuredAt || nowLocalStr(),
    actualTemp,
    furnaceTemp,
    avgFurnaceTemp,
    extraParam: (payload.extraParam || "").toString().trim(),
    statusTag: (payload.statusTag || "正常").trim(),
    note: (payload.note || "").trim(),
    operatorOpenId: openid || "",
    createdAt: nowLocalStr(),
    createdAtMs: Date.now(),
  };

  const res = await db.collection(COLLECTIONS.TEMPERATURES).add({ data: doc });
  return { _id: res._id, ...doc };
}

async function addProcessEvent(payload, openid) {
  if (!payload.furnaceCode || !payload.eventType) {
    throw new Error("请选择窑炉和事件类型");
  }

  const furnace = await findOne(COLLECTIONS.FURNACES, { code: payload.furnaceCode });
  const doc = {
    bizDate: payload.bizDate || todayBizDate(),
    shift: payload.shift || "day",
    furnaceCode: payload.furnaceCode,
    furnaceName: (furnace && furnace.name) || payload.furnaceCode,
    runId: payload.runId || (furnace && furnace.currentRunId) || "",
    productCode: (payload.productCode || (furnace && furnace.currentProduct) || "").trim(),
    eventType: payload.eventType.trim(),
    eventTime: payload.eventTime || nowLocalStr(),
    detail: (payload.detail || "").trim(),
    operatorOpenId: openid || "",
    createdAt: nowLocalStr(),
    createdAtMs: Date.now(),
  };

  const res = await db.collection(COLLECTIONS.EVENTS).add({ data: doc });
  return { _id: res._id, ...doc };
}

async function saveEnergyRecord(payload, openid) {
  const bizDate = payload.bizDate || todayBizDate();
  const shift = payload.shift || "day";
  const gasM3 = roundNumber(payload.gasM3);
  if (gasM3 < 0) throw new Error("天然气消耗不能为负数");

  const existing = await findOne(COLLECTIONS.ENERGIES, { bizDate, shift });
  const data = {
    bizDate,
    shift,
    leaderName: (payload.leaderName || "").trim(),
    gasM3,
    meterStart: parseOptionalNumber(payload.meterStart, 2),
    meterEnd: parseOptionalNumber(payload.meterEnd, 2),
    note: (payload.note || "").trim(),
    operatorOpenId: openid || "",
    updatedAt: nowLocalStr(),
  };

  if (existing) {
    await db.collection(COLLECTIONS.ENERGIES).doc(existing._id).update({ data });
    return { _id: existing._id, ...data };
  }

  const res = await db.collection(COLLECTIONS.ENERGIES).add({
    data: { ...data, createdAt: nowLocalStr() },
  });
  return { _id: res._id, ...data };
}

async function deleteRecord(payload) {
  const allowed = [
    COLLECTIONS.OUTPUTS,
    COLLECTIONS.TEMPERATURES,
    COLLECTIONS.EVENTS,
    COLLECTIONS.ENERGIES,
  ];
  if (!allowed.includes(payload.collection) || !payload.id) {
    throw new Error("无效的删除目标");
  }
  await db.collection(payload.collection).doc(payload.id).remove();
  return { deleted: true, id: payload.id };
}

module.exports = {
  addOutputRecord,
  addTempRecord,
  addProcessEvent,
  saveEnergyRecord,
  deleteRecord,
};
