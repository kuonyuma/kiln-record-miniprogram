const { shiftDate } = require("../../shared/date");

Component({
  options: { styleIsolation: "apply-shared" },
  properties: {
    value: { type: String, value: "" },
  },
  methods: {
    onPrev() {
      this.triggerEvent("change", { value: shiftDate(this.properties.value, -1) });
    },
    onNext() {
      this.triggerEvent("change", { value: shiftDate(this.properties.value, 1) });
    },
    onPick(e) {
      this.triggerEvent("change", { value: e.detail.value });
    },
  },
});
