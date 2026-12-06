const { roundNumber } = require("../../shared/reportCalc");
const ui = require("../../utils/ui");

Component({
  options: { styleIsolation: "apply-shared" },
  properties: {
    initialGas: { type: String, value: "" },
    resetToken: { type: Number, value: 0 },
  },
  data: {
    inputMode: "direct",
    modeOptions: [
      { label: "直接填用气量 (m³)", value: "direct" },
      { label: "填起止表读数相减", value: "meter" },
    ],
    gasM3: "",
    meterStart: "",
    meterEnd: "",
    note: "",
  },
  observers: {
    initialGas(val) {
      this.setData({ gasM3: val || "" });
    },
    resetToken(token) {
      if (token > 0) {
        this.setData({ meterStart: "", meterEnd: "", note: "" });
      }
    },
  },
  methods: {
    onModeChange(e) {
      this.setData({ inputMode: e.detail.value });
    },
    onGasInput(e) {
      this.setData({ gasM3: e.detail.value });
    },
    onMeterInput(e) {
      const field = e.currentTarget.dataset.field;
      const val = e.detail.value;
      const start = field === "meterStart" ? val : this.data.meterStart;
      const end = field === "meterEnd" ? val : this.data.meterEnd;
      let gasM3 = this.data.gasM3;
      if (start !== "" && end !== "") {
        const diff = roundNumber(Number(end) - Number(start));
        gasM3 = diff >= 0 ? String(diff) : "";
      }
      this.setData({ [field]: val, gasM3 });
    },
    onNoteInput(e) {
      this.setData({ note: e.detail.value });
    },
    onSubmit() {
      const gas = Number(this.data.gasM3);
      if (this.data.gasM3 === "" || !Number.isFinite(gas) || gas < 0) {
        ui.toast("请填写有效的天然气消耗量");
        return;
      }
      this.triggerEvent("submit", {
        pluginId: "energy",
        payload: {
          gasM3: gas,
          meterStart: this.data.meterStart,
          meterEnd: this.data.meterEnd,
          note: this.data.note.trim(),
        },
      });
    },
  },
});
