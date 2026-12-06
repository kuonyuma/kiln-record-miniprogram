const { resolveFurnaceVisual } = require("../../utils/statusTheme");

Component({
  options: { styleIsolation: "apply-shared" },
  properties: {
    report: { type: Object, value: {} },
    showEnergy: { type: Boolean, value: true },
  },
  data: {
    furnaceCards: [],
  },
  observers: {
    report(raw) {
      const furnaceCards = ((raw && raw.furnaceReports) || []).map((fr) => ({
        ...fr,
        badges: resolveFurnaceVisual(fr).badges,
        productsText: (fr.productsToday || []).join(" / "),
        events: (fr.events || []).map((e) => ({
          ...e,
          timeShort: (e.eventTime || "").slice(11, 16) || "--:--",
        })),
      }));
      this.setData({ furnaceCards });
    },
  },
  methods: {
    onExport() {
      this.triggerEvent("export", { type: "daily" });
    },
  },
});
