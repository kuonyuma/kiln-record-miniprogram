const { COLLECTIONS } = require("../lib/constants");
const { cloud, db, _, fetchAll, todayBizDate } = require("../lib/db");
const { buildDailyReport, generateDailyCsv, generateTempCsv } = require("../lib/reportCalc");

async function getDailyReport(payload = {}) {
  const bizDate = payload.bizDate || todayBizDate();

  const [furnaces, outputs, temperatures, events, energies, runs] = await Promise.all([
    fetchAll(COLLECTIONS.FURNACES, {}, "sortOrder", "asc"),
    fetchAll(COLLECTIONS.OUTPUTS, { bizDate }, "recordedAt", "asc"),
    fetchAll(COLLECTIONS.TEMPERATURES, { bizDate }, "measuredAt", "desc"),
    fetchAll(COLLECTIONS.EVENTS, { bizDate }, "eventTime", "asc"),
    fetchAll(COLLECTIONS.ENERGIES, { bizDate }),
    fetchAll(COLLECTIONS.RUNS, {}, "startDate", "desc"),
  ]);

  const relevantRuns = runs.filter(
    (r) => r.status === "active" || (r.startDate <= bizDate && (!r.endDate || r.endDate >= bizDate))
  );
  const runIds = relevantRuns.map((r) => r._id).filter(Boolean);
  const runOutputs = runIds.length > 0 ? await fetchAll(COLLECTIONS.OUTPUTS, { runId: _.in(runIds) }) : outputs;

  const report = buildDailyReport({
    bizDate,
    furnaces,
    outputs,
    temperatures,
    events,
    energies,
    runs: relevantRuns,
    runOutputs,
  });

  // 补齐每台炉最近一条历史炉温快照
  const latestMap = {};
  await Promise.all(
    furnaces.map(async (f) => {
      const res = await db
        .collection(COLLECTIONS.TEMPERATURES)
        .where({ furnaceCode: f.code })
        .orderBy("measuredAt", "desc")
        .limit(1)
        .get();
      if (res.data && res.data[0]) latestMap[f.code] = res.data[0];
    })
  );

  report.furnaceReports = report.furnaceReports.map((fr) => ({
    ...fr,
    latestTemp: fr.latestTemp || latestMap[fr.furnaceCode] || null,
  }));

  return report;
}

async function exportDailyCsv(payload = {}) {
  const bizDate = payload.bizDate || todayBizDate();
  const exportType = payload.exportType || "daily";
  const report = await getDailyReport({ bizDate });

  let csvContent = "";
  let fileName = "";
  if (exportType === "temperature") {
    const map = Object.fromEntries(report.furnaceReports.map((f) => [f.furnaceCode, f.furnaceName]));
    csvContent = generateTempCsv(bizDate, report.temperatures, map);
    fileName = `炉温巡检记录_${bizDate}.csv`;
  } else {
    csvContent = generateDailyCsv(report);
    fileName = `产量统计表_${bizDate}.csv`;
  }

  let fileID = "";
  if (payload.uploadToCloud) {
    const uploadRes = await cloud.uploadFile({
      cloudPath: `exports/${bizDate}/${Date.now()}_${exportType}.csv`,
      fileContent: Buffer.from(csvContent, "utf8"),
    });
    fileID = uploadRes.fileID;
  }

  return { fileName, csvContent, fileID };
}

module.exports = {
  getDailyReport,
  exportDailyCsv,
};
