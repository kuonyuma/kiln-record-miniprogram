const { WEIGHT_WARN_MAX } = require("../../shared/constants");
const ui = require("../../utils/ui");

Component({
  options: { styleIsolation: "apply-shared" },
  properties: {
    defaultTime: { type: String, value: "" },
    timeResetToken: { type: Number, value: 0 },
    disabled: { type: Boolean, value: false },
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
  observers: {
    timeResetToken() {
      this.setData({ timeStr: "" });
    },
    resetToken(token) {
      if (token > 0) {
        this.setData({ weightKg: "", note: "", timeStr: "" });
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
      if (this.properties.disabled || this._confirming) return;
      const weight = Number(this.data.weightKg);
      if (!Number.isFinite(weight) || weight <= 0) {
        ui.toast("请输入大于 0 的称重重量");
        return;
      }
      if (weight > WEIGHT_WARN_MAX) {
        this._confirming = true;
        try {
          const ok = await ui.confirm("数值较大确认", `单笔重量为 ${weight} kg，确认保存？`);
          if (!ok) return;
        } finally {
          this._confirming = false;
        }
      }
      this.triggerEvent("submit", {
        pluginId: "output",
        payload: {
          weightKg: weight,
          timeStr: this.data.timeStr,
          note: this.data.note.trim(),
        },
      });
    },
    onDelete(e) {
      if (this.properties.disabled) return;
      this.triggerEvent("delete", {
        pluginId: "output",
        id: e.currentTarget.dataset.id,
      });
    },
  },
});
