const { getStatusBadge } = require("../../utils/statusTheme");

Component({
  options: { styleIsolation: "apply-shared" },
  properties: {
    temperatures: { type: Array, value: [] },
    furnaces: { type: Array, value: [] },
    submitting: { type: Boolean, value: false },
  },
  data: {
    selectedFurnace: "ALL",
    furnaceFilters: [],
    filteredTemps: [],
  },
  observers: {
    "temperatures, furnaces": function (temperatures, furnaces) {
      this._recompute(temperatures, furnaces, this.data.selectedFurnace);
    },
  },
  methods: {
    _recompute(temperatures, furnaces, selectedFurnace) {
      const furnaceFilters = [
        { label: "全部", value: "ALL" },
        ...(furnaces || []).map((f) => ({
          label: f.furnaceName || f.name || f.furnaceCode || f.code,
          value: f.furnaceCode || f.code,
        })),
      ];
      const validFilter = furnaceFilters.some((f) => f.value === selectedFurnace)
        ? selectedFurnace
        : "ALL";

      const decorated = (temperatures || []).map((t) => ({
        ...t,
        statusBadge: getStatusBadge(t.statusTag),
        timeShort: (t.measuredAt || "").slice(5, 16),
      }));

      this._decorated = decorated;
      this.setData({
        furnaceFilters,
        selectedFurnace: validFilter,
        filteredTemps:
          validFilter === "ALL"
            ? decorated
            : decorated.filter((t) => t.furnaceCode === validFilter),
      });
    },

    onFilterChange(e) {
      const code = e.detail.value;
      const all = this._decorated || [];
      this.setData({
        selectedFurnace: code,
        filteredTemps: code === "ALL" ? all : all.filter((t) => t.furnaceCode === code),
      });
    },

    onExport() {
      this.triggerEvent("export", { type: "temperature" });
    },

    onDelete(e) {
      this.triggerEvent("delete", {
        pluginId: "temp",
        id: e.currentTarget.dataset.id,
      });
    },
  },
});
