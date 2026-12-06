const dataService = require("../core/dataService");
const ui = require("./ui");

function copyCsvToClipboard(csvContent) {
  wx.setClipboardData({
    data: csvContent,
    success: () => ui.success("已复制 CSV"),
  });
}

/**
 * 生成指定生产日 CSV 并拉起系统转发或剪贴板降级复制
 */
async function exportAndShareCsv(bizDate, exportType = "daily") {
  const { fileName, csvContent } = await ui.withLoading("正在生成...", () =>
    dataService.exportDailyCsv(bizDate, exportType)
  );

  const filePath = `${wx.env.USER_DATA_PATH}/${fileName}`;
  wx.getFileSystemManager().writeFileSync(filePath, csvContent, "utf8");

  wx.showActionSheet({
    itemList: ["转发 CSV 文件（Excel 直接打开）", "复制 CSV 文本"],
    success: (act) => {
      if (act.tapIndex === 0 && typeof wx.shareFileMessage === "function") {
        wx.shareFileMessage({
          filePath,
          fileName,
          fail: () => copyCsvToClipboard(csvContent),
        });
      } else {
        copyCsvToClipboard(csvContent);
      }
    },
  });
}

module.exports = {
  copyCsvToClipboard,
  exportAndShareCsv,
};
