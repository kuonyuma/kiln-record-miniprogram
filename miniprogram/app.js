const { registerBuiltinPlugins, registry } = require("./plugins/index");

App({
  onLaunch() {
    // 填入正式云开发环境 ID。仅开发版允许留空使用设备上的演示数据。
    const env = "";
    const account = typeof wx.getAccountInfoSync === "function" ? wx.getAccountInfoSync() : null;
    const isDevelopment = account?.miniProgram?.envVersion === "develop";
    const mode = env ? "cloud" : isDevelopment ? "local" : "blocked";
    this.globalData = {
      env,
      mode,
      startupError: mode === "blocked" ? "缺少云开发环境，请联系管理员" : "",
      pendingRecordIntent: null,
    };

    registerBuiltinPlugins();
    registry.configureForCloud(mode !== "local");

    if (mode === "cloud") {
      try {
        wx.cloud.init({ env, traceUser: true });
      } catch (error) {
        console.error("云开发初始化失败", error);
        this.globalData.mode = "blocked";
        this.globalData.startupError = "云开发初始化失败，请联系管理员";
      }
    }
  },
});
