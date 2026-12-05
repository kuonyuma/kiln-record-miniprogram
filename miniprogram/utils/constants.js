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
  { code: "day", name: "白班", shortName: "白", timeRange: "08:00-16:00", defaultLeader: "阳长发" },
  { code: "mid", name: "中班", shortName: "中", timeRange: "16:00-24:00", defaultLeader: "樊朝武" },
  { code: "night", name: "夜班", shortName: "夜", timeRange: "00:00-08:00", defaultLeader: "刘福成" },
];

const EVENT_TYPES = [
  "加料",
  "加完料",
  "停止加料",
  "开火",
  "出料",
  "转料",
  "扒炉",
  "换设备",
  "堵料",
  "停炉",
  "其他",
];

const TEMP_STATUS_TAGS = ["正常", "升温", "降温", "加料", "转料", "堵", "异常"];

// 温度防呆预警阈值（低于或高于此区间时弹窗二次确认，防止把 1055 误输入成 155）
const TEMP_WARN_RANGE = {
  min: 400,
  max: 1600,
};

module.exports = {
  COLLECTIONS,
  SHIFTS,
  EVENT_TYPES,
  TEMP_STATUS_TAGS,
  TEMP_WARN_RANGE,
};
