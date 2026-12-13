const statusEl = document.getElementById('status');
const descEl = document.getElementById('desc');
const blockEl = document.getElementById('block');
const exitIpEl = document.getElementById('exitIp');
const modeBtns = [...document.querySelectorAll('.modes button')];
let state = { mode: 'guard', blockCandidates: true, exitIp: '' };
const TEXT = {
  off: ['不防护 · WebRTC 可能泄露真实 IP', '完全放行，浏览器默认行为。'],
  guard: ['防护已开启 · 真实 IP 不泄露', '禁用非代理 UDP，拦截本地/真实 IP 候选。'],
  same: ['同节点 IP · 只暴露出口 IP', '只保留与当前出口 IP 相同的 srflx 候选，本地 IP 与不一致的候选全部过滤。']
};
function render() {
  const [st, desc] = TEXT[state.mode] || TEXT.guard;
  statusEl.textContent = st;
  statusEl.className = 'status ' + state.mode;
  descEl.textContent = desc;
  modeBtns.forEach(b => b.classList.toggle('active', b.dataset.mode === state.mode));
  blockEl.checked = state.blockCandidates;
  exitIpEl.textContent = state.exitIp || '未获取';
}
async function load() {
  state = await chrome.storage.local.get({ mode: 'guard', blockCandidates: true, exitIp: '' });
  render();
  refreshExit();
}
async function refreshExit() {
  exitIpEl.textContent = '获取中…';
  try {
    const r = await chrome.runtime.sendMessage({ type: 'refreshExitIp' });
    if (r && r.exitIp) state.exitIp = r.exitIp;
  } catch (e) {}
  render();
}
modeBtns.forEach(b => b.onclick = async () => {
  state.mode = b.dataset.mode;
  await chrome.storage.local.set({ mode: state.mode });
  render();
  if (state.mode === 'same') refreshExit();
});
blockEl.onchange = async () => {
  state.blockCandidates = blockEl.checked;
  await chrome.storage.local.set({ blockCandidates: state.blockCandidates });
};
document.getElementById('refresh').onclick = refreshExit;
load();
