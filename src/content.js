// Inject page-world hook as early as possible, with mode + exit IP
(function () {
  try {
    chrome.storage.local.get({ mode: 'guard', blockCandidates: true, exitIp: '' }, (s) => {
      if (!s.mode || s.mode === 'off' || !s.blockCandidates) return;
      const script = document.createElement('script');
      script.src = chrome.runtime.getURL('inject.js');
      script.dataset.mode = s.mode;
      script.dataset.exitIp = s.exitIp || '';
      script.onload = () => script.remove();
      (document.head || document.documentElement).appendChild(script);
    });
  } catch (e) {}
})();
