Component({
  options: { styleIsolation: "apply-shared" },
  properties: {
    items: { type: Array, value: [] },
    value: { type: String, value: "" },
    labelKey: { type: String, value: "" },
    valueKey: { type: String, value: "" },
    subKey: { type: String, value: "" },
    scrollable: { type: Boolean, value: false },
  },
  data: {
    normalized: [],
  },
  observers: {
    "items, labelKey, valueKey, subKey": function (items, labelKey, valueKey, subKey) {
      const list = (items || []).map((it) => {
        if (typeof it === "string") {
          return { label: it, val: it, sub: "" };
        }
        return {
          label: labelKey ? it[labelKey] : it.label || it.name || it.code || "",
          val: valueKey ? it[valueKey] : it.value || it.code || it.name || "",
          sub: subKey ? it[subKey] || "" : "",
        };
      });
      this.setData({ normalized: list });
    },
  },
  methods: {
    onPick(e) {
      this.triggerEvent("change", { value: e.currentTarget.dataset.val });
    },
  },
});
