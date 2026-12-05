const { findLatestHighlight, HIGHLIGHT_DURATION_MS } = require("../../utils/activityFeed");

Component({
  options: { styleIsolation: "apply-shared" },
  properties: {
    activities: { type: Array, value: [] },
    furnaces: { type: Array, value: [] },
    showAddEvent: { type: Boolean, value: true },
    showTempTab: { type: Boolean, value: true },
    showEventTab: { type: Boolean, value: true },
    maxVisible: { type: Number, value: 3 },
    highlightDurationMs: { type: Number, value: HIGHLIGHT_DURATION_MS },
  },
  data: {
    totalCount: 0,
    hiddenCount: 0,
    hasMore: false,
    highlightId: "",
    previewItems: [],
    drawerVisible: false,
    filterExpanded: false,
    hasActiveFilter: false,
    activeFilterText: "",

    categoryFilters: [],
    selectedCategory: "ALL",
    selectedCategoryLabel: "",

    furnaceFilters: [],
    selectedFurnace: "ALL",
    selectedFurnaceLabel: "",

    modalItems: [],
  },
  lifetimes: {
    detached() {
      this._clearHighlightTimer();
    },
  },
  observers: {
    "activities, furnaces, maxVisible, showTempTab, showEventTab, highlightDurationMs": function (
      activities,
      furnaces,
      maxVisible,
      showTempTab,
      showEventTab,
      highlightDurationMs
    ) {
      this._recomputeView(activities, furnaces, maxVisible, showTempTab, showEventTab, highlightDurationMs);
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
          this._recomputeView(
            this.properties.activities,
            this.properties.furnaces,
            this.properties.maxVisible,
            this.properties.showTempTab,
            this.properties.showEventTab,
            this.properties.highlightDurationMs
          );
        }, remainingMs + 120);
      }
    },

    _recomputeView(activities, furnaces, maxVisible, showTempTab, showEventTab, highlightDurationMs) {
      const limit = Math.max(1, Number(maxVisible) || 3);
      const duration = Number(highlightDurationMs) || HIGHLIGHT_DURATION_MS;
      const list = activities || [];

      const { highlightId, remainingMs } = findLatestHighlight(list, Date.now(), duration);
      this._scheduleHighlightClear(remainingMs);

      const decorated = list.map((item) => ({
        ...item,
        isHighlighted: Boolean(highlightId && item._id === highlightId),
      }));

      // 摘要区默认展示前 limit 条；若 2 分钟内新录条目（例如补录早班）不在前 limit 条，则置顶便于第一时间确认
      let previewItems = decorated.slice(0, limit);
      if (highlightId && !previewItems.some((it) => it._id === highlightId)) {
        const latestItem = decorated.find((it) => it._id === highlightId);
        if (latestItem) {
          previewItems = [latestItem, ...decorated.filter((it) => it._id !== highlightId).slice(0, limit - 1)];
        }
      }

      const categoryFilters = [
        { label: "全部", value: "ALL" },
        { label: "产量", value: "output" },
      ];
      if (showTempTab) categoryFilters.push({ label: "炉温", value: "temp" });
      if (showEventTab) categoryFilters.push({ label: "工艺事件", value: "event" });

      const seen = {};
      const furnaceFilters = [{ label: "全部", value: "ALL" }];
      (furnaces || []).forEach((f) => {
        const code = f.furnaceCode || f.code;
        const name = f.furnaceName || f.name || code;
        if (!code || seen[code]) return;
        seen[code] = name;
        furnaceFilters.push({ label: name, value: code });
      });

      const currentCategory = categoryFilters.some((c) => c.value === this.data.selectedCategory)
        ? this.data.selectedCategory
        : "ALL";
      const currentFurnace =
        this.data.selectedFurnace === "ALL" || seen[this.data.selectedFurnace]
          ? this.data.selectedFurnace
          : "ALL";

      this._decoratedActivities = decorated;
      const filterState = this._computeFilterState(
        decorated,
        categoryFilters,
        furnaceFilters,
        currentCategory,
        currentFurnace
      );

      this.setData({
        totalCount: decorated.length,
        hasMore: decorated.length > limit,
        hiddenCount: Math.max(0, decorated.length - limit),
        highlightId,
        previewItems,
        categoryFilters,
        furnaceFilters,
        ...filterState,
      });
    },

    _computeFilterState(list, categoryFilters, furnaceFilters, category, furnaceCode) {
      const catHit = (categoryFilters || []).find((c) => c.value === category);
      const furHit = (furnaceFilters || []).find((f) => f.value === furnaceCode);
      const catLabel = category === "ALL" ? "" : (catHit && catHit.label) || "";
      const furLabel = furnaceCode === "ALL" ? "" : (furHit && furHit.label) || "";
      const activeParts = [catLabel, furLabel].filter(Boolean);

      const modalItems = (list || []).filter((item) => {
        const matchCat = category === "ALL" || item.category === category;
        const matchFur = furnaceCode === "ALL" || item.furnaceCode === furnaceCode;
        return matchCat && matchFur;
      });

      return {
        selectedCategory: category,
        selectedCategoryLabel: catLabel,
        selectedFurnace: furnaceCode,
        selectedFurnaceLabel: furLabel,
        hasActiveFilter: activeParts.length > 0,
        activeFilterText: activeParts.join(" · "),
        modalItems,
      };
    },

    noop() {},

    openDrawer() {
      const list = this._decoratedActivities || this.properties.activities || [];
      const resetState = this._computeFilterState(
        list,
        this.data.categoryFilters,
        this.data.furnaceFilters,
        "ALL",
        "ALL"
      );
      this.setData({
        drawerVisible: true,
        filterExpanded: false,
        ...resetState,
      });
      this.triggerEvent("toggle", { visible: true });
    },

    closeDrawer() {
      this.setData({ drawerVisible: false, filterExpanded: false });
      this.triggerEvent("toggle", { visible: false });
    },

    toggleFilterPanel() {
      this.setData({ filterExpanded: !this.data.filterExpanded });
    },

    onCategoryChange(e) {
      const next = this._computeFilterState(
        this._decoratedActivities || [],
        this.data.categoryFilters,
        this.data.furnaceFilters,
        e.detail.value,
        this.data.selectedFurnace
      );
      this.setData(next);
    },

    onFurnaceChange(e) {
      const next = this._computeFilterState(
        this._decoratedActivities || [],
        this.data.categoryFilters,
        this.data.furnaceFilters,
        this.data.selectedCategory,
        e.detail.value
      );
      this.setData(next);
    },

    onResetFilters() {
      const next = this._computeFilterState(
        this._decoratedActivities || [],
        this.data.categoryFilters,
        this.data.furnaceFilters,
        "ALL",
        "ALL"
      );
      this.setData(next);
    },

    onAdd() {
      this.triggerEvent("add");
    },

    onAddFromDrawer() {
      this.setData({ drawerVisible: false, filterExpanded: false });
      this.triggerEvent("toggle", { visible: false });
      this.triggerEvent("add");
    },
  },
});
