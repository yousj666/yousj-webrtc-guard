// Yousj WebRTC Guard v1.1.0 - background service worker
// 三档模式：off 不防护 / guard 防护 / same 同节点IP
const DEFAULTS = { mode: 'guard', blockCandidates: true, exitIp: '', exitIpAt: 0 };
async function getState() {
  const s = await chrome.storage.local.get({ ...DEFAULTS, enabled: undefined });
  const state = { ...DEFAULTS, ...s };
  if (!s.mode && typeof s.enabled === 'boolean') state.mode = s.enabled ? 'guard' : 'off';
  return state;
}
const POLICY = { guard: 'disable_non_proxied_udp', same: 'default_public_interface_only' };
const BADGE = { off: '', guard: 'ON', same: 'IP' };
async function applyPolicy(mode) {
  try {
    if (POLICY[mode]) await chrome.privacy.network.webRTCIPHandlingPolicy.set({ value: POLICY[mode] });
    else await chrome.privacy.network.webRTCIPHandlingPolicy.clear({});
  } catch (e) { console.warn('webRTCIPHandlingPolicy failed', e); }
  try {
    await chrome.action.setBadgeText({ text: BADGE[mode] || '' });
    await chrome.action.setBadgeBackgroundColor({ color: '#f0b429' });
    await chrome.action.setBadgeTextColor?.({ color: '#131209' });
  } catch (e) {}
}
async function refreshExitIp() {
  const urls = ['https://api.ipify.org?format=json','https://api64.ipify.org?format=json','https://ipapi.co/json/'];
  for (const url of urls) {
    try {
      const r = await fetch(url, { cache: 'no-store' });
      if (!r.ok) continue;
      const j = await r.json();
      const ip = (j.ip || '').trim();
      if (ip) { await chrome.storage.local.set({ exitIp: ip, exitIpAt: Date.now() }); return ip; }
    } catch (e) {}
  }
  return '';
}
async function init() {
  const s = await getState();
  await chrome.storage.local.set({ mode: s.mode, blockCandidates: s.blockCandidates });
  await applyPolicy(s.mode);
  if (s.mode === 'same') refreshExitIp();
}
chrome.runtime.onInstalled.addListener(init);
chrome.runtime.onStartup.addListener(init);
chrome.storage.onChanged.addListener(async (changes, area) => {
  if (area !== 'local') return;
  if (changes.mode) {
    await applyPolicy(changes.mode.newValue);
    if (changes.mode.newValue === 'same') refreshExitIp();
  }
});
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && msg.type === 'refreshExitIp') { refreshExitIp().then(ip => sendResponse({ exitIp: ip })); return true; }
});
init();
