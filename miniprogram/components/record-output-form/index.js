const { WEIGHT_WARN_MAX } = require("../../shared/constants");
const { formatTime, composeBizDateTime } = require("../../shared/date");
const ui = require("../../utils/ui");

Component({
  options: { styleIsolation: "apply-shared" },
  properties: {
    bizDate: { type: String, value: "" },
    furnaceName: { type: String, value: "" },
    recentList: { type: Array, value: [] },
    recentSum: { type: Number, value: 0 },
    resetToken: { type: Number, value: 0 },
  },
  data: {
    weightKg: "",
    timeStr: "",
    note: "",
  },
  lifetimes: {
    attached() {
      this.setData({ timeStr: formatTime(new Date()) });
    },
  },
  observers: {
    resetToken(token) {
      if (token > 0) {
        this.setData({ weightKg: "", note: "", timeStr: formatTime(new Date()) });
      }
    },
  },
  methods: {
    onWeightInput(e) {
      this.setData({ weightKg: e.detail.value });
    },
    onTimeChange(e) {
      this.setData({ timeStr: e.detail.value });
    },
    onNoteInput(e) {
      this.setData({ note: e.detail.value });
    },
    async onSubmit() {
      const weight = Number(this.data.weightKg);
      if (!Number.isFinite(weight) || weight <= 0) {
        ui.toast("请输入大于 0 的称重重量");
        return;
      }
      if (weight > WEIGHT_WARN_MAX) {
        const ok = await ui.confirm("数值较大确认", `单笔重量为 ${weight} kg，确认保存？`);
        if (!ok) return;
      }
      this.triggerEvent("submit", {
        pluginId: "output",
        payload: {
          weightKg: weight,
          recordedAt: composeBizDateTime(this.properties.bizDate, this.data.timeStr),
          note: this.data.note.trim(),
        },
      });
    },
    onDelete(e) {
      this.triggerEvent("delete", {
        pluginId: "output",
        id: e.currentTarget.dataset.id,
      });
    },
  },
});
