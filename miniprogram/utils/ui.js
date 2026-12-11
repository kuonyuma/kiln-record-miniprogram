function toast(title, icon = "none") {
  wx.showToast({ title, icon });
}

function success(title) {
  wx.showToast({ title, icon: "success" });
}

function alert(title, content) {
  return new Promise((resolve) => {
    wx.showModal({
      title,
      content,
      showCancel: false,
      complete: () => resolve(),
    });
  });
}

function confirm(title, content) {
  return new Promise((resolve) => {
    wx.showModal({
      title,
      content,
      success: (res) => resolve(Boolean(res.confirm)),
      fail: () => resolve(false),
    });
  });
}

async function withLoading(title, taskFn) {
  wx.showLoading({ title, mask: true });
  try {
    return await taskFn();
  } finally {
    wx.hideLoading();
  }
}

async function withSubmission(page, taskFn) {
  if (page._submitting) return;
  page._submitting = true;
  page.setData({ submitting: true });
  try {
    return await taskFn();
  } finally {
    page._submitting = false;
    page.setData({ submitting: false });
  }
}

module.exports = {
  toast,
  success,
  alert,
  confirm,
  withLoading,
  withSubmission,
};
