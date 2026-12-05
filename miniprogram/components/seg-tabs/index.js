Component({
  options: { styleIsolation: "apply-shared" },
  properties: {
    tabs: { type: Array, value: [] },
    activeId: { type: String, value: "" },
  },
  methods: {
    onSelect(e) {
      const id = e.currentTarget.dataset.id;
      if (id !== this.properties.activeId) {
        this.triggerEvent("change", { id });
      }
    },
  },
});
