const COLLECTIONS = {
  FURNACES: "furnaces",
  PRODUCTS: "products",
  STAFF: "staff",
  RUNS: "production_runs",
  OUTPUTS: "output_records",
  TEMPERATURES: "temperature_records",
  EVENTS: "process_events",
  ENERGIES: "energy_records",
};

const SHIFTS = [
  { code: "day", name: "白班", shortName: "白", defaultLeader: "阳长发" },
  { code: "mid", name: "中班", shortName: "中", defaultLeader: "樊朝武" },
  { code: "night", name: "夜班", shortName: "夜", defaultLeader: "刘福成" },
];

const DEFAULT_FURNACES = [
  { code: "F1", name: "1号炉", category: "production", sortOrder: 1, status: "running", currentProduct: "奶黄", currentRunId: "" },
  { code: "F2", name: "2号炉", category: "production", sortOrder: 2, status: "stopped", currentProduct: "", currentRunId: "" },
  { code: "F3", name: "3号炉", category: "production", sortOrder: 3, status: "running", currentProduct: "H-1002", currentRunId: "" },
  { code: "F4", name: "4号炉", category: "production", sortOrder: 4, status: "running", currentProduct: "H-310", currentRunId: "" },
  { code: "F5", name: "5号炉", category: "production", sortOrder: 5, status: "stopped", currentProduct: "", currentRunId: "" },
];

const DEFAULT_PRODUCTS = [
  "奶黄", "H-106", "H-1002", "H-2466", "H-301", "H-310",
  "H-910", "H-N-2", "H-928", "KO-7", "H-302", "H-304",
  "H-402", "H-608", "H-105", "H-824",
];

const DEFAULT_STAFF = [
  { name: "阳长发", role: "班组长", defaultShift: "day", active: true },
  { name: "樊朝武", role: "班组长", defaultShift: "mid", active: true },
  { name: "刘福成", role: "班组长", defaultShift: "night", active: true },
];

module.exports = {
  COLLECTIONS,
  SHIFTS,
  DEFAULT_FURNACES,
  DEFAULT_PRODUCTS,
  DEFAULT_STAFF,
};
