const { resolveFurnaceVisual } = require("../../utils/statusTheme");

Component({
  options: { styleIsolation: "apply-shared" },
  properties: {
    furnace: { type: Object, value: {} },
    quickActions: { type: Array, value: [] },
    canSwitch: { type: Boolean, value: false },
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
        pluginId: e.currentTarget.dataset.pluginId,
      });
    },
    onSwitchState() {
      this.triggerEvent("switch", {
        furnace: this.properties.furnace,
      });
    },
  },
});
