const { COLLECTIONS, DEFAULT_FURNACES, DEFAULT_PRODUCTS, DEFAULT_STAFF } = require("../shared/constants");
const { prepareMasterMutation } = require("../shared/domainRules");
const { db, _, fetchAll, nowLocalStr, todayBizDate } = require("../lib/db");

async function initCollections() {
  const created = [];
  for (const name of Object.values(COLLECTIONS)) {
    try {
      await db.createCollection(name);
      created.push(name);
    } catch (_) {
      // 集合已存在时跳过
    }
  }

  const today = todayBizDate();
  const nowStr = nowLocalStr();

  if ((await fetchAll(COLLECTIONS.FURNACES)).length === 0) {
    for (const furnace of DEFAULT_FURNACES) {
      let currentRunId = "";
      if (furnace.status === "running" && furnace.currentProduct) {
        const runRes = await db.collection(COLLECTIONS.RUNS).add({
          data: {
            furnaceCode: furnace.code,
            productCode: furnace.currentProduct,
            startDate: today,
            startTime: nowStr,
            endDate: "",
            endTime: "",
            status: "active",
            initialWeightKg: 0,
            createdAt: nowStr,
          },
        });
        currentRunId = runRes._id;
      }
      await db.collection(COLLECTIONS.FURNACES).add({
        data: { ...furnace, currentRunId, updatedAt: nowStr },
      });
    }
  }

  if ((await fetchAll(COLLECTIONS.PRODUCTS)).length === 0) {
    for (let i = 0; i < DEFAULT_PRODUCTS.length; i++) {
      await db.collection(COLLECTIONS.PRODUCTS).add({
        data: { code: DEFAULT_PRODUCTS[i], active: true, sortOrder: i + 1, createdAt: nowStr },
      });
    }
  }

  if ((await fetchAll(COLLECTIONS.STAFF)).length === 0) {
    for (const person of DEFAULT_STAFF) {
      await db.collection(COLLECTIONS.STAFF).add({
        data: { ...person, createdAt: nowStr },
      });
    }
  }

  return { collections: Object.values(COLLECTIONS), newlyCreated: created };
}

async function getMasterData() {
  const [furnaces, products, staff] = await Promise.all([
    fetchAll(COLLECTIONS.FURNACES, {}, "sortOrder", "asc"),
    fetchAll(COLLECTIONS.PRODUCTS, { active: _.neq(false) }, "sortOrder", "asc"),
    fetchAll(COLLECTIONS.STAFF, { active: _.neq(false) }),
  ]);
  return { furnaces, products, staff };
}

async function manageMasterData(payload = {}) {
  const nowStr = nowLocalStr();
  const colMap = {
    product: COLLECTIONS.PRODUCTS,
    staff: COLLECTIONS.STAFF,
    furnace: COLLECTIONS.FURNACES,
  };
  const colName = colMap[payload.entity];
  if (!colName) throw new Error("不支持的配置操作");

  const context = { nowStr };
  if (payload.entity === "product" && payload.op === "add") {
    const allProducts = await fetchAll(COLLECTIONS.PRODUCTS);
    context.existingProducts = allProducts;
    context.productCount = allProducts.length;
  } else if (payload.entity === "furnace" && payload.op === "add") {
    const allFurnaces = await fetchAll(COLLECTIONS.FURNACES);
    context.furnaceCount = allFurnaces.length;
  }

  const plan = prepareMasterMutation(payload, context);
  if (plan.kind === "reactivate" || plan.kind === "softRemove") {
    await db.collection(colName).doc(plan.targetId).update({ data: plan.patch });
    return plan.result;
  }

  const res = await db.collection(colName).add({ data: plan.doc });
  return plan.buildResult(res._id);
}

module.exports = {
  initCollections,
  getMasterData,
  manageMasterData,
};
