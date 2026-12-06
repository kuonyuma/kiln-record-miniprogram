const { findLatestHighlight, HIGHLIGHT_DURATION_MS } = require("../../utils/activityFeed");

Component({
  options: { styleIsolation: "apply-shared" },
  properties: {
    activities: { type: Array, value: [] },
    maxVisible: { type: Number, value: 3 },
    showAddAction: { type: Boolean, value: false },
    addActionText: { type: String, value: "+ 记事件" },
    highlightDurationMs: { type: Number, value: HIGHLIGHT_DURATION_MS },
  },
  data: {
    totalCount: 0,
    hiddenCount: 0,
    hasMore: false,
    previewItems: [],
  },
  lifetimes: {
    detached() {
      this._clearHighlightTimer();
    },
  },
  observers: {
    "activities, maxVisible, highlightDurationMs": function (activities, maxVisible, highlightDurationMs) {
      this._recompute(activities, maxVisible, highlightDurationMs);
    },
  },
  methods: {
    _clearHighlightTimer() {
      if (this._highlightTimer) {
        clearTimeout(this._highlightTimer);
        this._highlightTimer = null;
      }
    },

    _scheduleHighlightClear(remainingMs) {
      this._clearHighlightTimer();
      if (remainingMs > 0) {
        this._highlightTimer = setTimeout(() => {
          this._highlightTimer = null;
          this._recompute(
            this.properties.activities,
            this.properties.maxVisible,
            this.properties.highlightDurationMs
          );
        }, remainingMs + 120);
      }
    },

    _recompute(activities, maxVisible, highlightDurationMs) {
      const limit = Math.max(1, Number(maxVisible) || 3);
      const duration = Number(highlightDurationMs) || HIGHLIGHT_DURATION_MS;
      const list = activities || [];

      const { highlightId, remainingMs } = findLatestHighlight(list, Date.now(), duration);
      this._scheduleHighlightClear(remainingMs);

      const decorated = list.map((item) => ({
        ...item,
        isHighlighted: Boolean(highlightId && item._id === highlightId),
      }));

      let previewItems = decorated.slice(0, limit);
      if (highlightId && !previewItems.some((it) => it._id === highlightId)) {
        const latestItem = decorated.find((it) => it._id === highlightId);
        if (latestItem) {
          previewItems = [
            latestItem,
            ...decorated.filter((it) => it._id !== highlightId).slice(0, limit - 1),
          ];
        }
      }

      this.setData({
        totalCount: decorated.length,
        hasMore: decorated.length > limit,
        hiddenCount: Math.max(0, decorated.length - limit),
        previewItems,
      });
    },

    onOpenAll() {
      this.triggerEvent("open");
    },

    onAdd() {
      this.triggerEvent("add");
    },
  },
});
