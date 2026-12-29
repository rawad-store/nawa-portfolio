/* === Basira & Mahfazati Unified Zero-Jitter Sync Engine (v296 / v555) === */
(function(){
  'use strict';
  if (window.__mfSyncEngineV271) return;
  window.__mfSyncEngineV271 = true;

  var SYNC_KEYS = { wlt1: 1, basira_egx_state_v1: 1, u_flows_v1: 1, mf_egx_flows_v1: 1 };
  var lastSeen = Object.create(null);
  var pendingTimers = Object.create(null);
  var pendingBlur = Object.create(null);
  var selfWriteTs = Object.create(null);

  function safeGet(k){
    try { return window.localStorage.getItem(k); } catch (_) { return null; }
  }
  function isUserTyping(){
    var ae = document.activeElement;
    if (!ae) return false;
    var tag = (ae.tagName || '').toUpperCase();
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || ae.isContentEditable;
  }

  Object.keys(SYNC_KEYS).forEach(function(k){
    lastSeen[k] = safeGet(k);
  });

  if ('BroadcastChannel' in window) {
    try {
      var bc = new BroadcastChannel('mf_basira_sync_v1');
      var origSet = Storage.prototype.setItem;
      if (!origSet._mfSyncWrappedV271) {
        var wrapped = function(k, v){
          var isSyncKey = (this === window.localStorage && SYNC_KEYS[k]);
          var strV = String(v);
          if (isSyncKey) {
            var prev = safeGet(k);
            if (prev === strV) return;
            var res = origSet.call(this, k, strV);
            lastSeen[k] = strV;
            selfWriteTs[k] = Date.now();
            try { bc.postMessage({ key: k, ts: selfWriteTs[k] }); } catch (e) { try { console.warn("[sync]", (e && e.message) || e); } catch (_e) {} }
            return res;
          }
          return origSet.call(this, k, v);
        };
        wrapped._mfSyncWrappedV271 = true;
        wrapped._mfSyncWrapped = true;
        Storage.prototype.setItem = wrapped;
      }

      function emitDebounced(k){
        if (!SYNC_KEYS[k]) return;
        if (pendingTimers[k]) clearTimeout(pendingTimers[k]);
        pendingTimers[k] = setTimeout(function(){
          pendingTimers[k] = 0;
          if (isUserTyping()) {
            if (!pendingBlur[k]) {
              var onBlur = function(){
                document.removeEventListener('focusout', onBlur, true);
                pendingBlur[k] = 0;
                emitDebounced(k);
              };
              pendingBlur[k] = 1;
              document.addEventListener('focusout', onBlur, true);
            }
            return;
          }
          var cur = safeGet(k);
          if (cur === lastSeen[k]) return;
          lastSeen[k] = cur;
          try {
            window.dispatchEvent(new StorageEvent('storage', {
              key: k,
              newValue: cur,
              storageArea: window.localStorage
            }));
          } catch (e) { try { console.warn("[sync]", (e && e.message) || e); } catch (_e) {} }
        }, 220);
      }

      bc.addEventListener('message', function(ev){
        var k = ev && ev.data && ev.data.key;
        if (k && SYNC_KEYS[k]) emitDebounced(k);
      });
      window.addEventListener('pagehide', function(){ try { bc.close(); } catch(_) {} });
    } catch (e) { try { console.warn("[sync]", (e && e.message) || e); } catch (_e) {} }
  }

  var topBtn = document.getElementById('bsTopBtn');
  var pctRaf = 0;
  function updatePct(){
    pctRaf = 0;
    if (!topBtn) return;
    var el = document.documentElement;
    var maxS = Math.max(1, el.scrollHeight - window.innerHeight);
    var p = Math.max(0, Math.min(100, ((window.scrollY || el.scrollTop || 0) / maxS) * 100));
    topBtn.style.setProperty('--scroll-pct', p.toFixed(1));
  }
  function schedPct(){
    if (!pctRaf) pctRaf = requestAnimationFrame(updatePct);
  }
  var lastThemeColor = '';
  function syncThemeColor(){
    var light = document.body && document.body.classList.contains('light-mode');
    var color = light ? '#f8fafc' : '#020617';
    if (color === lastThemeColor) return;
    lastThemeColor = color;
    var metas = document.querySelectorAll('meta[name="theme-color"]');
    for (var i = 0; i < metas.length; i++) metas[i].setAttribute('content', color);
  }
  window.addEventListener('resize', schedPct, { passive: true });
  window.addEventListener('load', function(){ schedPct(); syncThemeColor(); }, { once: true });
  if (document.body && 'MutationObserver' in window) {
    new MutationObserver(function(){ syncThemeColor(); }).observe(document.body, {
      attributes: true,
      attributeFilter: ['class']
    });
  }
  syncThemeColor();

  try {
    if (/^https?:$/i.test(location.protocol)) {
      var cleanUrl = location.href.split('#')[0].split('?')[0];
      if (safeGet('basira_url') !== cleanUrl) {
        window.localStorage.setItem('basira_url', cleanUrl);
      }
      var rawW = safeGet('wlt1');
      if (rawW && rawW[0] === '{') {
        var obj = JSON.parse(rawW);
        if (obj && typeof obj === 'object') {
          obj.egx = (obj.egx && typeof obj.egx === 'object') ? obj.egx : {};
          if (obj.egx.basira_url !== cleanUrl) {
            obj.egx.basira_url = cleanUrl;
            window.localStorage.setItem('wlt1', JSON.stringify(obj));
          }
        }
      }
    }
  } catch (e) { try { console.warn("[sync]", (e && e.message) || e); } catch (_e) {} }
})();
