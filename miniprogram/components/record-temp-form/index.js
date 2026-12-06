const { TEMP_STATUS_TAGS, TEMP_WARN_RANGE } = require("../../shared/constants");
const { formatTime, composeBizDateTime } = require("../../shared/date");
const ui = require("../../utils/ui");

Component({
  options: { styleIsolation: "apply-shared" },
  properties: {
    bizDate: { type: String, value: "" },
    resetToken: { type: Number, value: 0 },
  },
  data: {
    statusTags: TEMP_STATUS_TAGS,
    timeStr: "",
    actualTemp: "",
    furnaceTemp: "",
    avgFurnaceTemp: "",
    extraParam: "",
    statusTag: "正常",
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
        this.setData({
          actualTemp: "",
          furnaceTemp: "",
          avgFurnaceTemp: "",
          extraParam: "",
          statusTag: "正常",
          note: "",
          timeStr: formatTime(new Date()),
        });
      }
    },
  },
  methods: {
    onTimeChange(e) {
      this.setData({ timeStr: e.detail.value });
    },
    onFieldInput(e) {
      this.setData({ [e.currentTarget.dataset.field]: e.detail.value });
    },
    onTagChange(e) {
      this.setData({ statusTag: e.detail.value });
    },
    async onSubmit() {
      const { actualTemp, furnaceTemp, avgFurnaceTemp, extraParam, statusTag, note, timeStr } = this.data;
      const entries = [
        { label: "实际温度", val: actualTemp },
        { label: "炉温", val: furnaceTemp },
        { label: "平均炉温", val: avgFurnaceTemp },
      ].filter((x) => x.val !== "" && x.val !== null && x.val !== undefined);

      if (entries.length === 0) {
        ui.toast("请至少填写一项温度");
        return;
      }

      const abnormal = entries.filter((x) => {
        const n = Number(x.val);
        return Number.isFinite(n) && (n < TEMP_WARN_RANGE.min || n > TEMP_WARN_RANGE.max);
      });
      if (abnormal.length > 0) {
        const desc = abnormal.map((x) => `${x.label}=${x.val}℃`).join("、");
        const ok = await ui.confirm(
          "温度异常提醒",
          `检测到 ${desc} 超出常规范围（${TEMP_WARN_RANGE.min}~${TEMP_WARN_RANGE.max}℃），确认保存？`
        );
        if (!ok) return;
      }

      this.triggerEvent("submit", {
        pluginId: "temp",
        payload: {
          measuredAt: composeBizDateTime(this.properties.bizDate, timeStr),
          actualTemp,
          furnaceTemp,
          avgFurnaceTemp,
          extraParam: extraParam.trim(),
          statusTag,
          note: note.trim(),
        },
      });
    },
  },
});
