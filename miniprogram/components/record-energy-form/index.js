const { roundNumber } = require("../../shared/reportCalc");
const ui = require("../../utils/ui");

function meterUsage(start, end) {
  if (!start.trim() || !end.trim()) return "";
  const initial = Number(start);
  const final = Number(end);
  if (!Number.isFinite(initial) || !Number.isFinite(final) || initial < 0 || final < initial) return "";
  return String(roundNumber(final - initial));
}

Component({
  options: { styleIsolation: "apply-shared" },
  properties: {
    initialGas: { type: String, value: "" },
    initialRevision: { type: String, value: "" },
    scope: { type: String, value: "" },
    disabled: { type: Boolean, value: false },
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
    "initialGas, initialRevision, scope"(value, revision, scope) {
      if (this._scope !== scope) {
        this._scope = scope;
        this._dirty = false;
        this.setData({ inputMode: "direct", meterStart: "", meterEnd: "", note: "" });
      }
      if (!this._dirty) {
        this._energyRevision = revision || null;
        this.setData({ gasM3: value || "" });
      }
    },
    resetToken(token) {
      if (token > 0) {
        this._dirty = false;
        this._energyRevision = this.properties.initialRevision || null;
        this.setData({ inputMode: "direct", gasM3: this.properties.initialGas, meterStart: "", meterEnd: "", note: "" });
      }
    },
  },
  methods: {
    onModeChange(e) {
      if (this.properties.disabled) return;
      this.setData({ inputMode: e.detail.value });
    },
    onGasInput(e) {
      this._dirty = true;
      this.setData({ gasM3: e.detail.value });
    },
    onMeterInput(e) {
      const field = e.currentTarget.dataset.field;
      const val = e.detail.value;
      const start = field === "meterStart" ? val : this.data.meterStart;
      const end = field === "meterEnd" ? val : this.data.meterEnd;
      this._dirty = true;
      this.setData({ [field]: val, gasM3: meterUsage(start, end) });
    },
    onNoteInput(e) {
      this.setData({ note: e.detail.value });
    },
    onSubmit() {
      if (this.properties.disabled) return;
      const { gasM3, meterStart, meterEnd, inputMode } = this.data;
      const fromMeter = inputMode === "meter";
      const amount = fromMeter ? meterUsage(meterStart, meterEnd) : gasM3;
      const gas = Number(amount);
      if (!amount.trim() || !Number.isFinite(gas) || gas < 0) {
        ui.toast("请填写有效的天然气消耗量");
        return;
      }
      this.triggerEvent("submit", {
        pluginId: "energy",
        payload: {
          gasM3: gas,
          expectedEnergyRevision: this._energyRevision ?? null,
          meterStart: fromMeter ? meterStart : "",
          meterEnd: fromMeter ? meterEnd : "",
          note: this.data.note.trim(),
        },
      });
    },
  },
});
