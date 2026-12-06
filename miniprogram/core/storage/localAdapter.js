const { COLLECTIONS } = require("../../shared/constants");
const { inferBizDateAndShift, formatDateTime } = require("../../shared/date");
const { buildDailyReport, generateDailyCsv, generateTempCsv } = require("../../shared/reportCalc");
const {
  buildSwitchPlan,
  prepareOutputCreation,
  prepareTempCreation,
  prepareEventCreation,
  prepareEnergyUpsert,
  validateDeleteTarget,
  prepareMasterMutation,
} = require("../../shared/domainRules");
const { createSeedDatabase } = require("./seedData");

const STORAGE_KEY = "kiln_tracker_local_db_v1";

const COLLECTION_KEY_MAP = {
  [COLLECTIONS.OUTPUTS]: "outputs",
  [COLLECTIONS.TEMPERATURES]: "temperatures",
  [COLLECTIONS.EVENTS]: "events",
  [COLLECTIONS.ENERGIES]: "energies",
};

function loadDb() {
  let db = wx.getStorageSync(STORAGE_KEY);
  if (!db || !Array.isArray(db.furnaces)) {
    db = createSeedDatabase(inferBizDateAndShift().bizDate);
    wx.setStorageSync(STORAGE_KEY, db);
  }
  return db;
}

function saveDb(db) {
  wx.setStorageSync(STORAGE_KEY, db);
}

function genId(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

function createLocalContext() {
  const now = new Date();
  const { bizDate, shift } = inferBizDateAndShift(now);
  return {
    bizDate,
    shift,
    nowStr: formatDateTime(now),
    nowMs: now.getTime(),
    operatorOpenId: "",
  };
}

function applySwitchInMemory(db, payload = {}, ctx = createLocalContext()) {
  const furnace = db.furnaces.find((f) => f.code === payload.furnaceCode);
  const plan = buildSwitchPlan(furnace, payload, ctx);

  if (plan.finishRunPatch) {
    const oldRun = db.runs.find((r) => r._id === plan.finishRunPatch.runId);
    if (oldRun) Object.assign(oldRun, plan.finishRunPatch.patch);
  }

  let runId = "";
  if (plan.newRunDoc) {
    runId = genId("run");
    db.runs.push({ _id: runId, ...plan.newRunDoc });
  }

  Object.assign(furnace, plan.buildFurnacePatch(runId));
  db.events.push({ _id: genId("evt"), ...plan.buildEventDoc(runId) });

  return plan.buildResult(runId);
}

/**
 * 本地演示存储驱动（与云函数共享全部业务规则与软删除语义）
 */
module.exports = {
  name: "local",

  resetDemoData() {
    const db = createSeedDatabase(inferBizDateAndShift().bizDate);
    saveDb(db);
    return db;
  },

  async initCloudCollections() {
    throw new Error("请先在 miniprogram/app.js 填入云开发环境 ID（env）");
  },

  async getMasterData() {
    const db = loadDb();
    return {
      furnaces: [...db.furnaces].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0)),
      products: [...db.products]
        .filter((p) => p.active !== false)
        .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0)),
      staff: db.staff.filter((s) => s.active !== false),
    };
  },

  async getDailyReport(bizDate) {
    const db = loadDb();
    const targetDate = bizDate || inferBizDateAndShift().bizDate;
    const report = buildDailyReport({
      bizDate: targetDate,
      furnaces: db.furnaces,
      outputs: db.outputs.filter((r) => r.bizDate === targetDate),
      temperatures: db.temperatures.filter((t) => t.bizDate === targetDate),
      events: db.events.filter((e) => e.bizDate === targetDate),
      energies: db.energies.filter((e) => e.bizDate === targetDate),
      runs: db.runs,
      runOutputs: db.outputs,
    });

    report.furnaceReports = report.furnaceReports.map((fr) => {
      if (fr.latestTemp) return fr;
      const history = db.temperatures
        .filter((t) => t.furnaceCode === fr.furnaceCode)
        .sort((a, b) => (b.measuredAt || "").localeCompare(a.measuredAt || ""));
      return { ...fr, latestTemp: history[0] || null };
    });

    return report;
  },

  async addOutputRecord(payload = {}) {
    const db = loadDb();
    const ctx = createLocalContext();
    const furnace = db.furnaces.find((f) => f.code === payload.furnaceCode);
    const plan = prepareOutputCreation(furnace, payload, ctx);

    let runId = plan.initialRunId;
    if (plan.needsAutoSwitch) {
      const sw = applySwitchInMemory(db, plan.autoSwitchPayload, ctx);
      runId = sw.runId;
    }

    const doc = { _id: genId("out"), ...plan.buildDoc(runId) };
    db.outputs.push(doc);
    saveDb(db);
    return doc;
  },

  async addTempRecord(payload = {}) {
    const db = loadDb();
    const furnace = db.furnaces.find((f) => f.code === payload.furnaceCode);
    const doc = { _id: genId("tmp"), ...prepareTempCreation(furnace, payload, createLocalContext()) };
    db.temperatures.push(doc);
    saveDb(db);
    return doc;
  },

  async addProcessEvent(payload = {}) {
    const db = loadDb();
    const furnace = db.furnaces.find((f) => f.code === payload.furnaceCode);
    const doc = { _id: genId("evt"), ...prepareEventCreation(furnace, payload, createLocalContext()) };
    db.events.push(doc);
    saveDb(db);
    return doc;
  },

  async switchFurnaceState(payload = {}) {
    const db = loadDb();
    const res = applySwitchInMemory(db, payload, createLocalContext());
    saveDb(db);
    return res;
  },

  async saveEnergyRecord(payload = {}) {
    const db = loadDb();
    const ctx = createLocalContext();
    const { bizDate, shift, data } = prepareEnergyUpsert(payload, ctx);
    const idx = db.energies.findIndex((e) => e.bizDate === bizDate && e.shift === shift);

    if (idx >= 0) {
      db.energies[idx] = { ...db.energies[idx], ...data };
      saveDb(db);
      return db.energies[idx];
    }

    const doc = { _id: genId("eng"), ...data, createdAt: ctx.nowStr };
    db.energies.push(doc);
    saveDb(db);
    return doc;
  },

  async deleteRecord(collection, id) {
    validateDeleteTarget(collection, id);
    const db = loadDb();
    const key = COLLECTION_KEY_MAP[collection];
    db[key] = db[key].filter((item) => item._id !== id);
    saveDb(db);
    return { deleted: true, id };
  },

  async manageMasterData(payload = {}) {
    const db = loadDb();
    const ctx = createLocalContext();
    const tableMap = {
      product: { key: "products", prefix: "prod" },
      staff: { key: "staff", prefix: "staff" },
      furnace: { key: "furnaces", prefix: "f" },
    };
    const target = tableMap[payload.entity];
    if (!target) throw new Error("不支持的配置操作");

    const plan = prepareMasterMutation(payload, {
      nowStr: ctx.nowStr,
      existingProducts: db.products,
      productCount: db.products.length,
      furnaceCount: db.furnaces.length,
    });

    const list = db[target.key];
    if (plan.kind === "reactivate" || plan.kind === "softRemove") {
      const hit = list.find((it) => it._id === plan.targetId);
      if (hit) Object.assign(hit, plan.patch);
      saveDb(db);
      return plan.result;
    }

    const _id = genId(target.prefix);
    list.push({ _id, ...plan.doc });
    saveDb(db);
    return plan.buildResult(_id);
  },

  async exportDailyCsv(bizDate, exportType = "daily") {
    const targetDate = bizDate || inferBizDateAndShift().bizDate;
    const report = await this.getDailyReport(targetDate);
    if (exportType === "temperature") {
      const map = Object.fromEntries(
        report.furnaceReports.map((f) => [f.furnaceCode, f.furnaceName])
      );
      return {
        fileName: `炉温巡检记录_${targetDate}.csv`,
        csvContent: generateTempCsv(targetDate, report.temperatures, map),
        fileID: "",
      };
    }
    return {
      fileName: `产量统计表_${targetDate}.csv`,
      csvContent: generateDailyCsv(report),
      fileID: "",
    };
  },
};
