const { COLLECTIONS } = require("../../utils/constants");
const { inferBizDateAndShift, formatDateTime } = require("../../utils/date");
const { buildDailyReport, generateDailyCsv, generateTempCsv, roundNumber } = require("../../utils/reportCalc");
const { createSeedDatabase } = require("./seedData");

const STORAGE_KEY = "kiln_tracker_local_db_v1";

function loadDb() {
  let db = wx.getStorageSync(STORAGE_KEY);
  if (!db || !Array.isArray(db.furnaces)) {
    db = createSeedDatabase(inferBizDateAndShift().bizDate);
    wx.setStorageSync(STORAGE_KEY, db);
  } else if (db.furnaces.some((f) => f.code === "OVEN")) {
    db.furnaces = db.furnaces.filter((f) => f.code !== "OVEN");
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

function parseOptional(val, digits = 1) {
  if (val === "" || val === null || val === undefined) return null;
  const n = Number(val);
  return Number.isFinite(n) ? roundNumber(n, digits) : null;
}

function mutateFurnaceState(db, payload) {
  const furnace = db.furnaces.find((f) => f.code === payload.furnaceCode);
  if (!furnace) throw new Error("未找到对应窑炉");

  const bizDate = payload.bizDate || inferBizDateAndShift().bizDate;
  const eventTime = payload.eventTime || formatDateTime(new Date());
  const oldProduct = furnace.currentProduct || "";

  if (furnace.currentRunId) {
    const oldRun = db.runs.find((r) => r._id === furnace.currentRunId);
    if (oldRun) {
      oldRun.status = "finished";
      oldRun.endDate = bizDate;
      oldRun.endTime = eventTime;
    }
  }

  if (payload.actionType === "stop") {
    furnace.status = "stopped";
    furnace.currentProduct = "";
    furnace.currentRunId = "";
    db.events.push({
      _id: genId("evt"),
      bizDate,
      shift: payload.shift || inferBizDateAndShift().shift,
      furnaceCode: furnace.code,
      furnaceName: furnace.name,
      runId: "",
      productCode: oldProduct,
      eventType: "停炉",
      eventTime,
      detail: payload.detail || (oldProduct ? `结束 ${oldProduct} 并停炉` : "停炉"),
      createdAtMs: Date.now(),
    });
    return { status: "stopped", runId: "" };
  }

  const targetProduct = (payload.newProduct || "").trim();
  if (!targetProduct) throw new Error("请填写或选择新产品型号");

  const newRunId = genId("run");
  db.runs.push({
    _id: newRunId,
    furnaceCode: furnace.code,
    productCode: targetProduct,
    startDate: bizDate,
    startTime: eventTime,
    endDate: "",
    endTime: "",
    status: "active",
    initialWeightKg: 0,
  });

  furnace.status = "running";
  furnace.currentProduct = targetProduct;
  furnace.currentRunId = newRunId;

  const isSwitch = payload.actionType === "switch" || (oldProduct && oldProduct !== targetProduct);
  db.events.push({
    _id: genId("evt"),
    bizDate,
    shift: payload.shift || inferBizDateAndShift().shift,
    furnaceCode: furnace.code,
    furnaceName: furnace.name,
    runId: newRunId,
    productCode: targetProduct,
    eventType: isSwitch ? "转料" : "开炉",
    eventTime,
    detail: payload.detail || (isSwitch ? `${oldProduct || "空炉"} -> ${targetProduct}` : `开产 ${targetProduct}`),
    createdAtMs: Date.now(),
  });

  return { status: "running", runId: newRunId, productCode: targetProduct };
}

/**
 * 本地演示存储驱动（零配置运行）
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
      products: db.products.filter((p) => p.active !== false),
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

  async addOutputRecord(payload) {
    const db = loadDb();
    const weightKg = roundNumber(payload.weightKg);
    if (!payload.furnaceCode || weightKg <= 0) throw new Error("请选择窑炉并填写大于 0 的重量(kg)");

    const furnace = db.furnaces.find((f) => f.code === payload.furnaceCode);
    if (!furnace) throw new Error("窑炉不存在");

    const productCode = (payload.productCode || furnace.currentProduct || "").trim();
    if (!productCode) throw new Error("请先选择或填写产品型号");

    const bizDate = payload.bizDate || inferBizDateAndShift().bizDate;
    const recordedAt = payload.recordedAt || formatDateTime(new Date());
    let runId = payload.runId || furnace.currentRunId || "";

    if (!runId || furnace.currentProduct !== productCode || furnace.status !== "running") {
      const sw = mutateFurnaceState(db, {
        furnaceCode: furnace.code,
        actionType: furnace.currentProduct && furnace.currentProduct !== productCode ? "switch" : "start",
        newProduct: productCode,
        bizDate,
        shift: payload.shift || inferBizDateAndShift().shift,
        eventTime: recordedAt,
      });
      runId = sw.runId;
    }

    const doc = {
      _id: genId("out"),
      bizDate,
      shift: payload.shift || inferBizDateAndShift().shift,
      leaderName: (payload.leaderName || "").trim(),
      furnaceCode: furnace.code,
      furnaceName: furnace.name,
      runId,
      productCode,
      weightKg,
      recordedAt,
      note: (payload.note || "").trim(),
      createdAtMs: Date.now(),
    };
    db.outputs.push(doc);
    saveDb(db);
    return doc;
  },

  async addTempRecord(payload) {
    const db = loadDb();
    if (!payload.furnaceCode) throw new Error("请选择窑炉");

    const actualTemp = parseOptional(payload.actualTemp, 1);
    const furnaceTemp = parseOptional(payload.furnaceTemp, 1);
    const avgFurnaceTemp = parseOptional(payload.avgFurnaceTemp, 1);
    if (actualTemp === null && furnaceTemp === null && avgFurnaceTemp === null) {
      throw new Error("请至少填写一项温度数值");
    }

    const furnace = db.furnaces.find((f) => f.code === payload.furnaceCode);
    const doc = {
      _id: genId("tmp"),
      bizDate: payload.bizDate || inferBizDateAndShift().bizDate,
      furnaceCode: payload.furnaceCode,
      furnaceName: (furnace && furnace.name) || payload.furnaceCode,
      runId: payload.runId || (furnace && furnace.currentRunId) || "",
      productCode: (payload.productCode || (furnace && furnace.currentProduct) || "").trim(),
      measuredAt: payload.measuredAt || formatDateTime(new Date()),
      actualTemp,
      furnaceTemp,
      avgFurnaceTemp,
      extraParam: (payload.extraParam || "").toString().trim(),
      statusTag: (payload.statusTag || "正常").trim(),
      note: (payload.note || "").trim(),
      createdAtMs: Date.now(),
    };
    db.temperatures.push(doc);
    saveDb(db);
    return doc;
  },

  async addProcessEvent(payload) {
    const db = loadDb();
    if (!payload.furnaceCode || !payload.eventType) throw new Error("请选择窑炉和事件类型");

    const furnace = db.furnaces.find((f) => f.code === payload.furnaceCode);
    const doc = {
      _id: genId("evt"),
      bizDate: payload.bizDate || inferBizDateAndShift().bizDate,
      shift: payload.shift || inferBizDateAndShift().shift,
      furnaceCode: payload.furnaceCode,
      furnaceName: (furnace && furnace.name) || payload.furnaceCode,
      runId: payload.runId || (furnace && furnace.currentRunId) || "",
      productCode: (payload.productCode || (furnace && furnace.currentProduct) || "").trim(),
      eventType: payload.eventType.trim(),
      eventTime: payload.eventTime || formatDateTime(new Date()),
      detail: (payload.detail || "").trim(),
      createdAtMs: Date.now(),
    };
    db.events.push(doc);
    saveDb(db);
    return doc;
  },

  async switchFurnaceState(payload) {
    const db = loadDb();
    const res = mutateFurnaceState(db, payload);
    saveDb(db);
    return res;
  },

  async saveEnergyRecord(payload) {
    const db = loadDb();
    const bizDate = payload.bizDate || inferBizDateAndShift().bizDate;
    const shift = payload.shift || inferBizDateAndShift().shift;
    const gasM3 = roundNumber(payload.gasM3);
    if (gasM3 < 0) throw new Error("天然气消耗不能为负数");

    const idx = db.energies.findIndex((e) => e.bizDate === bizDate && e.shift === shift);
    const doc = {
      _id: idx >= 0 ? db.energies[idx]._id : genId("eng"),
      bizDate,
      shift,
      leaderName: (payload.leaderName || "").trim(),
      gasM3,
      meterStart: parseOptional(payload.meterStart, 2),
      meterEnd: parseOptional(payload.meterEnd, 2),
      note: (payload.note || "").trim(),
    };
    if (idx >= 0) db.energies[idx] = doc;
    else db.energies.push(doc);
    saveDb(db);
    return doc;
  },

  async deleteRecord(collection, id) {
    const db = loadDb();
    const map = {
      [COLLECTIONS.OUTPUTS]: "outputs",
      [COLLECTIONS.TEMPERATURES]: "temperatures",
      [COLLECTIONS.EVENTS]: "events",
      [COLLECTIONS.ENERGIES]: "energies",
    };
    const key = map[collection];
    if (!key) throw new Error("无效集合");
    db[key] = db[key].filter((item) => item._id !== id);
    saveDb(db);
    return { deleted: true };
  },

  async manageMasterData(payload) {
    const db = loadDb();
    const { entity, op, item, id } = payload;

    if (entity === "product") {
      if (op === "add") {
        const code = ((item && item.code) || "").trim();
        if (!code) throw new Error("产品型号不能为空");
        const exists = db.products.find((p) => p.code === code);
        if (exists) exists.active = true;
        else db.products.push({ _id: genId("prod"), code, active: true, sortOrder: db.products.length + 1 });
      } else if (op === "remove") {
        db.products = db.products.filter((p) => p._id !== id);
      }
    } else if (entity === "staff") {
      if (op === "add") {
        const name = ((item && item.name) || "").trim();
        if (!name) throw new Error("姓名不能为空");
        db.staff.push({ _id: genId("staff"), name, role: (item.role || "班组长").trim(), defaultShift: item.defaultShift || "day", active: true });
      } else if (op === "remove") {
        db.staff = db.staff.filter((s) => s._id !== id);
      }
    } else if (entity === "furnace" && op === "add") {
      const name = ((item && item.name) || "").trim();
      if (!name) throw new Error("窑炉名称不能为空");
      const code = (item.code || `F${db.furnaces.length + 1}`).trim();
      db.furnaces.push({ _id: genId("f"), code, name, category: item.category || "production", sortOrder: db.furnaces.length + 1, status: "stopped", currentProduct: "", currentRunId: "" });
    }

    saveDb(db);
    return { ok: true };
  },

  async exportDailyCsv(bizDate, exportType = "daily") {
    const report = await this.getDailyReport(bizDate);
    if (exportType === "temperature") {
      const map = {};
      report.furnaceReports.forEach((f) => {
        map[f.furnaceCode] = f.furnaceName;
      });
      return { fileName: `炉温巡检记录_${bizDate}.csv`, csvContent: generateTempCsv(bizDate, report.temperatures, map), fileID: "" };
    }
    return { fileName: `产量统计表_${bizDate}.csv`, csvContent: generateDailyCsv(report), fileID: "" };
  },
};
