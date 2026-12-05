const { resolveFurnaceVisual } = require("../../utils/statusTheme");

Component({
  options: { styleIsolation: "apply-shared" },
  properties: {
    furnace: { type: Object, value: {} },
    showTemp: { type: Boolean, value: true },
  },
  data: {
    badges: [],
    cardTone: "running",
  },
  observers: {
    furnace(val) {
      const { badges, cardTone } = resolveFurnaceVisual(val || {});
      this.setData({ badges, cardTone });
    },
  },
  methods: {
    onQuickRecord(e) {
      this.triggerEvent("record", {
        furnaceCode: this.properties.furnace.furnaceCode,
        tab: e.currentTarget.dataset.tab,
      });
    },
    onSwitchState() {
      this.triggerEvent("switch", {
        furnace: this.properties.furnace,
      });
    },
  },
});
