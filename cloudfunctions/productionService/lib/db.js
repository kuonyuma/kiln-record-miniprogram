const cloud = require("wx-server-sdk");
const { nowEast8Str, inferEast8BizDateAndShift, todayEast8BizDate } = require("../shared/date");

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;
const MAX_LIMIT = 100;

/**
 * 分页拉取集合全量记录，避免云函数单次 100 条截断
 */
async function fetchAll(collectionName, whereCond = {}, orderField = "", orderDir = "asc") {
  const col = db.collection(collectionName);
  const { total = 0 } = await col.where(whereCond).count();
  if (total === 0) return [];

  const pages = Math.ceil(total / MAX_LIMIT);
  const tasks = [];
  for (let i = 0; i < pages; i++) {
    let query = col.where(whereCond);
    if (orderField) query = query.orderBy(orderField, orderDir);
    tasks.push(query.skip(i * MAX_LIMIT).limit(MAX_LIMIT).get());
  }

  const results = await Promise.all(tasks);
  return results.reduce((list, res) => list.concat(res.data || []), []);
}

async function findOne(collectionName, whereCond) {
  const res = await db.collection(collectionName).where(whereCond).limit(1).get();
  return (res.data && res.data[0]) || null;
}

function createServerContext(operatorOpenId = "") {
  const nowMs = Date.now();
  const { bizDate, shift } = inferEast8BizDateAndShift(nowMs);
  return {
    bizDate,
    shift,
    nowStr: nowEast8Str(nowMs),
    nowMs,
    operatorOpenId,
  };
}

module.exports = {
  cloud,
  db,
  _,
  fetchAll,
  findOne,
  nowLocalStr: () => nowEast8Str(),
  todayBizDate: () => todayEast8BizDate(),
  createServerContext,
};
