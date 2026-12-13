// Page-world candidate filter
// guard: strip host/srflx (no real/local IP)
// same: only allow srflx/prflx whose IP equals current proxy exit IP; strip host + mismatched
(function () {
  if (window.__yousjWebRTCGuard) return;
  window.__yousjWebRTCGuard = true;
  const cs = document.currentScript;
  const MODE = (cs && cs.dataset && cs.dataset.mode) || 'guard';
  const EXIT_IP = ((cs && cs.dataset && cs.dataset.exitIp) || '').trim().toLowerCase();
  if (MODE === 'off') return;
  const OrigPC = window.RTCPeerConnection || window.webkitRTCPeerConnection;
  if (!OrigPC) return;
  function parseCand(candStr) {
    if (!candStr) return null;
    const parts = candStr.replace(/^a=/, '').split(/\s+/);
    const typIdx = parts.indexOf('typ');
    return { address: (parts[4] || '').toLowerCase(), type: typIdx >= 0 ? (parts[typIdx + 1] || '') : '' };
  }
  function isBlocked(candStr) {
    const c = parseCand(candStr);
    if (!c || !c.type) return false;
    if (MODE === 'guard') return c.type === 'host' || c.type === 'srflx';
    if (MODE === 'same') {
      if (c.type === 'host') return true;
      if (c.type === 'srflx' || c.type === 'prflx') {
        if (!EXIT_IP) return true;
        return c.address !== EXIT_IP;
      }
      return false;
    }
    return false;
  }
  function filterSDP(sdp) {
    if (!sdp) return sdp;
    return sdp.split('\r\n').filter(line => !line.startsWith('a=candidate:') || !isBlocked(line)).join('\r\n');
  }
  class GuardedPC extends OrigPC {
    constructor(...args) {
      super(...args);
      const origAdd = this.addEventListener.bind(this);
      this.addEventListener = function (type, listener, opts) {
        if (type === 'icecandidate' && typeof listener === 'function') {
          const wrapped = function (ev) {
            if (ev.candidate && isBlocked(ev.candidate.candidate)) return;
            return listener.call(this, ev);
          };
          return origAdd(type, wrapped, opts);
        }
        return origAdd(type, listener, opts);
      };
      let onice = null;
      Object.defineProperty(this, 'onicecandidate', {
        get: () => onice,
        set: (fn) => {
          onice = fn;
          origAdd('icecandidate', (ev) => {
            if (ev.candidate && isBlocked(ev.candidate.candidate)) return;
            if (onice) onice.call(this, ev);
          });
        },
        configurable: true
      });
    }
    async createOffer(...args) { const d = await super.createOffer(...args); return { type: d.type, sdp: filterSDP(d.sdp) }; }
    async createAnswer(...args) { const d = await super.createAnswer(...args); return { type: d.type, sdp: filterSDP(d.sdp) }; }
    async setLocalDescription(desc) {
      if (desc && desc.sdp) desc = { type: desc.type, sdp: filterSDP(desc.sdp) };
      return super.setLocalDescription(desc);
    }
  }
  window.RTCPeerConnection = GuardedPC;
  if (window.webkitRTCPeerConnection) window.webkitRTCPeerConnection = GuardedPC;
})();
