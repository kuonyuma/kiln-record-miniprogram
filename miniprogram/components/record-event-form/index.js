const { EVENT_TYPES } = require("../../shared/constants");
const { formatTime, composeBizDateTime } = require("../../shared/date");

Component({
  options: { styleIsolation: "apply-shared" },
  properties: {
    bizDate: { type: String, value: "" },
    resetToken: { type: Number, value: 0 },
  },
  data: {
    eventTypes: EVENT_TYPES,
    eventType: "加料",
    timeStr: "",
    detail: "",
  },
  lifetimes: {
    attached() {
      this.setData({ timeStr: formatTime(new Date()) });
    },
  },
  observers: {
    resetToken(token) {
      if (token > 0) {
        this.setData({ detail: "", timeStr: formatTime(new Date()) });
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
      this.triggerEvent("submit", {
        pluginId: "event",
        payload: {
          eventType: this.data.eventType,
          eventTime: composeBizDateTime(this.properties.bizDate, this.data.timeStr),
          detail: this.data.detail.trim(),
        },
      });
    },
  },
});
