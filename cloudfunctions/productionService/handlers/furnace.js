const { COLLECTIONS } = require("../lib/constants");
const { db, findOne, nowLocalStr, todayBizDate } = require("../lib/db");

async function writeSwitchEvent(payload, openid) {
  await db.collection(COLLECTIONS.EVENTS).add({
    data: {
      bizDate: payload.bizDate,
      shift: payload.shift || "day",
      furnaceCode: payload.furnaceCode,
      furnaceName: payload.furnaceName,
      runId: payload.runId || "",
      productCode: payload.productCode || "",
      eventType: payload.eventType,
      eventTime: payload.eventTime,
      detail: payload.detail || "",
      operatorOpenId: openid || "",
      createdAt: nowLocalStr(),
      createdAtMs: Date.now(),
    },
  });
}

async function switchFurnaceState(payload, openid) {
  const { furnaceCode, actionType, newProduct } = payload;
  if (!furnaceCode) throw new Error("缺少窑炉编号");

  const furnace = await findOne(COLLECTIONS.FURNACES, { code: furnaceCode });
  if (!furnace) throw new Error("窑炉不存在");

  const bizDate = payload.bizDate || todayBizDate();
  const eventTime = payload.eventTime || nowLocalStr();
  const oldProduct = furnace.currentProduct || "";

  if (furnace.currentRunId) {
    try {
      await db.collection(COLLECTIONS.RUNS).doc(furnace.currentRunId).update({
        data: { status: "finished", endDate: bizDate, endTime: eventTime },
      });
    } catch (_) {
      // 旧批次不存在时忽略
    }
  }

  if (actionType === "stop") {
    await db.collection(COLLECTIONS.FURNACES).doc(furnace._id).update({
      data: { status: "stopped", currentProduct: "", currentRunId: "", updatedAt: eventTime },
    });
    await writeSwitchEvent(
      {
        bizDate,
        shift: payload.shift,
        furnaceCode,
        furnaceName: furnace.name,
        productCode: oldProduct,
        eventType: "停炉",
        eventTime,
        detail: payload.detail || (oldProduct ? `结束 ${oldProduct} 生产并停炉` : "停炉"),
      },
      openid
    );
    return { status: "stopped", runId: "" };
  }

  const targetProduct = (newProduct || "").trim();
  if (!targetProduct) throw new Error("请填写或选择新产品型号");

  const runRes = await db.collection(COLLECTIONS.RUNS).add({
    data: {
      furnaceCode,
      productCode: targetProduct,
      startDate: bizDate,
      startTime: eventTime,
      endDate: "",
      endTime: "",
      status: "active",
      initialWeightKg: 0,
      createdAt: eventTime,
    },
  });

  await db.collection(COLLECTIONS.FURNACES).doc(furnace._id).update({
    data: { status: "running", currentProduct: targetProduct, currentRunId: runRes._id, updatedAt: eventTime },
  });

  const isSwitch = actionType === "switch" || (oldProduct && oldProduct !== targetProduct);
  await writeSwitchEvent(
    {
      bizDate,
      shift: payload.shift,
      furnaceCode,
      furnaceName: furnace.name,
      runId: runRes._id,
      productCode: targetProduct,
      eventType: isSwitch ? "转料" : "开炉",
      eventTime,
      detail: payload.detail || (isSwitch ? `${oldProduct || "空炉"} -> ${targetProduct}` : `开产 ${targetProduct}`),
    },
    openid
  );

  return { status: "running", runId: runRes._id, productCode: targetProduct };
}

module.exports = {
  switchFurnaceState,
};
