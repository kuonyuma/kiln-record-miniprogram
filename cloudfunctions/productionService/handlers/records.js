const { COLLECTIONS } = require("../shared/constants");
const {
  prepareOutputCreation,
  prepareTempCreation,
  prepareEventCreation,
  prepareEnergyUpsert,
  validateDeleteTarget,
} = require("../shared/domainRules");
const { db, findOne, createServerContext } = require("../lib/db");
const { switchFurnaceState } = require("./furnace");

async function addOutputRecord(payload = {}, openid = "") {
  const furnace = payload.furnaceCode
    ? await findOne(COLLECTIONS.FURNACES, { code: payload.furnaceCode })
    : null;
  const ctx = createServerContext(openid);
  const plan = prepareOutputCreation(furnace, payload, ctx);

  let runId = plan.initialRunId;
  if (plan.needsAutoSwitch) {
    const sw = await switchFurnaceState(plan.autoSwitchPayload, openid);
    runId = sw.runId;
  }

  const doc = plan.buildDoc(runId);
  const res = await db.collection(COLLECTIONS.OUTPUTS).add({ data: doc });
  return { _id: res._id, ...doc };
}

async function addTempRecord(payload = {}, openid = "") {
  const furnace = payload.furnaceCode
    ? await findOne(COLLECTIONS.FURNACES, { code: payload.furnaceCode })
    : null;
  const doc = prepareTempCreation(furnace, payload, createServerContext(openid));
  const res = await db.collection(COLLECTIONS.TEMPERATURES).add({ data: doc });
  return { _id: res._id, ...doc };
}

async function addProcessEvent(payload = {}, openid = "") {
  const furnace = payload.furnaceCode
    ? await findOne(COLLECTIONS.FURNACES, { code: payload.furnaceCode })
    : null;
  const doc = prepareEventCreation(furnace, payload, createServerContext(openid));
  const res = await db.collection(COLLECTIONS.EVENTS).add({ data: doc });
  return { _id: res._id, ...doc };
}

async function saveEnergyRecord(payload = {}, openid = "") {
  const ctx = createServerContext(openid);
  const { bizDate, shift, data } = prepareEnergyUpsert(payload, ctx);
  const existing = await findOne(COLLECTIONS.ENERGIES, { bizDate, shift });

  if (existing) {
    await db.collection(COLLECTIONS.ENERGIES).doc(existing._id).update({ data });
    return { _id: existing._id, ...data };
  }

  const created = { ...data, createdAt: ctx.nowStr };
  const res = await db.collection(COLLECTIONS.ENERGIES).add({ data: created });
  return { _id: res._id, ...created };
}

async function deleteRecord(payload = {}) {
  validateDeleteTarget(payload.collection, payload.id);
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
