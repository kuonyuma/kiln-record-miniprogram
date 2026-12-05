const { COLLECTIONS, DEFAULT_FURNACES, DEFAULT_PRODUCTS, DEFAULT_STAFF } = require("../lib/constants");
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

async function manageMasterData(payload) {
  const { entity, op, item, id } = payload;
  const nowStr = nowLocalStr();

  if (entity === "product") {
    if (op === "add") {
      const code = ((item && item.code) || "").trim();
      if (!code) throw new Error("产品型号不能为空");
      const existing = await fetchAll(COLLECTIONS.PRODUCTS, { code });
      if (existing.length > 0) {
        await db.collection(COLLECTIONS.PRODUCTS).doc(existing[0]._id).update({ data: { active: true } });
        return { _id: existing[0]._id, code };
      }
      const res = await db.collection(COLLECTIONS.PRODUCTS).add({
        data: { code, active: true, sortOrder: 99, createdAt: nowStr },
      });
      return { _id: res._id, code };
    }
    if (op === "remove" && id) {
      await db.collection(COLLECTIONS.PRODUCTS).doc(id).update({ data: { active: false } });
      return { removed: true };
    }
  }

  if (entity === "staff") {
    if (op === "add") {
      const name = ((item && item.name) || "").trim();
      if (!name) throw new Error("姓名不能为空");
      const res = await db.collection(COLLECTIONS.STAFF).add({
        data: { name, role: (item.role || "班组长").trim(), defaultShift: item.defaultShift || "day", active: true, createdAt: nowStr },
      });
      return { _id: res._id, name };
    }
    if (op === "remove" && id) {
      await db.collection(COLLECTIONS.STAFF).doc(id).update({ data: { active: false } });
      return { removed: true };
    }
  }

  if (entity === "furnace" && op === "add") {
    const name = ((item && item.name) || "").trim();
    if (!name) throw new Error("窑炉名称不能为空");
    const all = await fetchAll(COLLECTIONS.FURNACES);
    const code = (item.code || `F${all.length + 1}`).trim();
    const res = await db.collection(COLLECTIONS.FURNACES).add({
      data: {
        code,
        name,
        category: item.category || "production",
        sortOrder: all.length + 1,
        status: "stopped",
        currentProduct: "",
        currentRunId: "",
        updatedAt: nowStr,
      },
    });
    return { _id: res._id, code, name };
  }

  throw new Error("不支持的配置操作");
}

module.exports = {
  initCollections,
  getMasterData,
  manageMasterData,
};
