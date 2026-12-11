const ui = require("../../utils/ui");

Component({
  options: { styleIsolation: "apply-shared" },
  properties: {
    entity: { type: String, value: "" },
    title: { type: String, value: "" },
    subtitle: { type: String, value: "" },
    items: { type: Array, value: [] },
    labelKey: { type: String, value: "name" },
    removable: { type: Boolean, value: false },
    editable: { type: Boolean, value: false },
    disabled: { type: Boolean, value: false },
    placeholder: { type: String, value: "" },
    emptyTip: { type: String, value: "请输入内容" },
    resetToken: { type: Number, value: 0 },
  },
  data: {
    normalizedItems: [],
    inputValue: "",
  },
  observers: {
    "items, labelKey": function (items, labelKey) {
      const normalizedItems = (items || []).map((it) => ({
        id: it._id || it.code || it.name,
        label: (labelKey && it[labelKey]) || it.name || it.code || "",
      }));
      this.setData({ normalizedItems });
    },
    resetToken() {
      if (this.data.inputValue) {
        this.setData({ inputValue: "" });
      }
    },
  },
  methods: {
    onInput(e) {
      this.setData({ inputValue: e.detail.value });
    },
    onAdd() {
      if (!this.properties.editable || this.properties.disabled) return;
      const val = (this.data.inputValue || "").trim();
      if (!val) {
        ui.toast(this.properties.emptyTip || "请输入内容");
        return;
      }
      this.triggerEvent("add", {
        entity: this.properties.entity,
        value: val,
      });
    },
    onRemove(e) {
      if (!this.properties.editable || this.properties.disabled) return;
      const { id, label } = e.currentTarget.dataset;
      this.triggerEvent("remove", {
        entity: this.properties.entity,
        id,
        label,
      });
    },
  },
});
