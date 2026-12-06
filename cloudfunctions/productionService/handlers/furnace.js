const { COLLECTIONS } = require("../shared/constants");
const { buildSwitchPlan } = require("../shared/domainRules");
const { db, findOne, createServerContext } = require("../lib/db");

async function switchFurnaceState(payload = {}, openid = "") {
  const furnace = payload.furnaceCode
    ? await findOne(COLLECTIONS.FURNACES, { code: payload.furnaceCode })
    : null;
  const plan = buildSwitchPlan(furnace, payload, createServerContext(openid));

  if (plan.finishRunPatch) {
    try {
      await db.collection(COLLECTIONS.RUNS).doc(plan.finishRunPatch.runId).update({
        data: plan.finishRunPatch.patch,
      });
    } catch (_) {
      // 旧批次记录不存在时忽略
    }
  }

  let runId = "";
  if (plan.newRunDoc) {
    const runRes = await db.collection(COLLECTIONS.RUNS).add({ data: plan.newRunDoc });
    runId = runRes._id;
  }

  await db.collection(COLLECTIONS.FURNACES).doc(furnace._id).update({
    data: plan.buildFurnacePatch(runId),
  });
  await db.collection(COLLECTIONS.EVENTS).add({
    data: plan.buildEventDoc(runId),
  });

  return plan.buildResult(runId);
}

module.exports = {
  switchFurnaceState,
};
