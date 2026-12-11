Component({
  options: { styleIsolation: "apply-shared" },
  properties: {
    events: { type: Array, value: [] },
    submitting: { type: Boolean, value: false },
  },
  data: {
    formattedEvents: [],
  },
  observers: {
    events(list) {
      const formattedEvents = (list || []).map((e) => ({
        ...e,
        timeShort: (e.eventTime || "").slice(11, 16) || "--:--",
      }));
      this.setData({ formattedEvents });
    },
  },
  methods: {
    onDelete(e) {
      this.triggerEvent("delete", {
        pluginId: "event",
        id: e.currentTarget.dataset.id,
      });
    },
  },
});
