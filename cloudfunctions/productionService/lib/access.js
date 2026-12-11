const { COLLECTIONS } = require("../shared/constants");
const { BusinessError } = require("../shared/domainRules");
const { db, readDoc } = require("./db");

const ROLES = ["admin", "leader", "operator", "viewer"];

async function getAccess(openId) {
  if (!openId) throw new BusinessError("请通过微信小程序登录", "UNAUTHENTICATED");
  const bootstrapAdmins = (process.env.KILN_ADMIN_OPENIDS || "").split(/[\s,]+/);
  let role = "";
  if (bootstrapAdmins.includes(openId)) {
    role = "admin";
  } else {
    let user;
    try {
      user = await readDoc(db, COLLECTIONS.USERS, openId);
    } catch (error) {
      const detail = String(error.errMsg || error.message || "");
      if ((error.code || error.errCode) !== "DATABASE_COLLECTION_NOT_EXIST" &&
          !/DATABASE_COLLECTION_NOT_EXIST|collection (?:does not|not) exist/i.test(detail)) throw error;
    }
    if (user && user.active !== false && ROLES.includes(user.role)) role = user.role;
  }
  return { openId, role, canManage: role === "admin", canWrite: !!role && role !== "viewer" };
}

function requireAccess(actor, permission) {
  if (!actor.role) throw new BusinessError("请在配置页查看 OpenID，联系管理员开通权限", "ACCESS_PENDING");
  if (permission === "admin" && !actor.canManage) {
    throw new BusinessError("此操作仅限管理员", "FORBIDDEN");
  }
  if (permission === "write" && !actor.canWrite) {
    throw new BusinessError("当前账号只有查看权限", "FORBIDDEN");
  }
}

module.exports = { getAccess, requireAccess };
