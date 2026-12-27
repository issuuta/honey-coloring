// 앱(맥 프로그램)과 화면을 잇는 다리. shared/inject.js보다 먼저 실행된다
(function () {
  if (window.top !== window || window.cbUpdateInfo) return;
  var H = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.honey;
  if (!H) return;
  ["cbPrint", "cbPrintDialog", "cbUpdateInfo", "cbCheckUpdate", "cbRestart", "cbStat", "cbTotals"].forEach(function (name) {
    window[name] = function (a, b) { return H.postMessage([name, a === undefined ? null : a, b === undefined ? null : b]); };
  });
})();
