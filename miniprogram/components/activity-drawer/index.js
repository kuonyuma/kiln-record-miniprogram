const { findLatestHighlight, HIGHLIGHT_DURATION_MS } = require("../../utils/activityFeed");

Component({
  options: { styleIsolation: "apply-shared" },
  properties: {
    visible: { type: Boolean, value: false },
    activities: { type: Array, value: [] },
    categoryOptions: { type: Array, value: [] },
    furnaces: { type: Array, value: [] },
    showAddAction: { type: Boolean, value: false },
    addActionText: { type: String, value: "+ 记事件" },
    highlightDurationMs: { type: Number, value: HIGHLIGHT_DURATION_MS },
  },
  data: {
    totalCount: 0,
    filterExpanded: false,
    hasActiveFilter: false,
    activeFilterText: "",
    categoryFilters: [],
    selectedCategory: "ALL",
    selectedCategoryLabel: "",
    furnaceFilters: [],
    selectedFurnace: "ALL",
    selectedFurnaceLabel: "",
    filteredItems: [],
  },
  observers: {
    visible(isOpen) {
      if (isOpen) {
        this._syncView({ resetFilters: true });
      }
    },
    "activities, categoryOptions, furnaces, highlightDurationMs": function () {
      if (this.properties.visible) {
        this._syncView({ resetFilters: false });
      }
    },
  },
  methods: {
    noop() {},

    _buildFurnaceFilters(furnaces) {
      const seen = {};
      const list = [{ label: "全部", value: "ALL" }];
      (furnaces || []).forEach((f) => {
        const code = f.furnaceCode || f.code;
        const name = f.furnaceName || f.name || code;
        if (!code || seen[code]) return;
        seen[code] = name;
        list.push({ label: name, value: code });
      });
      return list;
    },

    _syncView({ resetFilters = false } = {}) {
      const rawList = this.properties.activities || [];
      const duration = Number(this.properties.highlightDurationMs) || HIGHLIGHT_DURATION_MS;
      const { highlightId } = findLatestHighlight(rawList, Date.now(), duration);

      const decorated = rawList.map((item) => ({
        ...item,
        isHighlighted: Boolean(highlightId && item._id === highlightId),
      }));

      const categoryFilters = [
        { label: "全部", value: "ALL" },
        ...(this.properties.categoryOptions || []),
      ];
      const furnaceFilters = this._buildFurnaceFilters(this.properties.furnaces);

      const nextCat =
        !resetFilters && categoryFilters.some((c) => c.value === this.data.selectedCategory)
          ? this.data.selectedCategory
          : "ALL";
      const nextFur =
        !resetFilters && furnaceFilters.some((f) => f.value === this.data.selectedFurnace)
          ? this.data.selectedFurnace
          : "ALL";

      this._decorated = decorated;
      const filterState = this._applyFilters(decorated, categoryFilters, furnaceFilters, nextCat, nextFur);

      this.setData({
        totalCount: decorated.length,
        categoryFilters,
        furnaceFilters,
        ...(resetFilters ? { filterExpanded: false } : {}),
        ...filterState,
      });
    },

    _applyFilters(list, categoryFilters, furnaceFilters, category, furnaceCode) {
      const catHit = categoryFilters.find((c) => c.value === category);
      const furHit = furnaceFilters.find((f) => f.value === furnaceCode);
      const catLabel = category === "ALL" ? "" : (catHit && catHit.label) || "";
      const furLabel = furnaceCode === "ALL" ? "" : (furHit && furHit.label) || "";
      const activeParts = [catLabel, furLabel].filter(Boolean);

      const filteredItems = (list || []).filter((item) => {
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
        filteredItems,
      };
    },

    onClose() {
      this.triggerEvent("close");
    },

    toggleFilterPanel() {
      this.setData({ filterExpanded: !this.data.filterExpanded });
    },

    onCategoryChange(e) {
      this.setData(
        this._applyFilters(
          this._decorated || [],
          this.data.categoryFilters,
          this.data.furnaceFilters,
          e.detail.value,
          this.data.selectedFurnace
        )
      );
    },

    onFurnaceChange(e) {
      this.setData(
        this._applyFilters(
          this._decorated || [],
          this.data.categoryFilters,
          this.data.furnaceFilters,
          this.data.selectedCategory,
          e.detail.value
        )
      );
    },

    onResetFilters() {
      this.setData(
        this._applyFilters(
          this._decorated || [],
          this.data.categoryFilters,
          this.data.furnaceFilters,
          "ALL",
          "ALL"
        )
      );
    },

    onAdd() {
      this.triggerEvent("close");
      this.triggerEvent("add");
    },
  },
});
