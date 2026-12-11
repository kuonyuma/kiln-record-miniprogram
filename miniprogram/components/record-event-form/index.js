const { EVENT_TYPES } = require("../../shared/constants");

Component({
  options: { styleIsolation: "apply-shared" },
  properties: {
    defaultTime: { type: String, value: "" },
    timeResetToken: { type: Number, value: 0 },
    disabled: { type: Boolean, value: false },
    resetToken: { type: Number, value: 0 },
  },
  data: {
    eventTypes: EVENT_TYPES,
    eventType: "加料",
    timeStr: "",
    detail: "",
  },
  observers: {
    timeResetToken() {
      this.setData({ timeStr: "" });
    },
    resetToken(token) {
      if (token > 0) {
        this.setData({ detail: "", timeStr: "" });
      }
    },
  },
  methods: {
    onTypeChange(e) {
      this.setData({ eventType: e.detail.value });
    },
    onTimeChange(e) {
      this.setData({ timeStr: e.detail.value });
    },
    onDetailInput(e) {
      this.setData({ detail: e.detail.value });
    },
    onSubmit() {
      if (this.properties.disabled) return;
      this.triggerEvent("submit", {
        pluginId: "event",
        payload: {
          eventType: this.data.eventType,
          timeStr: this.data.timeStr,
          detail: this.data.detail.trim(),
        },
      });
    },
  },
});
