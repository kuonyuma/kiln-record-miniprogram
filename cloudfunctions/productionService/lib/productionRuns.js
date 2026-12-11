const { COLLECTIONS } = require("../shared/constants");
const { db, _, fetchAll } = require("./db");

function fetchRunsForDate(bizDate, furnaceCode = "") {
  const start = { startDate: _.lte(bizDate) };
  if (furnaceCode) start.furnaceCode = furnaceCode;
  return fetchAll(COLLECTIONS.RUNS, _.or([
    { ...start, status: "active" },
    { ...start, endDate: _.gte(bizDate) },
  ]));
}

async function fetchRunTotals(runIds, bizDate) {
  const totals = new Map();
  const $ = _.aggregate;
  // 控制单次 in 查询和聚合结果的大小，数据库只返回每个批次一条合计。
  for (let offset = 0; offset < runIds.length; offset += 50) {
    const result = await db.collection(COLLECTIONS.OUTPUTS).aggregate()
      .match({ runId: _.in(runIds.slice(offset, offset + 50)), bizDate: _.lte(bizDate), deleted: _.neq(true) })
      .group({ _id: "$runId", weightKg: $.sum("$weightKg") })
      .end();
    for (const row of result.list) totals.set(row._id, row.weightKg);
  }
  return totals;
}

module.exports = { fetchRunsForDate, fetchRunTotals };
