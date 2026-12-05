const { registerBuiltinPlugins } = require("./plugins/index");

App({
  onLaunch() {
    this.globalData = {
      // 填入微信云开发环境 ID 自动切入云开发；留空自动使用本地演示模式
      env: "",
      useCloud: true,
      pendingRecordIntent: null,
    };

    registerBuiltinPlugins();

    if (wx.cloud && this.globalData.env) {
      wx.cloud.init({
        env: this.globalData.env,
        traceUser: true,
      });
    }
  },
});
