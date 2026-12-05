const cloud = require("wx-server-sdk");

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

/** 东八区本地时间 YYYY-MM-DD HH:mm:ss */
function nowLocalStr() {
  const now = new Date(Date.now() + 8 * 3600 * 1000);
  return now.toISOString().replace("T", " ").slice(0, 19);
}

/** 东八区归属生产日（凌晨 00:00~07:59 归前一日夜班） */
function todayBizDate() {
  const now = new Date(Date.now() + 8 * 3600 * 1000);
  if (now.getUTCHours() < 8) now.setUTCDate(now.getUTCDate() - 1);
  return now.toISOString().slice(0, 10);
}

module.exports = {
  cloud,
  db,
  _,
  fetchAll,
  findOne,
  nowLocalStr,
  todayBizDate,
};
