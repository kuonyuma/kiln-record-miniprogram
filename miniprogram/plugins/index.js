const registry = require("../core/pluginRegistry");
const outputPlugin = require("./output.plugin");
const tempPlugin = require("./temp.plugin");
const eventPlugin = require("./event.plugin");
const energyPlugin = require("./energy.plugin");

let initialized = false;

/**
 * 注册所有内置记录插件。
 * 扩展新记录模块（如“原料配比”“质检记录”）时，只需新增 *.plugin.js 并在此注册。
 */
function registerBuiltinPlugins() {
  if (initialized) return registry;
  initialized = true;

  registry
    .register(outputPlugin)
    .register(tempPlugin)
    .register(eventPlugin)
    .register(energyPlugin);

  return registry;
}

module.exports = {
  registerBuiltinPlugins,
  registry,
};
