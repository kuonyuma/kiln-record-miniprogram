const { EVENT_TYPES } = require("../../utils/constants");
const { formatTime } = require("../../utils/date");

Component({
  options: { styleIsolation: "apply-shared" },
  properties: {
    bizDate: { type: String, value: "" },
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
          eventTime: `${this.properties.bizDate} ${this.data.timeStr}:00`,
          detail: this.data.detail.trim(),
        },
        reset: () => {
          this.setData({ detail: "", timeStr: formatTime(new Date()) });
        },
      });
    },
  },
});
