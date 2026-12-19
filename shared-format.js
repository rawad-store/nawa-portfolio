/* محفظتي وبصيرة — المحرك المشترك للتنسيق والأمان (v39) */
(function(){
  'use strict';
  if(window.__mfFmtV34)return;
  window.__mfFmtV34=true;

  var LRI='\u2066',PDI='\u2069';
  var SKIP={SCRIPT:1,STYLE:1,TEXTAREA:1,INPUT:1,SELECT:1,OPTION:1,CODE:1,PRE:1,NOSCRIPT:1,SVG:1,PATH:1,TEXT:1,TSPAN:1};
  var MONTH_DAYS=[0,31,29,31,30,31,30,31,31,30,31,30,31];

  // Convert Arabic-Indic & Extended Arabic-Indic digits to Western 0-9
  function toEnDigits(s){
    return s
      .replace(/[\u0660-\u0669]/g,function(c){return String(c.charCodeAt(0)-0x0660)})
      .replace(/[\u06F0-\u06F9]/g,function(c){return String(c.charCodeAt(0)-0x06F0)})
      .replace(/\u066B/g,'.')
      .replace(/\u066C/g,',');
  }

  function isLeap(y){return (y%4===0&&y%100!==0)||(y%400===0)}
  function isMonth(m){var n=+m;return n>=1&&n<=12}
  function isValidDate(mo,d,y){
    var mn=+mo,dn=+d;
    if(mn<1||mn>12||dn<1)return false;
    var max=MONTH_DAYS[mn];
    if(mn===2&&y!==undefined&&!isLeap(+y))max=28;
    return dn<=max;
  }

  function formatText(raw){
    if(!raw)return raw;
    // Strip any prior isolates so function is 100% idempotent
    var s=raw.replace(/[\u2066\u2069]/g,'');
    // 1. Normalize Arabic-Indic digits to Western digits
    if(/[\u0660-\u0669\u06F0-\u06F9]/.test(s)) s=toEnDigits(s);
    // Quick exit if no date/time separator exists
    if(!/\d[:\/-]\d/.test(s)) return s;

    // 2. YYYY-MM-DD or YYYY/MM/DD -> LRI DD/MM/YYYY PDI
    s=s.replace(/(^|[^\d])(20\d{2})[-\/](\d{2})[-\/](\d{2})(?!\d)/g,function(m,p,y,mo,d){
      if(!isValidDate(mo,d,y))return m;
      return p+LRI+d+'/'+mo+'/'+y+PDI;
    });

    // 3. DD-MM-YYYY -> LRI DD/MM/YYYY PDI
    s=s.replace(/(^|[^\d])(\d{2})-(\d{2})-(20\d{2})(?!\d)/g,function(m,p,d,mo,y){
      if(!isValidDate(mo,d,y))return m;
      return p+LRI+d+'/'+mo+'/'+y+PDI;
    });

    // 4. Existing DD/MM/YYYY (already in target order!) -> isolate strictly LTR without swapping
    s=s.replace(/(^|[^\u2066\d])(\d{2})\/(\d{2})\/(20\d{2})(?![\u2069\d])/g,function(m,p,d,mo,y){
      if(!isValidDate(mo,d,y))return m;
      return p+LRI+d+'/'+mo+'/'+y+PDI;
    });

    // 5. Standalone YYYY-MM (e.g. 2026-12) -> LRI MM/YYYY PDI
    s=s.replace(/(^|[^\u2066\d\/-])(20\d{2})-(\d{2})(?![\u2069\d\/-])/g,function(m,p,y,mo){
      if(!isMonth(mo))return m;
      return p+LRI+mo+'/'+y+PDI;
    });

    // 6. Standalone MM-DD (e.g. 12-17, 12-13) -> LRI DD/MM PDI (never touch ranges like 15-20% or 10-12ج)
    s=s.replace(/(^|[^\u2066\d\/-])(\d{2})-(\d{2})(?![\u2069\d\/\-%KMB])/g,function(m,p,mo,d){
      if(!isValidDate(mo,d))return m;
      return p+LRI+d+'/'+mo+PDI;
    });

    // 6b. Existing MM/YYYY -> isolate strictly LTR without swapping
    s=s.replace(/(^|[^\u2066\d\/])(\d{2})\/(20\d{2})(?![\u2069\d\/])/g,function(m,p,mo,y){
      if(!isMonth(mo))return m;
      return p+LRI+mo+'/'+y+PDI;
    });

    // 6c. Existing DD/MM -> isolate strictly LTR without swapping
    s=s.replace(/(^|[^\u2066\d\/])(\d{2})\/(\d{2})(?![\u2069\d\/])/g,function(m,p,d,mo){
      if(!isValidDate(mo,d))return m;
      return p+LRI+d+'/'+mo+PDI;
    });

    // 7. Standalone HH:MM[:SS] -> LRI HH:MM[:SS] PDI
    s=s.replace(/(^|[^\u2066\d:])(\d{1,2}:\d{2}(?::\d{2})?)(?![\u2069\d:])/g,function(m,p,t){
      return p+LRI+t+PDI;
    });

    return s;
  }

  // Expose helper for debugging / manual testing
  window.__mfFormatTextV34=formatText;

  var pending=false;
  var applying=false;
  function scan(root){
    if(!root||applying)return;
    applying=true;
    try{
      var w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,null,false),n;
      while((n=w.nextNode())){
        var pe=n.parentElement;
        if(!pe||SKIP[pe.tagName])continue;
        if(pe.closest&&pe.closest('svg'))continue;
        var s=n.nodeValue;
        if(!s)continue;
        if(!/[\u0660-\u0669\u06F0-\u06F9]/.test(s)&&!/\d[:\/-]\d/.test(s))continue;
        var ns=formatText(s);
        if(ns!==s)n.nodeValue=ns;
      }
    }finally{
      applying=false;
    }
  }

  function sched(){
    if(pending||applying)return;
    pending=true;
    var run=function(){pending=false;try{scan(document.body)}catch(_){}};
    if(window.requestIdleCallback)requestIdleCallback(run,{timeout:250});
    else setTimeout(run,50);
  }

  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',sched,{once:true});
  else sched();

  try{
    var mo=new MutationObserver(function(muts){
      if(applying)return;
      for(var i=0;i<muts.length;i++){
        var m=muts[i];
        if(m.type==='childList'&&m.addedNodes&&m.addedNodes.length){sched();return}
        if(m.type==='characterData'){
          var nv=m.target&&m.target.nodeValue;
          if(nv&&(/[\u0660-\u0669\u06F0-\u06F9]/.test(nv)||/\d[:\/-]\d/.test(nv))){sched();return}
        }
      }
    });
    var attach=function(){if(document.body)mo.observe(document.body,{childList:true,subtree:true,characterData:true})};
    if(document.body)attach();
    else document.addEventListener('DOMContentLoaded',attach,{once:true});
  }catch(_){}
})();

/* دالة تعقيم موحدة للحد من ثغرات XSS عند استخدام innerHTML */
(function(){
  'use strict';
  if (typeof window.mfEscHtml === 'function') return;
  var ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  window.mfEscHtml = function(val){
    return String(val == null ? '' : val).replace(/[&<>"']/g, function(ch){ return ESC_MAP[ch]; });
  };
  if (typeof window.escapeHtml !== 'function') {
    window.escapeHtml = window.mfEscHtml;
  }
})();


/* مزامنة وتنقية موحدة للبيانات المشتركة (التدفقات + لقطة اليوم + التضخم) */
(function(){
  'use strict';
  if (window.__mfUnifiedSyncV41) return;
  window.__mfUnifiedSyncV41 = true;

  function safeGet(k){ try { return localStorage.getItem(k); } catch (_) { return null; } }
  function safeSet(k,v){ try { localStorage.setItem(k,v); return true; } catch (_) { return false; } }
  function safeJsonParse(raw, fallback) {
    try { return raw ? JSON.parse(raw) : fallback; } catch (_) { return fallback; }
  }

  window.mfGetUnifiedInflation = function() {
    var autoInf = safeJsonParse(safeGet('mf_inf_auto_v1'), null);
    var wlt = safeJsonParse(safeGet('wlt1'), null);
    var macroInf = wlt && wlt.allocAuto && wlt.allocAuto.macro ? Number(wlt.allocAuto.macro.egyptInf) : NaN;
    var autoRate = autoInf ? Number(autoInf.rate) : NaN;
    if (Number.isFinite(autoRate) && autoRate > 0) return { rate: autoRate, source: autoInf.src || 'auto', year: autoInf.year || '' };
    if (Number.isFinite(macroInf) && macroInf > 0) return { rate: macroInf, source: 'macro', year: (wlt.allocAuto.macro.asOf || '').slice(0, 4) };
    return null;
  };

  window.mfReconcileSuiteData = function() {
    try {
      // 1. Reconcile today's mf_daily_companion_v1 with latest wlt1 snapshot & basira total
      var wlt = safeJsonParse(safeGet('wlt1'), null);
      var bs = safeJsonParse(safeGet('basira_egx_state_v1'), null);
      if (wlt && Array.isArray(wlt.snaps) && wlt.snaps.length) {
        var latest = wlt.snaps[wlt.snaps.length - 1];
        if (latest && latest.d && Number(latest.t) > 0) {
          var compList = safeJsonParse(safeGet('mf_daily_companion_v1'), []);
          if (!Array.isArray(compList)) compList = [];
          var bsMv = 0;
          if (bs && Array.isArray(bs.holdings)) {
            bsMv = bs.holdings.reduce(function(acc, h){ return acc + (Number(h.qty)||0) * (Number(h.price)||0); }, 0);
          }
          var bsCash = (bs && bs.capital && Number(bs.capital.cash)) || 0;
          var bsTotal = Math.round(bsMv + bsCash);
          var c = latest.comp || {};
          var entry = compList.find(function(x){ return x && x.date === latest.d; });
          if (entry && Math.abs((Number(entry.mfTotal)||0) - Math.round(latest.t)) > 1) {
            entry.mfTotal = Math.round(latest.t);
            if (bsTotal > 0) { entry.bsTotal = bsTotal; entry.bsMv = Math.round(bsMv); }
            if (c.gold !== undefined && Number.isFinite(Number(c.gold)) && Number(c.gold) >= 0) entry.mfGold = Math.round(Number(c.gold));
            if (c.cash !== undefined && Number.isFinite(Number(c.cash)) && Number(c.cash) >= 0) entry.mfCash = Math.round(Number(c.cash));
            if (c.cert !== undefined && Number.isFinite(Number(c.cert)) && Number(c.cert) >= 0) entry.mfCert = Math.round(Number(c.cert));
            safeSet('mf_daily_companion_v1', JSON.stringify(compList.slice(-365)));
          }
        }
      }

      // 2. Keep flows keys aligned with the richest non-empty flows list (basira is primary source)
      var bsFlows = (bs && Array.isArray(bs.flows)) ? bs.flows : [];
      var uFlows = safeJsonParse(safeGet('u_flows_v1'), []);
      var mFlows = safeJsonParse(safeGet('mf_egx_flows_v1'), []);
      var best = [bsFlows, uFlows, mFlows].reduce(function(a, b){
        return (Array.isArray(b) && b.length > a.length) ? b : a;
      }, []);
      if (best.length > 0) {
        var bestJson = JSON.stringify(best);
        if (!Array.isArray(uFlows) || uFlows.length < best.length) safeSet('u_flows_v1', bestJson);
        if (!Array.isArray(mFlows) || mFlows.length < best.length) safeSet('mf_egx_flows_v1', bestJson);
      }
    } catch (_) {}
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function(){ setTimeout(window.mfReconcileSuiteData, 800); });
  } else {
    setTimeout(window.mfReconcileSuiteData, 800);
  }
})();


/* محرك التوقيت والتواريخ الموحد بتوقيت القاهرة (Africa/Cairo) — v43 */
(function(){
  'use strict';
  if (window.__mfTzCairoV42) return;
  window.__mfTzCairoV42 = true;
  var TZ = 'Africa/Cairo';
  window.MF_TZ = TZ;

  window.mfCairoDateISO = function(input) {
    try {
      var d = input ? new Date(input) : new Date();
      if (isNaN(d.getTime())) d = new Date();
      return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
    } catch (_) {
      var x = input ? new Date(input) : new Date();
      return isNaN(x.getTime()) ? '' : x.toISOString().slice(0, 10);
    }
  };

  window.mfTodayISO = function() {
    return window.mfCairoDateISO(Date.now());
  };

  window.mfCairoHour = function(input) {
    try {
      var d = input ? new Date(input) : new Date();
      var h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hour12: false }).format(d));
      return isFinite(h) ? (h % 24) : 0;
    } catch (_) {
      return (input ? new Date(input) : new Date()).getHours();
    }
  };

  window.mfDaysUntil = function(targetISO) {
    var m = String(targetISO || '').trim().match(/^(\d{4}-\d{2}-\d{2})/);
    if (!m) return null;
    var a = Date.parse(m[1] + 'T00:00:00Z');
    var b = Date.parse(window.mfTodayISO() + 'T00:00:00Z');
    if (!isFinite(a) || !isFinite(b)) return null;
    return Math.round((a - b) / 86400000);
  };

  window.mfFmtTimeCairo = function(ts) {
    try {
      var d = ts ? new Date(ts) : new Date();
      return new Intl.DateTimeFormat('ar-EG-u-nu-latn', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: true }).format(d);
    } catch (_) {
      return new Date(ts || Date.now()).toLocaleTimeString('ar-EG');
    }
  };

  window.mfFmtDateTimeCairo = function(ts) {
    try {
      var d = ts ? new Date(ts) : new Date();
      return new Intl.DateTimeFormat('ar-EG-u-nu-latn', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true }).format(d);
    } catch (_) {
      return new Date(ts || Date.now()).toLocaleString('ar-EG');
    }
  };
})();


/* تحسينات بصرية وتفاعلية خفيفة موحدة (tabular-nums + focus-visible + حركة ناعمة) — v45 */
(function(){
  'use strict';
  if (document.getElementById('mf-suite-polish-v44')) return;
  function inject(){
    if (document.getElementById('mf-suite-polish-v44') || !document.head) return;
    var st = document.createElement('style');
    st.id = 'mf-suite-polish-v44';
    st.textContent = [
      'html{scroll-behavior:smooth}',
      'bdi,.kpi,.k b,.hero>b,td,.num,.priv{font-variant-numeric:tabular-nums;unicode-bidi:isolate}',
      'svg{max-width:100%}',
      '.ltr{direction:ltr;unicode-bidi:isolate;display:inline-block}',
      'canvas{max-width:100%}',
      'a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible,summary:focus-visible,[tabindex]:focus-visible{outline:2px solid #2dd4bf;outline-offset:2px;border-radius:8px}',
      '@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}*{transition-duration:.01ms!important;animation-duration:.01ms!important}}'
    ].join('\n');
    document.head.appendChild(st);
  }
  if (document.head) inject();
  else document.addEventListener('DOMContentLoaded', inject);
})();


/* محرك النسخ الاحتياطي الموحد (JSON UTF-8 + Share + Copy + Checksum) — v46 */
(function(){
  'use strict';
  if (window.mfUnifiedBackup) return;
  var UNIFIED_KEYS = [
    'wlt1','basira_egx_state_v1','mf_decision_journal_v1',
    'u_flows_v1','mf_egx_flows_v1','mf_egx_flows_ts_v1','mf_egx_hist_v1',
    'mf_wealth_snaps_v1','mf_inf_v1','mf_inf_auto_v1','mf_inf_manual_v1','u_inf_v1',
    'mf_fx_tv_src_v1','mf_fx_tv_ts_v1',
    'mf_daily_companion_v1','mf_daily_companion_priv_v1','mf_daily_ai_auto_v1',
    'mf_daily_ai_model_v1','mf_daily_ai_last_v1',
    'mf_basira_sync_ts','mf_auto_pause_v1','lastBackup','lastRestore',
    'mf_auto_bk_enabled_v1','mf_auto_bk_last_v1',
    'mf_notif_prefs_v1','bs_notif_prefs_v1','dl_notif_prefs_v1',
    'theme','pv','mf_hero_cur','mf_ov_layer_v1','mf_v3_alerts_open','mf_v3_spark_mode',
    'mahfazati_url','basira_url'
  ];
  var EXCLUDED_SECRETS = ['mf_daily_ai_key_v1','wlt1_lock'];

  function fnv1aHex(str){
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++){
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return ('00000000' + (h >>> 0).toString(16)).slice(-8);
  }
  function canonicalJson(obj){
    var keys = Object.keys(obj || {}).sort();
    var out = {};
    keys.forEach(function(k){ out[k] = obj[k]; });
    return JSON.stringify(out);
  }
  function buildPayload(ver){
    var data = {};
    UNIFIED_KEYS.forEach(function(k){
      try {
        var v = localStorage.getItem(k);
        if (v !== null) data[k] = v;
      } catch (_) {}
    });
    var keys = Object.keys(data);
    return {
      app: 'mahfazati_basira_daily_unified',
      schemaVersion: 2,
      version: ver || 'v4.14',
      exportedAt: new Date().toISOString(),
      keysCount: keys.length,
      excludedSecrets: EXCLUDED_SECRETS,
      checksum: fnv1aHex(canonicalJson(data)),
      data: data
    };
  }
  function downloadJson(obj, name){
    var text = (typeof obj === 'string') ? obj : JSON.stringify(obj, null, 2);
    var blob = new Blob([text], { type: 'application/json;charset=utf-8' });
    var isAndroid = /Android/i.test(navigator.userAgent || '');
    // On Android Chrome / PWA WebView, blob: downloads frequently fail with "Failed - Network error".
    // Using a UTF-8 data: URI for backups <= 1.5MB bypasses the Chromium DownloadManager blob bug.
    var useDataUrl = isAndroid && text.length < 1500000;
    var url = '';
    try {
      url = useDataUrl
        ? ('data:application/json;charset=utf-8,' + encodeURIComponent(text))
        : URL.createObjectURL(blob);
    } catch (_) {
      url = URL.createObjectURL(blob);
      useDataUrl = false;
    }
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function(){ try { a.remove(); } catch (_) {} }, 2500);
    if (!useDataUrl) {
      // Keep blob URL alive long enough for mobile download managers
      setTimeout(function(){ try { URL.revokeObjectURL(url); } catch (_) {} }, 300000);
    }
    return blob;
  }
  function copyText(text){
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function(){ return true; }).catch(function(){ return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }
  function fallbackCopy(text){
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      ta.remove();
      return !!ok;
    } catch (_) {
      return false;
    }
  }
  window.mfUnifiedBackup = {
    KEYS: UNIFIED_KEYS,
    EXCLUDED_SECRETS: EXCLUDED_SECRETS,
    fnv1aHex: fnv1aHex,
    canonicalJson: canonicalJson,
    buildPayload: buildPayload,
    downloadJson: downloadJson,
    copyText: copyText
  };
})();


/* إصلاح شامل لتنزيل ملفات JSON/CSV/ICS على Chrome أندرويد (يمنع Failed - Network error و 1 download failed) — v47 */
(function(){
  'use strict';
  if (window.__mfAndroidDlFixV47) return;
  window.__mfAndroidDlFixV47 = true;

  var isAndroid = /Android/i.test((navigator && navigator.userAgent) || '');
  if (!isAndroid || typeof HTMLAnchorElement === 'undefined') return;

  var origClick = HTMLAnchorElement.prototype.click;
  var blobMap = new Map();

  // Track every created Blob URL so we can convert to a clean data: URI synchronously on click
  if (window.URL && typeof URL.createObjectURL === 'function') {
    var origCreate = URL.createObjectURL.bind(URL);
    var origRevoke = URL.revokeObjectURL ? URL.revokeObjectURL.bind(URL) : null;
    URL.createObjectURL = function(obj){
      var u = origCreate(obj);
      try {
        if (obj && typeof Blob !== 'undefined' && obj instanceof Blob) {
          blobMap.set(u, obj);
          // Cap map size to prevent memory leaks
          if (blobMap.size > 25) {
            var firstKey = blobMap.keys().next().value;
            blobMap.delete(firstKey);
          }
        }
      } catch (_) {}
      return u;
    };
    if (origRevoke) {
      URL.revokeObjectURL = function(u){
        setTimeout(function(){
          try { blobMap.delete(u); } catch (_) {}
          try { origRevoke(u); } catch (_) {}
        }, 120000);
      };
    }
  }

  HTMLAnchorElement.prototype.click = function(){
    var a = this;
    try {
      var href = a.getAttribute('href') || a.href || '';
      var hasDl = a.hasAttribute('download');
      if (hasDl && typeof href === 'string' && href.indexOf('blob:') === 0 && !a.__mfConverted) {
        var blob = blobMap.get(href);
        if (blob && blob.size > 0 && blob.size < 1500000 && typeof FileReader !== 'undefined') {
          var fname = a.getAttribute('download') || 'backup.json';
          var reader = new FileReader();
          reader.onload = function(){
            try {
              var na = document.createElement('a');
              na.href = reader.result;
              na.download = fname;
              na.rel = 'noopener';
              na.style.display = 'none';
              na.__mfConverted = true;
              document.body.appendChild(na);
              origClick.call(na);
              setTimeout(function(){ try { na.remove(); } catch (_) {} }, 3000);
            } catch (_) {
              a.__mfConverted = true;
              origClick.call(a);
            }
          };
          reader.onerror = function(){
            a.__mfConverted = true;
            origClick.call(a);
          };
          reader.readAsDataURL(blob);
          return;
        }
      }
    } catch (_) {}
    return origClick.call(a);
  };
})();

/* === MF_UNIFIED_GEMINI_V4 === */
(function(){
  'use strict';
  if (window.mfGemini && window.mfGemini.__v === 4) return;

  var KEY_STORE   = 'mf_daily_ai_key_v1';
  var MODEL_STORE = 'mf_daily_ai_model_v1';
  var CACHE_STORE = 'mf_ai_page_cache_v1';
  var DAILY_LAST  = 'mf_daily_ai_last_v1';
  var DEFAULT_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-pro-preview', 'gemini-2.5-pro', 'gemini-3-flash-preview', 'gemini-2.5-flash'];
  var MAX_FILES = 5;
  var MAX_BIN_BYTES = 12 * 1024 * 1024;
  var MAX_TOTAL_BYTES = 18 * 1024 * 1024;
  var MAX_TEXT_CHARS = 60000;

  function safeGet(k){ try { return localStorage.getItem(k); } catch (_) { return null; } }
  function safeSet(k, v){ try { localStorage.setItem(k, v); return true; } catch (_) { return false; } }
  function safeJson(k){
    var raw = safeGet(k);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch (_) { return null; }
  }
  function esc(s){
    return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
    });
  }
  function num(v){ var n = Number(v); return Number.isFinite(n) ? n : 0; }
  function round2(v){ return Math.round(num(v) * 100) / 100; }
  function fmtBytes(b){
    b = num(b);
    if (b >= 1048576) return (b / 1048576).toFixed(1) + ' MB';
    if (b >= 1024) return Math.round(b / 1024) + ' KB';
    return Math.round(b) + ' B';
  }
  function richNums(s){
    return esc(s).replace(/(\d{4}-\d{2}(?:-\d{2})?)|([+-]?\d[\d,]*(?:\.\d+)?%)|([+-]?\d[\d,]*(?:\.\d+)?)/g, function(m){
      return '<bdi dir="ltr">' + m + '</bdi>';
    });
  }

  function getApiKey(){ return (safeGet(KEY_STORE) || '').trim(); }
  function getModel(){ var m = (safeGet(MODEL_STORE) || 'gemini-3.5-flash-lite').trim() || 'gemini-3.5-flash-lite'; if (m === 'gemini-3-pro-preview') { m = 'gemini-3.1-pro-preview'; safeSet(MODEL_STORE, m); } return m; }
  function getModelChain(){
    var chosen = getModel();
    var arr = [chosen].concat(DEFAULT_MODELS);
    return arr.map(function(v){ return v === 'gemini-3-pro-preview' ? 'gemini-3.1-pro-preview' : v; }).filter(function(v, i, a){ return v && a.indexOf(v) === i; });
  }
  function getCache(){ return safeJson(CACHE_STORE) || {}; }
  function setPageCache(pageId, payload){
    var c = getCache();
    c[pageId] = payload;
    safeSet(CACHE_STORE, JSON.stringify(c));
  }

  function buildSuiteSnapshot(extra){
    var wlt = safeJson('wlt1') || {};
    var bs  = safeJson('basira_egx_state_v1') || {};
    var flows = safeJson('u_flows_v1') || safeJson('mf_egx_flows_v1') || [];
    var journal = safeJson('mf_journal_v1') || [];
    var dailyLast = safeJson(DAILY_LAST) || null;
    var infAuto = safeJson('mf_inf_auto_v1') || null;
    var today = (window.mfTodayISO ? window.mfTodayISO() : new Date().toISOString().slice(0, 10));

    var usd = num(wlt.usd) > 0 ? num(wlt.usd) : null;
    var ozUsd = num(wlt.oz) > 0 ? num(wlt.oz) : null;
    var lastSnaps = Array.isArray(wlt.snaps) ? wlt.snaps.slice(-5) : [];
    var lastSnap = lastSnaps.length ? lastSnaps[lastSnaps.length - 1] : null;
    var comp = (lastSnap && lastSnap.comp) ? lastSnap.comp : {};
    var totalWealth = num(lastSnap && lastSnap.t);

    // Basira Holdings (deterministic)
    var holdings = Array.isArray(bs.holdings) ? bs.holdings : [];
    var eqTotal = 0;
    var holdingRows = holdings.map(function(h){
      var sh = num(h.shares != null ? h.shares : h.qty);
      var px = num(h.price != null ? h.price : h.curPrice);
      var avg = num(h.avgCost != null ? h.avgCost : h.avg);
      var val = sh * px;
      eqTotal += val;
      var pnlPct = (avg > 0 && px > 0) ? round2(((px - avg) / avg) * 100) : null;
      return {
        sym: String(h.sym || h.symbol || ''),
        shares: sh,
        price: round2(px),
        avgCost: round2(avg),
        value: Math.round(val),
        pnlPct: pnlPct
      };
    }).sort(function(a, b){ return b.value - a.value; });

    holdingRows.forEach(function(r){
      r.weightPct = eqTotal > 0 ? round2((r.value / eqTotal) * 100) : 0;
      r.overCap30 = r.weightPct > 30;
    });

    // EGX reconciliation against wlt1.man.sm
    var man = wlt.man || {};
    var wltManSm = num(man.sm);
    var egxDiffEgp = (eqTotal > 0 && wltManSm > 0) ? round2(Math.abs(eqTotal - wltManSm)) : null;
    var egxDiffPct = (egxDiffEgp != null && wltManSm > 0) ? round2((egxDiffEgp / wltManSm) * 100) : null;

    // Gold analysis
    var goldVal = num(comp.gold);
    var allocTargets = wlt.alloc || {};
    var goldTargetPct = allocTargets.Gold != null ? num(allocTargets.Gold) : null;
    var goldActualPct = (totalWealth > 0 && goldVal > 0) ? round2((goldVal / totalWealth) * 100) : null;
    var goldExcessEgp = (goldActualPct != null && goldTargetPct != null && totalWealth > 0)
      ? Math.round(goldVal - (totalWealth * goldTargetPct / 100))
      : null;
    var goldDrop15ImpactPct = goldActualPct != null ? round2(goldActualPct * 0.15) : null;

    // Certificate annualized compounded yield
    var cert = wlt.cert || {};
    var certRates = Array.isArray(cert.rates) ? cert.rates : [];
    var latestCertQ = certRates.length ? num(certRates[certRates.length - 1][1]) : 0;
    var certAnnPct = latestCertQ > 0 ? round2((Math.pow(1 + latestCertQ, 4) - 1) * 100) : null;

    // Crypto
    var cryptoUsdt = num(man.cr);
    var cryptoEgp = (cryptoUsdt > 0 && usd) ? Math.round(cryptoUsdt * usd) : Math.round(num(comp.crypto));

    // Cash, Zakat & Real Estate obligations
    var cashSum = num(comp.cash);
    if (!cashSum && Array.isArray(wlt.cash)) {
      cashSum = wlt.cash.reduce(function(s, row){ return s + num(Array.isArray(row) ? row[1] : (row && row.val)); }, 0);
    }
    var zk = wlt.zk || {};
    var zkBase = num(zk.last && zk.last.v) || num(zk.base) || totalWealth;
    var zkTotal = zkBase > 0 ? Math.round(zkBase * 0.025) : Math.round(num(bs.gold && bs.gold.zkRem));
    var zkPaid = num(zk.paid);
    var zkRemaining = Math.max(0, zkTotal - zkPaid);
    var dueDate = zk.due || wlt.due || '';
    var daysToDue = null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      daysToDue = Math.round((Date.parse(dueDate + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / 86400000);
    }

    var re = wlt.re || {};
    var reMo = num(re.mo);
    var re3m = Math.round(reMo * 3);
    var re12m = Math.round(reMo * 12);
    var reExtras = Array.isArray(re.x) ? re.x.slice(0, 6).map(function(x){
      return Array.isArray(x) ? { label: x[0], amountEgp: num(x[1]), paid: num(x[2]), due: x[3] } : x;
    }) : [];
    var total12mObligations = Math.round(zkRemaining + re12m);
    var cashCoverage12mPct = total12mObligations > 0 ? round2((cashSum / total12mObligations) * 100) : null;
    var trueFreeCashAfterZkAndRe3m = Math.max(0, Math.round(cashSum - zkRemaining - re3m));

    // Actual allocation vs target
    var actualAllocPct = {};
    if (totalWealth > 0) {
      var mapKeys = [['Gold','gold'],['Stocks','egx'],['Cert','cert'],['Crypto','crypto'],['Cash','cash'],['RE','re'],['Library','lib']];
      mapKeys.forEach(function(pair){
        actualAllocPct[pair[0]] = round2((num(comp[pair[1]]) / totalWealth) * 100);
      });
    }

    var latestFlow = Array.isArray(flows) && flows.length ? flows[flows.length - 1] : null;
    var jPending = Array.isArray(journal) ? journal.filter(function(x){ return !x.evaluated && x.status !== 'evaluated'; }).length : 0;

    return {
      today: today,
      usdEgp: usd,
      goldOzUsd: ozUsd,
      totalWealthEgp: Math.round(totalWealth),
      macroRegime: (wlt.allocAuto && wlt.allocAuto.regime) || null,
      inflationAuto: infAuto,
      allocationActualPct: actualAllocPct,
      allocationTargetPct: allocTargets,
      goldAnalysis: {
        valueEgp: Math.round(goldVal),
        actualPct: goldActualPct,
        targetPct: goldTargetPct,
        excessOrDeficitEgp: goldExcessEgp,
        drop15PctImpactOnWealthPct: goldDrop15ImpactPct
      },
      stocksAndReconciliation: {
        basiraHoldingsCount: holdingRows.length,
        basiraEquityTotalEgp: Math.round(eqTotal),
        wltManSmEgp: Math.round(wltManSm),
        reconciliationDiffEgp: egxDiffEgp,
        reconciliationDiffPct: egxDiffPct,
        capsBreached30Pct: holdingRows.filter(function(r){ return r.overCap30; }).map(function(r){ return r.sym + ' (' + r.weightPct + '%)'; }),
        topHoldings: holdingRows.slice(0, 10)
      },
      certificate: {
        principalEgp: Math.round(num(cert.p)),
        currentValueEgp: Math.round(num(comp.cert)),
        latestQuarterlyRatePct: latestCertQ > 0 ? round2(latestCertQ * 100) : null,
        annualizedCompoundedPct: certAnnPct
      },
      crypto: {
        usdtBalance: round2(cryptoUsdt),
        currentValueEgp: cryptoEgp
      },
      liquidityAndObligations: {
        cashTotalEgp: Math.round(cashSum),
        zakatBaseEgp: Math.round(zkBase),
        zakatTotalEgp: zkTotal,
        zakatPaidEgp: Math.round(zkPaid),
        zakatRemainingEgp: zkRemaining,
        zakatDueDate: dueDate || null,
        daysToZakatDue: daysToDue,
        reMonthlyEgp: Math.round(reMo),
        reReserve3mEgp: re3m,
        reAnnual12mEgp: re12m,
        reUpcomingExtras: reExtras,
        total12mObligationsEgp: total12mObligations,
        cashCoverage12mPct: cashCoverage12mPct,
        trueFreeCashAfterZkAndRe3mEgp: trueFreeCashAfterZkAndRe3m
      },
      recentWealthSnaps: lastSnaps,
      basiraAlertsCount: Array.isArray(bs.alerts) ? bs.alerts.length : 0,
      basiraAlerts: Array.isArray(bs.alerts) ? bs.alerts.slice(0, 8) : [],
      egxFlowsSessions: Array.isArray(flows) ? flows.length : 0,
      latestEgxFlow: latestFlow,
      journalTotal: Array.isArray(journal) ? journal.length : 0,
      journalPendingReview: jPending,
      latestDailyAiVerdict: dailyLast && dailyLast.structured ? {
        executiveVerdict: dailyLast.structured.executiveVerdict || '',
        cautionNote: dailyLast.structured.cautionNote || ''
      } : null,
      pageContext: extra || {}
    };
  }

  function buildSystemPrompt(pageLabel, focusPrompt, hasFiles, customQuestion){
    var lines = [
      'أنت كبير المحللين الماليين ومستشار إدارة الثروة والمخاطر في منظومة (محفظتي + بصيرة + اليومي).',
      'الصفحة الحالية: ' + pageLabel + '.',
      'المهمة الأساسية: ' + (focusPrompt || 'تقديم تحليل مالي عميق وقرارات وتوصيات وتنبيهات رقمية دقيقة وقابلة للتنفيذ فوراً.'),
      'قواعد الدقة والاحترافية الإلزامية:',
      '1) اعتمد حصراً على الأرقام الموجودة في JSON المنظومة والملفات المرفقة. ممنوع اختراع أو تقريب غير مبرر لأي سعر أو نسبة أو تاريخ أو رصيد.',
      '2) إذا غاب رقم لازم لحكم معين، اذكر صراحةً أنه غير متاح واضبط الموثوقية على (متوسطة) أو (منخفضة).',
      '3) اذكر في كل قرار: الإجراء المحدد، الرقم الدقيق (ج.م أو USD أو % أو عدد أسهم أو أيام)، والأثر المباشر على المخاطر والسيولة.',
      '4) التزم بسقف تركز السهم الواحد (30%) وأولوية الالتزامات القريبة (الزكاة المتبقية + احتياطي 3 أشهر عقار) قبل أي تعزيز هجومي.',
      '5) اربط الأبعاد المالية عند توافرها: وزن الذهب ومخاطر الهبوط، عائد الأسهم مقابل الشهادة المركّب، تغطية سيولة 12 شهراً، فرق مطابقة البورصة، الكريبتو، والنظام الاقتصادي.',
      '6) اكتب بلغة عربية تنفيذية مهنية مباشرة ومختصرة بدون مقدمات أو حشو.'
    ];
    if (hasFiles) {
      lines.push('7) لديك ملفات مرفقة (PDF/صور/CSV/JSON/نصوص): استخرج الأرقام والتواريخ والبنود الفعلية من كل ملف بدقة، قارنها بأرقام المحفظة الحية إن كانت ذات صلة، ولخّص نتائج كل ملف في حقل fileFindings.');
    }
    if (customQuestion) {
      lines.push('8) سؤال المستخدم المباشر ذو الأولوية القصوى: ' + customQuestion);
    }
    return lines.join('\n');
  }

  function isTextExt(name){
    return /\.(csv|tsv|txt|md|json|xml|html|htm|js|mjs|css|log|yml|yaml|sql|ini|conf)$/i.test(name || '');
  }
  function isBinaryOfficeExt(name){
    return /\.(xlsx|xls|xlsm|docx|doc|pptx|ppt)$/i.test(name || '');
  }
  function fileIcon(att){
    if (att.kind === 'image') return '🖼️';
    if (att.kind === 'pdf') return '📕';
    if (/\.json$/i.test(att.name)) return '🧾';
    if (/\.(csv|tsv)$/i.test(att.name)) return '📊';
    return '📄';
  }
  function summarizeBackupJson(raw){
    try {
      var obj = JSON.parse(raw);
      if (obj && obj.data && (obj.app || obj.schemaVersion || obj.checksum)) {
        var d = obj.data;
        var summary = {
          fileType: 'mahfazati_basira_backup',
          app: obj.app || '',
          version: obj.version || '',
          exportedAt: obj.exportedAt || '',
          keysCount: obj.keysCount || Object.keys(d).length,
          checksum: obj.checksum || '',
          excludedSecrets: obj.excludedSecrets || []
        };
        if (d.wlt1) {
          var w = typeof d.wlt1 === 'string' ? JSON.parse(d.wlt1) : d.wlt1;
          summary.wlt1Summary = {
            usd: w.usd, oz: w.oz, due: w.due,
            txCount: Array.isArray(w.tx) ? w.tx.length : 0,
            snapsLast: Array.isArray(w.snaps) && w.snaps.length ? w.snaps[w.snaps.length - 1] : null,
            alloc: w.alloc || null,
            zk: w.zk || null,
            re: w.re || null,
            man: w.man || null,
            cert: w.cert ? { p: w.cert.p, c: w.cert.c, latestRate: Array.isArray(w.cert.rates) ? w.cert.rates[w.cert.rates.length - 1] : null } : null,
            regime: w.allocAuto && w.allocAuto.regime || null
          };
        }
        if (d.basira_egx_state_v1) {
          var b = typeof d.basira_egx_state_v1 === 'string' ? JSON.parse(d.basira_egx_state_v1) : d.basira_egx_state_v1;
          summary.basiraSummary = {
            holdingsCount: Array.isArray(b.holdings) ? b.holdings.length : 0,
            holdings: Array.isArray(b.holdings) ? b.holdings.slice(0, 15) : [],
            capital: b.capital,
            updatedAt: b.updatedAt
          };
        }
        return JSON.stringify(summary, null, 0);
      }
    } catch (_) {}
    return raw.length > MAX_TEXT_CHARS ? (raw.slice(0, MAX_TEXT_CHARS) + '\n... [تم الاقتصار عند ' + MAX_TEXT_CHARS + ' حرف]') : raw;
  }

  function readFileAttachment(file){
    return new Promise(function(resolve, reject){
      var name = file.name || 'file';
      var mime = file.type || '';
      if (isBinaryOfficeExt(name)) {
        return reject(new Error('الملف "' + name + '" بصيغة Office ثنائية. احفظه بصيغة CSV أو PDF لقراءة دقيقة 100% داخل المحلل.'));
      }
      if (mime.indexOf('image/') === 0 || /\.(png|jpe?g|webp|gif)$/i.test(name)) {
        if (file.size > MAX_BIN_BYTES) return reject(new Error('الصورة "' + name + '" أكبر من 12MB.'));
        var rImg = new FileReader();
        rImg.onload = function(){
          var res = String(rImg.result || '');
          var b64 = res.indexOf(',') >= 0 ? res.split(',')[1] : res;
          var m = mime || (/\.png$/i.test(name) ? 'image/png' : /\.webp$/i.test(name) ? 'image/webp' : /\.gif$/i.test(name) ? 'image/gif' : 'image/jpeg');
          resolve({ kind: 'image', name: name, size: file.size, mimeType: m, data: b64 });
        };
        rImg.onerror = function(){ reject(new Error('تعذر قراءة الصورة: ' + name)); };
        rImg.readAsDataURL(file);
        return;
      }
      if (mime === 'application/pdf' || /\.pdf$/i.test(name)) {
        if (file.size > MAX_BIN_BYTES) return reject(new Error('ملف PDF "' + name + '" أكبر من 12MB.'));
        var rPdf = new FileReader();
        rPdf.onload = function(){
          var res = String(rPdf.result || '');
          var b64 = res.indexOf(',') >= 0 ? res.split(',')[1] : res;
          resolve({ kind: 'pdf', name: name, size: file.size, mimeType: 'application/pdf', data: b64 });
        };
        rPdf.onerror = function(){ reject(new Error('تعذر قراءة PDF: ' + name)); };
        rPdf.readAsDataURL(file);
        return;
      }
      if (isTextExt(name) || mime.indexOf('text/') === 0 || mime === 'application/json') {
        var rTxt = new FileReader();
        rTxt.onload = function(){
          var txt = String(rTxt.result || '');
          if (/\.json$/i.test(name) || mime === 'application/json') {
            txt = summarizeBackupJson(txt);
          } else if (txt.length > MAX_TEXT_CHARS) {
            txt = txt.slice(0, MAX_TEXT_CHARS) + '\n... [تم الاقتصار عند ' + MAX_TEXT_CHARS + ' حرف]';
          }
          resolve({ kind: 'text', name: name, size: file.size, mimeType: mime || 'text/plain', text: txt });
        };
        rTxt.onerror = function(){ reject(new Error('تعذر قراءة الملف النصي: ' + name)); };
        rTxt.readAsText(file, 'utf-8');
        return;
      }
      reject(new Error('صيغة "' + name + '" غير مدعومة مباشرة. استخدم PDF أو صورة أو JSON أو CSV أو TXT/MD.'));
    });
  }

  async function callStructured(opts){
    var key = getApiKey();
    if (!key) {
      var noKey = new Error('لم يتم حفظ مفتاح Gemini بعد. افتح صفحة اليومي ← المحلل المالي الذكي الشامل لحفظه مرة واحدة وسيتفعل في كل الصفحات تلقائياً.');
      noKey.code = 'NO_KEY';
      throw noKey;
    }
    var attachments = Array.isArray(opts.attachments) ? opts.attachments : [];
    var customQuestion = String(opts.customQuestion || '').trim();
    var snapshot = buildSuiteSnapshot(opts.extraContext || {});
    var sysText = buildSystemPrompt(opts.pageLabel || opts.pageId || 'المنظومة', opts.focusPrompt || '', attachments.length > 0, customQuestion);

    var parts = [{ text: 'بيانات المنظومة الحية (JSON):\n' + JSON.stringify(snapshot) }];
    if (customQuestion) {
      parts.push({ text: 'سؤال المستخدم المالي المباشر:\n' + customQuestion });
    }
    attachments.forEach(function(att, idx){
      if (att.kind === 'image' || att.kind === 'pdf') {
        parts.push({ text: 'ملف مرفق #' + (idx + 1) + ': ' + att.name + ' (' + fmtBytes(att.size) + ')' });
        parts.push({ inlineData: { mimeType: att.mimeType, data: att.data } });
      } else if (att.kind === 'text') {
        parts.push({ text: 'محتوى الملف المرفق #' + (idx + 1) + ' (' + att.name + '، ' + fmtBytes(att.size) + '):\n' + att.text });
      }
    });

    var schema = {
      type: 'OBJECT',
      required: ['verdict', 'confidence', 'topDecisions', 'alerts', 'nextAction'],
      properties: {
        verdict: { type: 'STRING', description: 'حكم مالي تنفيذي حاسم من 2 إلى 4 جمل يربط الأرقام الحقيقية وأي ملفات مرفقة مباشرة.' },
        confidence: { type: 'STRING', enum: ['عالية', 'متوسطة', 'منخفضة'] },
        fileFindings: {
          type: 'ARRAY',
          description: 'نتائج التحليل المستخرجة من كل ملف مرفق (إن وُجدت ملفات مرفقة).',
          items: {
            type: 'OBJECT',
            required: ['file', 'finding'],
            properties: {
              file: { type: 'STRING' },
              finding: { type: 'STRING' }
            }
          }
        },
        topDecisions: {
          type: 'ARRAY',
          description: 'من 3 إلى 5 قرارات وتوصيات مرتبة حسب الأولوية القصوى.',
          items: {
            type: 'OBJECT',
            required: ['priority', 'action', 'exactNumbers', 'rationale'],
            properties: {
              priority: { type: 'STRING', enum: ['عاجل الآن', 'مهم', 'مراقبة'] },
              action: { type: 'STRING' },
              exactNumbers: { type: 'STRING' },
              rationale: { type: 'STRING' }
            }
          }
        },
        alerts: {
          type: 'ARRAY',
          description: 'من 1 إلى 4 تنبيهات مخاطر أو فرص دقيقة.',
          items: {
            type: 'OBJECT',
            required: ['severity', 'title', 'trigger'],
            properties: {
              severity: { type: 'STRING', enum: ['عاجل', 'مهم', 'مراقبة'] },
              title: { type: 'STRING' },
              trigger: { type: 'STRING' }
            }
          }
        },
        nextAction: { type: 'STRING', description: 'أفضل خطوة عملية واحدة تالية للبدء الآن.' }
      }
    };

    var chain = getModelChain();
    var lastErr = null;
    for (var i = 0; i < chain.length; i++) {
      var modelName = chain[i];
      try {
        var res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(modelName) + ':generateContent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: sysText }] },
            contents: [{ parts: parts }],
            generationConfig: {
              temperature: 0,
              maxOutputTokens: 4096,
              responseMimeType: 'application/json',
              responseSchema: schema
            }
          })
        });
        var json = await res.json();
        if (!res.ok) {
          var err = new Error((json && json.error && json.error.message) || ('HTTP ' + res.status));
          err.status = res.status;
          if (res.status === 401 || res.status === 403) throw err;
          lastErr = err;
          continue;
        }
        var raw = ((json && json.candidates && json.candidates[0] && json.candidates[0].content && json.candidates[0].content.parts) || [])
          .map(function(p){ return p.text || ''; }).join('').trim();
        if (!raw) { lastErr = new Error('رد فارغ من النموذج'); continue; }
        var data = JSON.parse(raw);
        var record = {
          pageId: opts.pageId || 'suite',
          model: modelName,
          ts: new Date().toISOString(),
          filesAnalyzed: attachments.map(function(a){ return a.name; }),
          customQuestion: customQuestion,
          data: data
        };
        setPageCache(record.pageId, record);
        return record;
      } catch (e) {
        if (e && (e.status === 401 || e.status === 403)) throw e;
        lastErr = e;
      }
    }
    throw lastErr || new Error('تعذر الاتصال بـ Gemini حالياً');
  }

  function injectStyles(){
    if (document.getElementById('mf-gemini-css')) return;
    var st = document.createElement('style');
    st.id = 'mf-gemini-css';
    st.textContent = [
      '.mfg-card{margin:14px 0;padding:14px;border-radius:18px;background:rgba(10,20,38,.9);border:1px solid rgba(56,189,248,.3);box-shadow:0 12px 30px rgba(0,0,0,.28);color:#e6eef9;font-family:inherit;direction:rtl;text-align:right;min-width:0;max-width:100%;box-sizing:border-box;overflow:hidden}',
      ':root[data-theme="light"] .mfg-card,body.light-mode .mfg-card{background:#f8fbff;border-color:rgba(14,116,144,.25);color:#0f172a;box-shadow:0 8px 20px rgba(15,23,42,.08)}',
      '.mfg-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px}',
      '.mfg-title{font-weight:800;font-size:14px;display:flex;align-items:center;gap:6px;min-width:0}',
      '.mfg-badge{font-size:11px;font-weight:700;padding:3px 9px;border-radius:999px;background:rgba(16,185,129,.16);color:#34d399;border:1px solid rgba(16,185,129,.35);white-space:nowrap}',
      '.mfg-badge.warn{background:rgba(245,158,11,.16);color:#fbbf24;border-color:rgba(245,158,11,.35)}',
      '.mfg-sub{font-size:12px;opacity:.82;margin:0 0 10px;line-height:1.55}',
      '.mfg-q{width:100%;box-sizing:border-box;min-height:72px;max-height:140px;line-height:1.5;resize:vertical;border-radius:12px;border:1px solid rgba(148,163,184,.28);background:rgba(15,23,42,.55);color:inherit;padding:9px 11px;font-size:12.5px;font-family:inherit;margin-bottom:8px;outline:none}',
      '.mfg-q:focus{border-color:#22d3ee}',
      ':root[data-theme="light"] .mfg-q,body.light-mode .mfg-q{background:#ffffff;border-color:rgba(15,23,42,.16)}',
      '.mfg-files{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}',
      '.mfg-chip{display:inline-flex;align-items:center;gap:5px;max-width:100%;padding:4px 9px;border-radius:999px;font-size:11.5px;background:rgba(56,189,248,.14);border:1px solid rgba(56,189,248,.32);color:#bae6fd}',
      ':root[data-theme="light"] .mfg-chip,body.light-mode .mfg-chip{background:#e0f2fe;border-color:rgba(2,132,199,.3);color:#0369a1}',
      '.mfg-chip-x{appearance:none;border:0;background:transparent;color:inherit;font-weight:900;cursor:pointer;padding:0 2px;font-size:13px;line-height:1}',
      '.mfg-file-note{font-size:11px;opacity:.75;margin:0 0 8px;line-height:1.45}',
      '.mfg-actions{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px}',
      '.mfg-btn{appearance:none;border:0;border-radius:12px;padding:9px 13px;font-size:12.5px;font-weight:700;cursor:pointer;font-family:inherit;display:inline-flex;align-items:center;gap:6px;transition:transform .12s,opacity .15s}',
      '.mfg-btn:active{transform:scale(.98)}',
      '.mfg-btn.primary{background:linear-gradient(135deg,#22d3ee,#0ea5e9);color:#04121f;flex:1 1 170px;justify-content:center}',
      '.mfg-btn.ghost{background:rgba(148,163,184,.14);color:inherit;border:1px solid rgba(148,163,184,.28)}',
      '.mfg-btn:disabled{opacity:.6;cursor:wait}',
      '.mfg-body{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;margin-top:8px}',
      '.mfg-box{padding:11px 12px;border-radius:13px;background:rgba(15,23,42,.55);border:1px solid rgba(148,163,184,.18);min-width:0;overflow-wrap:anywhere;line-height:1.6;font-size:12.5px}',
      ':root[data-theme="light"] .mfg-box,body.light-mode .mfg-box{background:#ffffff;border-color:rgba(15,23,42,.1)}',
      '.mfg-box.urg{border-right:3px solid #f43f5e}',
      '.mfg-box.imp{border-right:3px solid #f59e0b}',
      '.mfg-box.mon{border-right:3px solid #38bdf8}',
      '.mfg-box.file{border-right:3px solid #14b8a6}',
      '.mfg-pill{display:inline-block;font-size:10.5px;font-weight:700;padding:2px 8px;border-radius:999px;margin-bottom:4px;background:rgba(56,189,248,.16);color:#7dd3fc}',
      '.mfg-pill.urg{background:rgba(244,63,94,.18);color:#fda4af}',
      '.mfg-pill.imp{background:rgba(245,158,11,.18);color:#fcd34d}',
      ':root[data-theme="light"] .mfg-pill.urg,body.light-mode .mfg-pill.urg{color:#be123c}',
      ':root[data-theme="light"] .mfg-pill.imp,body.light-mode .mfg-pill.imp{color:#b45309}',
      ':root[data-theme="light"] .mfg-pill,body.light-mode .mfg-pill{color:#0369a1}',
      '.mfg-meta{font-size:11px;opacity:.7;display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;margin-bottom:6px}',
      '.mfg-sec-h{font-size:12px;font-weight:800;margin:4px 0 2px;opacity:.92}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function renderRecord(box, record){
    if (!record || !record.data) { box.innerHTML = ''; return; }
    var d = record.data;
    var confCls = d.confidence === 'عالية' ? '' : 'warn';
    var tsTxt = '';
    try { tsTxt = new Date(record.ts).toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' }); } catch (_) {}
    var html = [];
    html.push('<div class="mfg-box">');
    html.push('<div class="mfg-meta"><span class="mfg-badge ' + confCls + '">موثوقية: ' + esc(d.confidence || 'متوسطة') + '</span><bdi dir="ltr">' + esc(record.model || '') + (tsTxt ? ' · ' + esc(tsTxt) : '') + '</bdi></div>');
    if (Array.isArray(record.filesAnalyzed) && record.filesAnalyzed.length) {
      html.push('<div style="font-size:11px;opacity:.78;margin-bottom:6px">📎 ملفات مُحلَّلة: ' + esc(record.filesAnalyzed.join('، ')) + '</div>');
    }
    html.push('<div>' + richNums(d.verdict || '') + '</div>');
    html.push('</div>');

    if (Array.isArray(d.fileFindings) && d.fileFindings.length) {
      html.push('<div class="mfg-sec-h">📂 خلاصة قراءة الملفات المرفقة</div>');
      d.fileFindings.forEach(function(ff){
        html.push('<div class="mfg-box file">');
        html.push('<strong>' + esc(ff.file || 'ملف') + '</strong>');
        html.push('<div style="opacity:.9">' + richNums(ff.finding || '') + '</div>');
        html.push('</div>');
      });
    }

    if (Array.isArray(d.topDecisions) && d.topDecisions.length) {
      html.push('<div class="mfg-sec-h">⚡ القرارات والتوصيات المرتبة بالأولوية</div>');
      d.topDecisions.forEach(function(it, idx){
        var p = String(it.priority || '');
        var cls = /عاجل/.test(p) ? 'urg' : /مهم/.test(p) ? 'imp' : 'mon';
        html.push('<div class="mfg-box ' + cls + '">');
        html.push('<span class="mfg-pill ' + cls + '">' + esc(p) + '</span>');
        html.push('<div><strong>' + (idx + 1) + '. ' + richNums(it.action || '') + '</strong></div>');
        if (it.exactNumbers) html.push('<div style="opacity:.92"><strong>الأرقام:</strong> ' + richNums(it.exactNumbers) + '</div>');
        if (it.rationale) html.push('<div style="opacity:.82">' + richNums(it.rationale) + '</div>');
        html.push('</div>');
      });
    }

    if (Array.isArray(d.alerts) && d.alerts.length) {
      html.push('<div class="mfg-sec-h">🚨 تنبيهات المخاطر والفرص</div>');
      d.alerts.forEach(function(al){
        var sev = String(al.severity || '');
        var cls = /عاجل/.test(sev) ? 'urg' : /مهم/.test(sev) ? 'imp' : 'mon';
        html.push('<div class="mfg-box ' + cls + '">');
        html.push('<span class="mfg-pill ' + cls + '">' + esc(sev) + '</span> ');
        html.push('<strong>' + richNums(al.title || '') + '</strong>');
        if (al.trigger) html.push('<div style="opacity:.85">' + richNums(al.trigger) + '</div>');
        html.push('</div>');
      });
    }

    if (d.nextAction) {
      html.push('<div class="mfg-box mon"><strong>🎯 الخطوة التالية الأدق:</strong> ' + richNums(d.nextAction) + '</div>');
    }
    box.innerHTML = html.join('');
  }

  function recordToText(pageLabel, record){
    if (!record || !record.data) return '';
    var d = record.data;
    var lines = ['🤖 تحليل Gemini المالي الذكي — ' + pageLabel + ' (' + (record.model || '') + ')'];
    lines.push('الموثوقية: ' + (d.confidence || ''));
    if (Array.isArray(record.filesAnalyzed) && record.filesAnalyzed.length) {
      lines.push('الملفات المُحلَّلة: ' + record.filesAnalyzed.join('، '));
    }
    lines.push('\nالخلاصة:\n' + (d.verdict || ''));
    if (Array.isArray(d.fileFindings) && d.fileFindings.length) {
      lines.push('\nنتائج الملفات:');
      d.fileFindings.forEach(function(ff){ lines.push('- ' + ff.file + ': ' + ff.finding); });
    }
    if (Array.isArray(d.topDecisions) && d.topDecisions.length) {
      lines.push('\nالقرارات والتوصيات:');
      d.topDecisions.forEach(function(it, i){
        lines.push((i + 1) + '. [' + it.priority + '] ' + it.action + ' | الأرقام: ' + it.exactNumbers + ' | ' + it.rationale);
      });
    }
    if (Array.isArray(d.alerts) && d.alerts.length) {
      lines.push('\nالتنبيهات:');
      d.alerts.forEach(function(al){
        lines.push('- [' + al.severity + '] ' + al.title + ': ' + al.trigger);
      });
    }
    if (d.nextAction) lines.push('\nالخطوة التالية: ' + d.nextAction);
    return lines.join('\n');
  }

  function mountPanel(opts){
    if (!opts || !opts.pageId) return null;
    if (document.getElementById('mfGeminiCard-' + opts.pageId)) return document.getElementById('mfGeminiCard-' + opts.pageId);
    injectStyles();

    var card = document.createElement('section');
    card.className = 'mfg-card';
    card.id = 'mfGeminiCard-' + opts.pageId;
    var hasKey = !!getApiKey();
    var dailyHref = opts.dailyHref || './daily.html#secAi';

    card.innerHTML = [
      '<div class="mfg-head">',
        '<div class="mfg-title">🤖 ' + esc(opts.title || 'المحلل المالي الذكي (Gemini)') + '</div>',
        '<span class="mfg-badge ' + (hasKey ? '' : 'warn') + '" data-mfg-status>' + (hasKey ? 'Gemini تلقائي ✓' : 'مفتاح Gemini غير مربوط') + '</span>',
      '</div>',
      '<p class="mfg-sub">' + esc(opts.subtitle || 'يحلل جميع مؤشراتك المالية (الذهب، الأسهم، الشهادات، الكريبتو، السيولة، الزكاة، العقار، المطابقة) ويدعم إرفاق وتحليل الملفات مباشرة.') + '</p>',
      '<textarea class="mfg-q" data-mfg-q placeholder="سؤال مالي مخصص (اختياري): مثل حلّل كشف الحساب أو قارن هذا الملف بمحفظتي أو احسب أثر صفقة..."></textarea>',
      '<input type="file" multiple data-mfg-file style="display:none" accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.json,.csv,.tsv,.txt,.md,.xml,.html,.htm,.js,.css,.log,.yml,.yaml,.sql" />',
      '<div class="mfg-files" data-mfg-chips></div>',
      '<p class="mfg-file-note">يدعم: PDF، الصور (JPG/PNG/WEBP)، JSON، CSV، TSV، TXT، MD، HTML/XML/LOG (حتى 5 ملفات • لتحليل Excel احفظه كـ CSV أو PDF).</p>',
      '<div class="mfg-actions">',
        '<button type="button" class="mfg-btn primary" data-mfg-run>✨ تحليل مالي وملفات الآن</button>',
        '<button type="button" class="mfg-btn ghost" data-mfg-attach>📎 إرفاق ملف</button>',
        '<button type="button" class="mfg-btn ghost" data-mfg-copy>📋 نسخ</button>',
        (hasKey ? '' : '<a class="mfg-btn ghost" style="text-decoration:none" href="' + esc(dailyHref) + '">🔑 ربط المفتاح</a>'),
      '</div>',
      '<div class="mfg-body" data-mfg-out></div>'
    ].join('');

    var target = opts.targetSelector ? document.querySelector(opts.targetSelector) : null;
    if (target) {
      if (opts.position === 'before') target.parentNode.insertBefore(card, target);
      else if (opts.position === 'after') target.parentNode.insertBefore(card, target.nextSibling);
      else target.appendChild(card);
    } else {
      var host = document.querySelector('main') || document.body;
      host.appendChild(card);
    }

    var outEl = card.querySelector('[data-mfg-out]');
    var runBtn = card.querySelector('[data-mfg-run]');
    var attachBtn = card.querySelector('[data-mfg-attach]');
    var fileInput = card.querySelector('[data-mfg-file]');
    var chipsEl = card.querySelector('[data-mfg-chips]');
    var qInput = card.querySelector('[data-mfg-q]');
    var copyBtn = card.querySelector('[data-mfg-copy]');
    var badgeEl = card.querySelector('[data-mfg-status]');
    var attached = [];
    var lastRec = getCache()[opts.pageId] || null;
    if (lastRec) renderRecord(outEl, lastRec);

    function renderChips(){
      chipsEl.innerHTML = attached.map(function(att, idx){
        return '<span class="mfg-chip">' + fileIcon(att) + ' <span>' + esc(att.name) + ' (' + fmtBytes(att.size) + ')</span><button type="button" class="mfg-chip-x" data-rm="' + idx + '" aria-label="إزالة الملف">×</button></span>';
      }).join('');
      Array.prototype.forEach.call(chipsEl.querySelectorAll('[data-rm]'), function(btn){
        btn.addEventListener('click', function(){
          var i = Number(btn.getAttribute('data-rm'));
          if (!Number.isNaN(i)) { attached.splice(i, 1); renderChips(); }
        });
      });
    }

    attachBtn.addEventListener('click', function(){ fileInput.click(); });
    fileInput.addEventListener('change', async function(){
      var list = Array.prototype.slice.call(fileInput.files || []);
      fileInput.value = '';
      if (!list.length) return;
      var totalSize = attached.reduce(function(s, a){ return s + num(a.size); }, 0);
      var errs = [];
      for (var i = 0; i < list.length; i++) {
        if (attached.length >= MAX_FILES) { errs.push('الحد الأقصى ' + MAX_FILES + ' ملفات في التحليل الواحد.'); break; }
        var f = list[i];
        if (totalSize + num(f.size) > MAX_TOTAL_BYTES) { errs.push('تجاوزت الحجم الإجمالي المسموح (18MB).'); break; }
        try {
          var parsed = await readFileAttachment(f);
          attached.push(parsed);
          totalSize += num(f.size);
        } catch (err) {
          errs.push((err && err.message) || ('تعذر إرفاق: ' + f.name));
        }
      }
      renderChips();
      if (errs.length) {
        outEl.innerHTML = '<div class="mfg-box imp">' + errs.map(esc).join('<br>') + '</div>';
      }
    });

    runBtn.addEventListener('click', async function(){
      var keyNow = getApiKey();
      badgeEl.className = 'mfg-badge ' + (keyNow ? '' : 'warn');
      badgeEl.textContent = keyNow ? 'Gemini تلقائي ✓' : 'مفتاح Gemini غير مربوط';
      runBtn.disabled = true;
      var oldTxt = runBtn.textContent;
      runBtn.textContent = attached.length ? '⏳ جارٍ تحليل البيانات والملفات...' : '⏳ جارٍ التحليل المالي الرقمي...';
      try {
        var extra = (typeof opts.buildExtraContext === 'function') ? (opts.buildExtraContext() || {}) : {};
        var rec = await callStructured({
          pageId: opts.pageId,
          pageLabel: opts.pageLabel || opts.title || opts.pageId,
          focusPrompt: opts.focusPrompt || '',
          customQuestion: qInput ? qInput.value : '',
          attachments: attached.slice(),
          extraContext: extra
        });
        lastRec = rec;
        renderRecord(outEl, rec);
      } catch (e) {
        outEl.innerHTML = '<div class="mfg-box urg">' + esc((e && e.message) || 'تعذر تشغيل التحليل حالياً') + '</div>';
      } finally {
        runBtn.disabled = false;
        runBtn.textContent = oldTxt;
      }
    });

    copyBtn.addEventListener('click', async function(){
      var txt = recordToText(opts.pageLabel || opts.title || opts.pageId, lastRec);
      if (!txt) { copyBtn.textContent = 'لا يوجد تحليل بعد'; setTimeout(function(){ copyBtn.textContent = '📋 نسخ'; }, 1600); return; }
      try {
        await navigator.clipboard.writeText(txt);
        copyBtn.textContent = '✓ تم النسخ';
      } catch (_) {
        copyBtn.textContent = 'انسخ يدوياً';
      }
      setTimeout(function(){ copyBtn.textContent = '📋 نسخ'; }, 1800);
    });

    return card;
  }


  /* === MF_INLINE_AI_BRIDGE_V3 === */
  var INLINE_CACHE_KEY = 'mf_ai_inline_cache_v1';
  var INLINE_PATTERNS = [
    'معنى هذه الأرقام',
    'التوصيات العملية بناءً على التدفقات',
    'خلاصة آخر',
    'ملخص الذكاء الاصطناعي التنفيذي',
    'قرار الذهب',
    'مساعد خفض التركّز',
    'مُوزّع السيولة الذكي',
    'مُختبر القرار الكمي',
    'الخلاصة التنفيذية',
    'توصيات إعادة التوازن',
    'التنبيهات والتوصيات'
  ];

  function getInlineCache(){ return safeJson(INLINE_CACHE_KEY) || {}; }
  function setInlineCache(k, v){
    var c = getInlineCache();
    c[k] = v;
    safeSet(INLINE_CACHE_KEY, JSON.stringify(c));
  }

  function injectInlineCss(){
    if (document.getElementById('mf-gemini-inl-css')) return;
    var st = document.createElement('style');
    st.id = 'mf-gemini-inl-css';
    st.textContent = ".mfg-inl-wrap{margin-top:10px;padding-top:9px;border-top:1px dashed rgba(56,189,248,.28);direction:rtl;text-align:right}\n.mfg-inl-row{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}\n.mfg-inl-btn{appearance:none;border:1px solid rgba(34,211,238,.45);background:linear-gradient(135deg,rgba(14,165,233,.22),rgba(20,184,166,.22));color:#7dd3fc;border-radius:999px;padding:5px 12px;font-size:11.5px;font-weight:800;cursor:pointer;font-family:inherit;display:inline-flex;align-items:center;gap:5px;transition:transform .12s,opacity .15s}\n:root[data-theme=\"light\"] .mfg-inl-btn,body.light-mode .mfg-inl-btn{background:linear-gradient(135deg,#e0f2fe,#ccfbf1);border-color:rgba(2,132,199,.35);color:#0369a1}\n.mfg-inl-btn:active{transform:scale(.97)}\n.mfg-inl-btn:disabled{opacity:.6;cursor:wait}\n.mfg-inl-tag{font-size:10px;opacity:.7;font-weight:600}\n.mfg-inl-out{margin-top:8px;padding:10px 11px;border-radius:12px;background:rgba(15,23,42,.62);border:1px solid rgba(34,211,238,.26);font-size:12px;line-height:1.58;overflow-wrap:anywhere}\n:root[data-theme=\"light\"] .mfg-inl-out,body.light-mode .mfg-inl-out{background:#f0f9ff;border-color:rgba(2,132,199,.25);color:#0f172a}\n.mfg-inl-out div+div{margin-top:5px}";
    document.head.appendChild(st);
  }

  async function askInline(cardTitle, cardText){
    var key = getApiKey();
    if (!key) {
      var e0 = new Error('احفظ مفتاح Gemini أولاً من صفحة اليومي ← المحلل المالي الذكي الشامل ليعمل تلقائياً داخل كل التوصيات.');
      e0.code = 'NO_KEY';
      throw e0;
    }
    var snapshot = buildSuiteSnapshot({ inlineCardTitle: cardTitle });
    var sys = [
      'أنت كبير المحللين الماليين ومستشار إدارة المخاطر في منظومة (محفظتي + بصيرة + اليومي).',
      'المطلوب: راجع هذه البطاقة المحددة فقط (' + cardTitle + ') وقارن أرقامها الثابتة بلقطة المحفظة الحية JSON.',
      'أعطِ حكماً تنفيذياً أدق يصحح أي قصور (مثلاً: فرّق بين كاش التطبيق 38 ج.م والسيولة الحقيقية بعد الزكاة واحتياطي 3 أشهر عقار)، واذكر أي تنبيه مخاطر أو جودة بيانات (مثل قفزات السيولة غير الاعتيادية أو تجاوز سقف 30%).',
      'اكتب بلغة عربية مهنية مباشرة ومختصرة بدون مقدمات.'
    ].join('\n');
    var prompt = 'عنوان البطاقة: ' + cardTitle + '\nمحتوى البطاقة الحالي:\n' + String(cardText || '').slice(0, 2600) + '\n\nبيانات المنظومة الحية (JSON):\n' + JSON.stringify(snapshot);
    var schema = {
      type: 'OBJECT',
      required: ['verdict', 'bestDecision', 'riskAlert', 'confidence'],
      properties: {
        verdict: { type: 'STRING', description: 'حكم محسّن موجز من جملة أو جملتين.' },
        bestDecision: { type: 'STRING', description: 'القرار التنفيذي الأدق بالأرقام المحددة.' },
        riskAlert: { type: 'STRING', description: 'أهم تنبيه مخاطر أو دقة بيانات يجب الانتباه له.' },
        confidence: { type: 'STRING', enum: ['عالية', 'متوسطة', 'منخفضة'] }
      }
    };
    var chain = getModelChain();
    var lastErr = null;
    for (var i = 0; i < chain.length; i++) {
      var mName = chain[i];
      try {
        var res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(mName) + ':generateContent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: sys }] },
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0,
              maxOutputTokens: 1024,
              responseMimeType: 'application/json',
              responseSchema: schema
            }
          })
        });
        var json = await res.json();
        if (!res.ok) {
          var err = new Error((json && json.error && json.error.message) || ('HTTP ' + res.status));
          err.status = res.status;
          if (res.status === 401 || res.status === 403) throw err;
          lastErr = err;
          continue;
        }
        var raw = ((json && json.candidates && json.candidates[0] && json.candidates[0].content && json.candidates[0].content.parts) || [])
          .map(function(p){ return p.text || ''; }).join('').trim();
        if (!raw) { lastErr = new Error('رد فارغ'); continue; }
        var rec = { model: mName, ts: new Date().toISOString(), data: JSON.parse(raw) };
        setInlineCache(cardTitle, rec);
        return rec;
      } catch (e) {
        if (e && (e.status === 401 || e.status === 403)) throw e;
        lastErr = e;
      }
    }
    throw lastErr || new Error('تعذر الاتصال بـ Gemini حالياً');
  }

  function renderInline(outEl, rec){
    if (!rec || !rec.data) { outEl.style.display = 'none'; outEl.innerHTML = ''; return; }
    var d = rec.data;
    outEl.style.display = 'block';
    outEl.innerHTML = [
      '<div style="display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap;font-size:10.5px;opacity:.72"><span>موثوقية: ' + esc(d.confidence || 'متوسطة') + '</span><bdi dir="ltr">' + esc(rec.model || '') + '</bdi></div>',
      '<div><strong>🎯 الحكم المحسّن:</strong> ' + richNums(d.verdict || '') + '</div>',
      '<div><strong>⚡ القرار الأدق:</strong> ' + richNums(d.bestDecision || '') + '</div>',
      '<div><strong>⚠️ تنبيه الدقة/المخاطر:</strong> ' + richNums(d.riskAlert || '') + '</div>'
    ].join('');
  }

  function matchInlineHeading(text){
    var t = String(text || '').trim();
    if (!t || t.length > 90) return null;
    for (var i = 0; i < INLINE_PATTERNS.length; i++) {
      if (t.indexOf(INLINE_PATTERNS[i]) >= 0) return INLINE_PATTERNS[i];
    }
    return null;
  }

  function attachInlineBadges(){
    injectInlineCss();
    var cands = document.querySelectorAll('h2, h3, h4, .sec-t, .card-title, div.font-extrabold, div.font-bold, p.font-extrabold, p.font-bold');
    for (var i = 0; i < cands.length; i++) {
      var el = cands[i];
      if (!el || el.closest('.mfg-card, .mfg-inl-wrap, button, a, nav, header, thead, tbody, tr')) continue;
      var matched = matchInlineHeading(el.textContent);
      if (!matched) continue;
      var host = el.closest('.card-soft, .card, .panel, .sec, section, article, [class*="rounded-2xl"]') || el.parentElement;
      if (!host || host.getAttribute('data-mfg-inline') === '1' || host.querySelector(':scope > .mfg-inl-wrap')) continue;
      if (host.closest('.mfg-card')) continue;
      host.setAttribute('data-mfg-inline', '1');

      (function(cardHost, titleKey){
        var wrap = document.createElement('div');
        wrap.className = 'mfg-inl-wrap';
        wrap.innerHTML = [
          '<div class="mfg-inl-row">',
            '<button type="button" class="mfg-inl-btn">✨ رأي المحلل الذكي</button>',
            '<span class="mfg-inl-tag">Gemini · مربوط بمحفظتك الحية</span>',
          '</div>',
          '<div class="mfg-inl-out" style="display:none"></div>'
        ].join('');
        cardHost.appendChild(wrap);
        var btn = wrap.querySelector('.mfg-inl-btn');
        var out = wrap.querySelector('.mfg-inl-out');
        function cardSig(txt){
          var h = 2166136261;
          var s = String(txt || '').slice(0, 1200);
          for (var j = 0; j < s.length; j++) { h ^= s.charCodeAt(j); h = (h * 16777619) >>> 0; }
          return h.toString(16);
        }
        function getCardText(){
          return (cardHost.innerText || cardHost.textContent || '').replace(/✨ رأي المحلل الذكي[\s\S]*$/,'').replace(/↻ تحديث التحليل[\s\S]*$/,'').replace(/⏳ [\s\S]*$/,'').trim();
        }
        async function runInline(isAuto){
          if (btn.disabled) return;
          var txt = getCardText();
          var sig = cardSig(txt);
          btn.disabled = true;
          var old = btn.textContent;
          btn.textContent = isAuto ? '⏳ تحليل تلقائي...' : '⏳ جارٍ التحليل...';
          try {
            var rec = await askInline(titleKey, txt);
            rec.sig = sig;
            setInlineCache(titleKey, rec);
            renderInline(out, rec);
            btn.textContent = '↻ تحديث التحليل';
          } catch (err) {
            out.style.display = 'block';
            out.innerHTML = '<div style="color:#fda4af">' + esc((err && err.message) || 'تعذر تشغيل المحلل الذكي') + '</div>';
            btn.textContent = old || '✨ رأي المحلل الذكي';
          } finally {
            btn.disabled = false;
          }
        }
        var cached = getInlineCache()[titleKey];
        var initTxt = getCardText();
        var initSig = cardSig(initTxt);
        var isFresh = cached && cached.ts && (Date.now() - Date.parse(cached.ts)) < 6 * 3600 * 1000 && (!cached.sig || cached.sig === initSig);
        if (cached) {
          renderInline(out, cached);
          btn.textContent = '↻ تحديث التحليل';
        }
        if (getApiKey() && !isFresh && !window.__mfgAutoFailed) {
          window.__mfgAutoQ = window.__mfgAutoQ || [];
          window.__mfgAutoQ.push(function(){ return runInline(true); });
          if (!window.__mfgAutoRunning) {
            window.__mfgAutoRunning = true;
            (async function drainAuto(){
              while (window.__mfgAutoQ && window.__mfgAutoQ.length) {
                var job = window.__mfgAutoQ.shift();
                try { await job(); } catch (_) {}
                await new Promise(function(r){ setTimeout(r, 950); });
              }
              window.__mfgAutoRunning = false;
            })();
          }
        }
        btn.addEventListener('click', function(ev){
          ev.stopPropagation();
          runInline(false);
        });
      })(host, matched);
    }
  }

  var __mfgScanTimer = null;
  function scheduleInlineScan(){
    if (__mfgScanTimer) return;
    __mfgScanTimer = setTimeout(function(){
      __mfgScanTimer = null;
      try { attachInlineBadges(); } catch (_) {}
    }, 450);
  }
  function bootInlineObserver(){
    scheduleInlineScan();
    if (window.MutationObserver && document.body && !window.__mfgObsBooted) {
      window.__mfgObsBooted = true;
      var mo = new MutationObserver(scheduleInlineScan);
      mo.observe(document.body, { childList: true, subtree: true });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootInlineObserver);
  else bootInlineObserver();

  window.mfGemini = {
    __v: 4,
    askInline: askInline,
    attachInlineBadges: attachInlineBadges,
    hasKey: function(){ return !!getApiKey(); },
    getModel: getModel,
    buildSuiteSnapshot: buildSuiteSnapshot,
    callStructured: callStructured,
    mountPanel: mountPanel,
    getPageCache: function(pageId){ return getCache()[pageId] || null; }
  };
})();
/* === MF_UNIFIED_OFFLINE_V1 === */
(function(){
  'use strict';
  if (window.__mfUnifiedOfflineV1) return;
  window.__mfUnifiedOfflineV1 = true;

  var DISMISS_KEY = 'mf_offline_dismiss_v1';
  var BC_NAME = 'mf_offline_sync_v1';
  var BAR_ID = 'mfUnifiedOfflineBar';
  var STYLE_ID = 'mfUnifiedOfflineStyle';
  var bc = null;
  var barEl = null;
  var restoreTimer = null;
  var wasOffline = (navigator.onLine === false);
  var isProbing = false;

  try {
    if ('BroadcastChannel' in window) {
      bc = new BroadcastChannel(BC_NAME);
      bc.onmessage = function(ev){
        var d = ev && ev.data;
        if (!d || typeof d !== 'object') return;
        if (d.type === 'DISMISS') {
          try { sessionStorage.setItem(DISMISS_KEY, '1'); } catch(_){}
          hideBar(false);
        } else if (d.type === 'RESET_DISMISS') {
          try { sessionStorage.removeItem(DISMISS_KEY); } catch(_){}
          if (navigator.onLine === false) showOffline();
        } else if (d.type === 'ONLINE') {
          handleOnline();
        } else if (d.type === 'OFFLINE') {
          handleOffline();
        }
      };
    }
  } catch(_){}

  function postBC(msg){
    try { if (bc) bc.postMessage(msg); } catch(_){}
  }

  function isDismissed(){
    try { return sessionStorage.getItem(DISMISS_KEY) === '1'; } catch(_){ return false; }
  }

  function setDismissed(v){
    try {
      if (v) sessionStorage.setItem(DISMISS_KEY, '1');
      else sessionStorage.removeItem(DISMISS_KEY);
    } catch(_){}
  }

  function getLastSyncTs(){
    var best = 0;
    var keys = ['mf_basira_sync_ts', 'mf_fx_tv_ts_v1', 'mf_egx_flows_ts_v1'];
    for (var i = 0; i < keys.length; i++){
      try {
        var raw = localStorage.getItem(keys[i]);
        if (!raw) continue;
        var n = Number(raw);
        if (Number.isFinite(n) && n > best && n < 4e12) best = n;
        else {
          var p = Date.parse(raw);
          if (Number.isFinite(p) && p > best) best = p;
        }
      } catch(_){}
    }
    try {
      var st = JSON.parse(localStorage.getItem('basira_egx_state_v1') || 'null');
      if (st && st.lastLiveTime){
        var pt = Date.parse(st.lastLiveTime);
        if (Number.isFinite(pt) && pt > best) best = pt;
      }
    } catch(_){}
    return best;
  }

  function fmtSyncLabel(){
    var ts = getLastSyncTs();
    if (!ts) return 'تعمل بالبيانات المحفوظة محلياً بأمان';
    try {
      var d0 = new Date(ts);
      var dt0 = d0.toLocaleDateString('en-GB', { timeZone: 'Africa/Cairo', day: '2-digit', month: '2-digit' });
      var tm0 = d0.toLocaleTimeString('en-US', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', hour12: true });
      return 'آخر مزامنة: ' + dt0 + ' • ' + tm0.replace('AM','ص').replace('PM','م');
      var d = new Date(ts);
      var s = d.toLocaleString('ar-EG', {
        timeZone: 'Africa/Cairo',
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit'
      });
      return 'آخر مزامنة: ' + s;
    } catch(_){
      return 'تعمل بالبيانات المحفوظة محلياً بأمان';
    }
  }

  function suppressLegacyBannerClass(){
    try {
      var offline = document.documentElement.classList.contains('mf-offline');
      var legacyMf = document.getElementById('mfConnBanner');
      if (legacyMf){
        var isUpdate = !!legacyMf.querySelector('#mfCbReload');
        legacyMf.classList.toggle('mf-legacy-suppressed', offline && !isUpdate);
      }
    } catch(_){}
  }

  function injectStyles(){
    if (document.getElementById(STYLE_ID)) return;
    var st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = [
      '/* Suppress duplicate legacy offline banners while keeping update-pending banners */',
      'html.mf-offline #dlConnBanner,',
      'html.mf-offline #bsConnBanner,',
      'html.mf-offline #mfConnBanner:not(:has(#mfCbReload)),',
      'html.mf-offline #mfConnBanner.mf-legacy-suppressed {',
      '  display: none !important;',
      '}',
      '#' + BAR_ID + ' {',
      '  position: sticky;',
      '  top: calc(env(safe-area-inset-top, 0px) + 6px);',
      '  z-index: 99990;',
      '  direction: rtl;',
      '  font-family: "IBM Plex Sans Arabic", "Cairo", system-ui, -apple-system, sans-serif;',
      '  margin: 6px auto 8px;',
      '  width: min(calc(100% - 16px), 780px);',
      '  padding: 10px 12px;',
      '  border-radius: 16px;',
      '  display: flex;',
      '  align-items: center;',
      '  justify-content: space-between;',
      '  gap: 10px;',
      '  flex-wrap: nowrap;',
      '  background: linear-gradient(135deg, rgba(15,23,42,0.92), rgba(30,27,18,0.90));',
      '  border: 1px solid rgba(245,158,11,0.42);',
      '  box-shadow: 0 12px 30px -10px rgba(0,0,0,0.55), 0 0 0 1px rgba(245,158,11,0.12) inset;',
      '  backdrop-filter: blur(14px) saturate(140%);',
      '  -webkit-backdrop-filter: blur(14px) saturate(140%);',
      '  color: #f8fafc;',
      '  transition: transform 0.28s cubic-bezier(.22,1,.36,1), opacity 0.24s ease, border-color 0.24s ease, background 0.24s ease;',
      '}',
      '#' + BAR_ID + '.is-hidden { display: none !important; }',
      '#' + BAR_ID + '.is-restored {',
      '  background: linear-gradient(135deg, rgba(6,40,32,0.93), rgba(15,23,42,0.92));',
      '  border-color: rgba(16,185,129,0.50);',
      '  box-shadow: 0 12px 28px -10px rgba(16,185,129,0.30), 0 0 0 1px rgba(16,185,129,0.16) inset;',
      '}',
      ':root[data-theme="light"] #' + BAR_ID + ',',
      'html[data-theme="light"] #' + BAR_ID + ',',
      'body.light-mode #' + BAR_ID + ',',
      'body.light #' + BAR_ID + ' {',
      '  background: linear-gradient(135deg, rgba(255,251,235,0.95), rgba(254,243,199,0.92));',
      '  border-color: rgba(217,119,6,0.38);',
      '  color: #1e293b;',
      '  box-shadow: 0 10px 26px -10px rgba(15,23,42,0.18), 0 0 0 1px rgba(245,158,11,0.14) inset;',
      '}',
      ':root[data-theme="light"] #' + BAR_ID + '.is-restored,',
      'html[data-theme="light"] #' + BAR_ID + '.is-restored,',
      'body.light-mode #' + BAR_ID + '.is-restored,',
      'body.light #' + BAR_ID + '.is-restored {',
      '  background: linear-gradient(135deg, rgba(236,253,245,0.96), rgba(209,250,229,0.93));',
      '  border-color: rgba(16,185,129,0.45);',
      '  color: #064e3b;',
      '}',
      '#' + BAR_ID + ' .mfu-lead { display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1; }',
      '#' + BAR_ID + ' .mfu-ico {',
      '  width: 34px; height: 34px; border-radius: 12px; flex-shrink: 0;',
      '  display: inline-flex; align-items: center; justify-content: center;',
      '  background: rgba(245,158,11,0.16); color: #fbbf24;',
      '  border: 1px solid rgba(245,158,11,0.32);',
      '}',
      '#' + BAR_ID + '.is-restored .mfu-ico {',
      '  background: rgba(16,185,129,0.18); color: #34d399;',
      '  border-color: rgba(16,185,129,0.36);',
      '}',
      ':root[data-theme="light"] #' + BAR_ID + ' .mfu-ico,',
      'html[data-theme="light"] #' + BAR_ID + ' .mfu-ico,',
      'body.light-mode #' + BAR_ID + ' .mfu-ico,',
      'body.light #' + BAR_ID + ' .mfu-ico { color: #b45309; }',
      ':root[data-theme="light"] #' + BAR_ID + '.is-restored .mfu-ico,',
      'html[data-theme="light"] #' + BAR_ID + '.is-restored .mfu-ico,',
      'body.light-mode #' + BAR_ID + '.is-restored .mfu-ico,',
      'body.light #' + BAR_ID + '.is-restored .mfu-ico { color: #059669; }',
      '#' + BAR_ID + ' .mfu-txt { min-width: 0; line-height: 1.3; }',
      '#' + BAR_ID + ' .mfu-title { font-size: 12.5px; font-weight: 800; letter-spacing: 0.1px; }',
      '#' + BAR_ID + ' .mfu-sub { font-size: 11px; opacity: 0.82; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
      '#' + BAR_ID + ' .mfu-actions { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }',
      '#' + BAR_ID + ' .mfu-btn {',
      '  border: 1px solid rgba(245,158,11,0.45);',
      '  background: rgba(245,158,11,0.18);',
      '  color: #fde68a;',
      '  font-size: 11.5px; font-weight: 800;',
      '  padding: 6px 11px; border-radius: 10px;',
      '  cursor: pointer; white-space: nowrap;',
      '  transition: background 0.18s ease, transform 0.12s ease, opacity 0.18s ease;',
      '}',
      '#' + BAR_ID + ' .mfu-btn:hover { background: rgba(245,158,11,0.28); }',
      '#' + BAR_ID + ' .mfu-btn:active { transform: scale(0.96); }',
      '#' + BAR_ID + ' .mfu-btn:disabled { opacity: 0.65; cursor: wait; }',
      ':root[data-theme="light"] #' + BAR_ID + ' .mfu-btn,',
      'html[data-theme="light"] #' + BAR_ID + ' .mfu-btn,',
      'body.light-mode #' + BAR_ID + ' .mfu-btn,',
      'body.light #' + BAR_ID + ' .mfu-btn {',
      '  color: #92400e; background: rgba(245,158,11,0.20); border-color: rgba(217,119,6,0.45);',
      '}',
      '#' + BAR_ID + '.is-restored .mfu-btn { display: none; }',
      '#' + BAR_ID + ' .mfu-close {',
      '  width: 28px; height: 28px; border-radius: 9px;',
      '  border: 1px solid rgba(148,163,184,0.26);',
      '  background: rgba(148,163,184,0.12);',
      '  color: inherit; font-size: 15px; line-height: 1;',
      '  display: inline-flex; align-items: center; justify-content: center;',
      '  cursor: pointer; opacity: 0.85;',
      '}',
      '#' + BAR_ID + ' .mfu-close:hover { opacity: 1; background: rgba(148,163,184,0.22); }',
      '@keyframes mfuPulse { 0%,100% { opacity: 1; } 50% { opacity: 0.52; } }',
      '@keyframes mfuShake { 0%,100% { transform: translateX(0); } 25% { transform: translateX(-4px); } 75% { transform: translateX(4px); } }',
      '#' + BAR_ID + ':not(.is-restored) .mfu-ico svg { animation: mfuPulse 2.4s ease-in-out infinite; }',
      '#' + BAR_ID + '.is-shake { animation: mfuShake 0.28s ease; }',
      '@media (prefers-reduced-motion: reduce) {',
      '  #' + BAR_ID + ', #' + BAR_ID + ' .mfu-ico svg { animation: none !important; transition: none !important; }',
      '}',
      '@media (max-width: 480px) {',
      '  #' + BAR_ID + ' { width: calc(100% - 12px); padding: 9px 10px; gap: 8px; }',
      '  #' + BAR_ID + ' .mfu-title { font-size: 11.8px; }',
      '  #' + BAR_ID + ' .mfu-sub { font-size: 10.4px; }',
      '  #' + BAR_ID + ' .mfu-btn { font-size: 11px; padding: 5px 9px; }',
      '}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(st);
  }

  var ICO_OFFLINE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="2" y1="2" x2="22" y2="22"/><path d="M8.5 16.5a5 5 0 0 1 7 0"/><path d="M5 12.859a10 10 0 0 1 5.17-2.69"/><path d="M19 12.859a10 10 0 0 0-2.007-1.523"/><path d="M2 8.82a15 15 0 0 1 4.177-2.643"/><path d="M22 8.82a15 15 0 0 0-11.288-3.764"/><line x1="12" y1="20" x2="12.01" y2="20"/></svg>';
  var ICO_ONLINE  = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>';

  function ensureBar(){
    if (barEl && document.body && document.body.contains(barEl)) return barEl;
    barEl = document.getElementById(BAR_ID);
    if (barEl) return barEl;
    if (!document.body) return null;
    injectStyles();
    barEl = document.createElement('div');
    barEl.id = BAR_ID;
    barEl.className = 'is-hidden';
    barEl.setAttribute('role', 'status');
    barEl.setAttribute('aria-live', 'polite');
    barEl.innerHTML =
      '<div class="mfu-lead">' +
        '<span class="mfu-ico" aria-hidden="true">' + ICO_OFFLINE + '</span>' +
        '<div class="mfu-txt">' +
          '<div class="mfu-title">لا يوجد اتصال بالإنترنت — وضع القراءة المحلية</div>' +
          '<div class="mfu-sub"></div>' +
        '</div>' +
      '</div>' +
      '<div class="mfu-actions">' +
        '<button type="button" class="mfu-btn" data-mfu-retry="1">إعادة المحاولة</button>' +
        '<button type="button" class="mfu-close" data-mfu-close="1" aria-label="إخفاء التنبيه">×</button>' +
      '</div>';

    var retryBtn = barEl.querySelector('[data-mfu-retry]');
    var closeBtn = barEl.querySelector('[data-mfu-close]');
    if (retryBtn) retryBtn.addEventListener('click', function(){ probeOnline(true); });
    if (closeBtn) closeBtn.addEventListener('click', function(){
      setDismissed(true);
      hideBar(true);
    });

    if (document.body.firstChild) document.body.insertBefore(barEl, document.body.firstChild);
    else document.body.appendChild(barEl);
    return barEl;
  }

  function showOffline(customSub){
    clearTimeout(restoreTimer);
    document.documentElement.classList.add('mf-offline');
    suppressLegacyBannerClass();
    if (isDismissed()) return;
    var el = ensureBar();
    if (!el) return;
    el.classList.remove('is-hidden', 'is-restored');
    var ico = el.querySelector('.mfu-ico');
    var title = el.querySelector('.mfu-title');
    var sub = el.querySelector('.mfu-sub');
    if (ico) ico.innerHTML = ICO_OFFLINE;
    if (title) title.textContent = 'لا يوجد اتصال بالإنترنت — وضع القراءة المحلية';
    if (sub) sub.textContent = customSub || fmtSyncLabel();
  }

  function showRestored(){
    clearTimeout(restoreTimer);
    document.documentElement.classList.remove('mf-offline');
    suppressLegacyBannerClass();
    var el = ensureBar();
    if (!el) return;
    el.classList.remove('is-hidden');
    el.classList.add('is-restored');
    var ico = el.querySelector('.mfu-ico');
    var title = el.querySelector('.mfu-title');
    var sub = el.querySelector('.mfu-sub');
    if (ico) ico.innerHTML = ICO_ONLINE;
    if (title) title.textContent = 'تمت استعادة الاتصال بالإنترنت';
    if (sub) sub.textContent = 'تم تفعيل التحديثات والمزامنة التلقائية';
    restoreTimer = setTimeout(function(){
      hideBar(false);
    }, 2600);
  }

  function hideBar(broadcast){
    if (barEl) barEl.classList.add('is-hidden');
    if (broadcast) postBC({ type: 'DISMISS' });
  }

  function probeOnline(userInitiated){
    if (isProbing) return;
    isProbing = true;
    var el = ensureBar();
    var btn = el && el.querySelector('[data-mfu-retry]');
    var sub = el && el.querySelector('.mfu-sub');
    if (btn) { btn.disabled = true; btn.textContent = 'جارٍ الفحص...'; }

    var done = function(ok){
      isProbing = false;
      if (btn) { btn.disabled = false; btn.textContent = 'إعادة المحاولة'; }
      if (ok) {
        setDismissed(false);
        wasOffline = false;
        showRestored();
        postBC({ type: 'ONLINE' });
      } else {
        wasOffline = true;
        showOffline('لا يزال الاتصال منقطعاً — بياناتك محفوظة محلياً');
        if (userInitiated && el) {
          el.classList.remove('is-shake');
          void el.offsetWidth;
          el.classList.add('is-shake');
        }
      }
    };

    try {
      if (typeof fetch !== 'function' || !/^https?:$/i.test(location.protocol)) {
        done(navigator.onLine !== false);
        return;
      }
      var ac = typeof AbortController === 'function' ? new AbortController() : null;
      var tm = ac ? setTimeout(function(){ try { ac.abort(); } catch(_){} }, 4500) : null;
      var base = location.href.split('#')[0];
      var url = base + (base.indexOf('?') >= 0 ? '&' : '?') + '_ping=' + Date.now();
      fetch(url, { method: 'HEAD', cache: 'no-store', signal: ac ? ac.signal : undefined })
        .then(function(res){
          if (tm) clearTimeout(tm);
          done(!!res && (res.ok || res.status === 204 || res.status === 304 || res.type === 'opaque'));
        })
        .catch(function(){
          if (tm) clearTimeout(tm);
          done(false);
        });
    } catch(_){
      done(navigator.onLine !== false);
    }
  }

  function handleOffline(){
    wasOffline = true;
    setDismissed(false);
    showOffline();
    postBC({ type: 'OFFLINE' });
  }

  function handleOnline(){
    if (wasOffline || document.documentElement.classList.contains('mf-offline')){
      wasOffline = false;
      setDismissed(false);
      showRestored();
      postBC({ type: 'ONLINE' });
    }
  }

  function boot(){
    injectStyles();
    if (navigator.onLine === false) {
      wasOffline = true;
      showOffline();
    } else {
      document.documentElement.classList.remove('mf-offline');
      suppressLegacyBannerClass();
    }
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    try {
      var mo = new MutationObserver(function(){ suppressLegacyBannerClass(); });
      if (document.body) mo.observe(document.body, { childList: true, subtree: true });
    } catch(_){}
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.mfOffline = {
    __v: 1,
    check: function(){ return probeOnline(false); },
    isOffline: function(){ return navigator.onLine === false || document.documentElement.classList.contains('mf-offline'); },
    refresh: function(){ if (navigator.onLine === false) showOffline(); else hideBar(false); }
  };
})();

/* === MF_V92_POLISH_V1 === */
(function(){
  if (typeof document === 'undefined' || document.getElementById('mf-v92-polish-css')) return;
  var st = document.createElement('style');
  st.id = 'mf-v92-polish-css';
  st.textContent = [
    'bdi[dir="ltr"], .mf-ltr-num { direction: ltr !important; unicode-bidi: isolate !important; display: inline-block; white-space: nowrap; }',
    '.mf-tech-badge bdi[dir="ltr"] { direction: ltr !important; unicode-bidi: isolate !important; display: inline-block !important; white-space: nowrap !important; }',
    '.mf-health-subgrid > *:last-child:nth-child(odd) { grid-column: 1 / -1; display: flex !important; flex-direction: row !important; justify-content: space-between !important; align-items: center !important; padding-inline: 16px !important; }',
    '.mf-deploy-impact bdi[dir="ltr"] { direction: ltr !important; unicode-bidi: isolate !important; display: inline-block !important; white-space: nowrap !important; }'
  ].join('\n');
  document.head.appendChild(st);
})();

/* === MF_PREMIUM_CARDS_V94 === */
(function(){
  if (typeof document === 'undefined' || document.getElementById('mf-premium-cards-v94')) return;
  var st = document.createElement('style');
  st.id = 'mf-premium-cards-v94';
  st.textContent = [
    /* Global tabular numerals & crisp rendering */
    '.k b, .kv, .pvn, .sensitive-num, .tb td, .tb th, .mf-health-subgrid span b { font-variant-numeric: tabular-nums lining-nums !important; }',

    /* Tactile spring transitions on cards & interactive controls */
    ':root { --mf-v94-ease: cubic-bezier(0.22, 1, 0.36, 1); }',
    'section.c, .card, .card-soft, .k, .tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) {',
    '  transition: transform .18s var(--mf-v94-ease), border-color .2s ease, box-shadow .22s ease, background-color .2s ease;',
    '}',
    '.tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row):active,',
    '.k:active, .card-soft:active { transform: scale(0.988); }',

    /* Premium dark-mode table cards (data-mf-view="cards") */
    '.tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) {',
    '  border-radius: 20px !important;',
    '  border: 1px solid rgba(94, 234, 212, 0.22) !important;',
    '  background: linear-gradient(165deg, rgba(15, 29, 46, 0.94) 0%, rgba(9, 18, 30, 0.96) 100%) !important;',
    '  box-shadow: 0 12px 28px -12px rgba(2, 8, 20, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.08) !important;',
    '  overflow: hidden !important;',
    '}',
    'html[data-theme="light"] .tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row),',
    'html.light .tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) {',
    '  border: 1px solid rgba(13, 148, 136, 0.22) !important;',
    '  background: linear-gradient(165deg, #ffffff 0%, #f8fafc 100%) !important;',
    '  box-shadow: 0 10px 24px -12px rgba(15, 23, 42, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.9) !important;',
    '}',

    /* Refined card header band */
    '.tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td:first-child {',
    '  background: linear-gradient(90deg, rgba(20, 184, 166, 0.14) 0%, rgba(15, 23, 42, 0.25) 100%) !important;',
    '  border-bottom: 1px solid rgba(94, 234, 212, 0.20) !important;',
    '  padding: 12px 15px !important;',
    '  font-size: 13.5px !important;',
    '  font-weight: 800 !important;',
    '  line-height: 1.55 !important;',
    '}',
    'html[data-theme="light"] .tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td:first-child,',
    'html.light .tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td:first-child {',
    '  background: linear-gradient(90deg, rgba(13, 148, 136, 0.10) 0%, rgba(241, 245, 249, 0.7) 100%) !important;',
    '  border-bottom: 1px solid rgba(13, 148, 136, 0.18) !important;',
    '}',

    /* Glassmorphic inner metric tiles */
    '.tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td:not(:first-child):not(.mf-act-cell) {',
    '  border-radius: 14px !important;',
    '  padding: 10px 12px !important;',
    '  border: 1px solid rgba(148, 163, 184, 0.18) !important;',
    '  background: linear-gradient(160deg, rgba(30, 41, 59, 0.42) 0%, rgba(15, 23, 42, 0.56) 100%) !important;',
    '  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.05) !important;',
    '  font-size: clamp(13.5px, 3.8vw, 15.5px) !important;',
    '  font-weight: 800 !important;',
    '}',
    'html[data-theme="light"] .tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td:not(:first-child):not(.mf-act-cell),',
    'html.light .tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td:not(:first-child):not(.mf-act-cell) {',
    '  border: 1px solid rgba(148, 163, 184, 0.25) !important;',
    '  background: linear-gradient(160deg, #ffffff 0%, #f1f5f9 100%) !important;',
    '  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.9) !important;',
    '}',

    /* Semantic label styling inside tiles */
    '.tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td:not(:first-child):not(.mf-act-cell)::before {',
    '  font-size: 10.5px !important;',
    '  font-weight: 700 !important;',
    '  opacity: 0.78 !important;',
    '  letter-spacing: 0.01em;',
    '  margin-bottom: 3px !important;',
    '}',

    /* TRUE Semantic colors (up / dn / au) inside mobile card tiles */
    '.tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td.up:not(:first-child) {',
    '  color: #34d399 !important;',
    '  border-color: rgba(52, 211, 153, 0.38) !important;',
    '  background: linear-gradient(160deg, rgba(16, 185, 129, 0.16) 0%, rgba(6, 78, 59, 0.18) 100%) !important;',
    '}',
    '.tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td.dn:not(:first-child) {',
    '  color: #fb7185 !important;',
    '  border-color: rgba(251, 113, 133, 0.38) !important;',
    '  background: linear-gradient(160deg, rgba(244, 63, 94, 0.16) 0%, rgba(136, 19, 55, 0.18) 100%) !important;',
    '}',
    '.tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td.au:not(:first-child) {',
    '  color: #fbbf24 !important;',
    '  border-color: rgba(251, 191, 36, 0.38) !important;',
    '  background: linear-gradient(160deg, rgba(245, 158, 11, 0.16) 0%, rgba(120, 53, 15, 0.16) 100%) !important;',
    '}',
    'html[data-theme="light"] .tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td.up:not(:first-child),',
    'html.light .tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td.up:not(:first-child) {',
    '  color: #059669 !important;',
    '  border-color: rgba(16, 185, 129, 0.34) !important;',
    '  background: linear-gradient(160deg, rgba(236, 253, 245, 0.95) 0%, rgba(209, 250, 229, 0.65) 100%) !important;',
    '}',
    'html[data-theme="light"] .tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td.dn:not(:first-child),',
    'html.light .tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td.dn:not(:first-child) {',
    '  color: #e11d48 !important;',
    '  border-color: rgba(244, 63, 94, 0.34) !important;',
    '  background: linear-gradient(160deg, rgba(255, 241, 242, 0.95) 0%, rgba(254, 205, 211, 0.65) 100%) !important;',
    '}',
    'html[data-theme="light"] .tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td.au:not(:first-child),',
    'html.light .tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td.au:not(:first-child) {',
    '  color: #d97706 !important;',
    '  border-color: rgba(245, 158, 11, 0.34) !important;',
    '  background: linear-gradient(160deg, rgba(255, 251, 235, 0.95) 0%, rgba(254, 243, 199, 0.65) 100%) !important;',
    '}',

    /* Elevated KPI cards & Nawa glass cards */
    '.k, .card-soft {',
    '  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06), 0 6px 18px -10px rgba(2, 8, 20, 0.45) !important;',
    '  border-radius: 16px !important;',
    '}',
    'html[data-theme="light"] .k, html.light .k, html[data-theme="light"] .card-soft, html.light .card-soft {',
    '  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.9), 0 6px 18px -10px rgba(15, 23, 42, 0.12) !important;',
    '}',

    /* Hero emphasis on last full-row tile in cards */
    '.tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td:last-child:nth-child(even):not(:first-child):not(.mf-act-cell) {',
    '  padding: 12px 15px !important;',
    '  font-size: clamp(15px, 4.2vw, 17px) !important;',
    '}',

    /* Modern subtle scrollbars */
    '.tb, .chips, .mf-tech-pills { scrollbar-width: thin; scrollbar-color: rgba(94, 234, 212, 0.32) transparent; }',

    /* Reduced motion accessibility */
    '@media (prefers-reduced-motion: reduce) {',
    '  section.c, .card, .card-soft, .k, .tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) { transition: none !important; }',
    '}'
  ].join('\n');
  document.head.appendChild(st);
})();

/* === MF_TOAST_FROST_V96 === */
(function(){
  if (typeof document === 'undefined' || document.getElementById('mf-toast-frost-v96')) return;
  var st = document.createElement('style');
  st.id = 'mf-toast-frost-v96';
  st.textContent = [
    '.mf-tst, #bsToastWrap > div {',
    '  background: rgba(7, 20, 32, 0.94) !important;',
    '  backdrop-filter: blur(16px) saturate(1.4) !important;',
    '  -webkit-backdrop-filter: blur(16px) saturate(1.4) !important;',
    '  box-shadow: 0 12px 28px -8px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.10) !important;',
    '}',
    '.mf-tst.ok, .mf-tst[data-type="ok"] { border-color: rgba(52, 211, 153, 0.55) !important; background: linear-gradient(135deg, rgba(6, 46, 38, 0.95) 0%, rgba(7, 20, 32, 0.95) 100%) !important; }',
    '.mf-tst.info, .mf-tst[data-type="info"] { border-color: rgba(56, 189, 248, 0.50) !important; background: linear-gradient(135deg, rgba(12, 42, 66, 0.95) 0%, rgba(7, 20, 32, 0.95) 100%) !important; }',
    '.mf-tst.warn, .mf-tst[data-type="warn"] { border-color: rgba(251, 191, 36, 0.55) !important; background: linear-gradient(135deg, rgba(56, 38, 8, 0.95) 0%, rgba(7, 20, 32, 0.95) 100%) !important; }',
    '.mf-tst.err, .mf-tst[data-type="err"] { border-color: rgba(251, 113, 133, 0.55) !important; background: linear-gradient(135deg, rgba(64, 16, 32, 0.95) 0%, rgba(7, 20, 32, 0.95) 100%) !important; }',
    'html[data-theme="light"] .mf-tst, html.light .mf-tst {',
    '  background: rgba(255, 255, 255, 0.96) !important;',
    '  box-shadow: 0 12px 28px -8px rgba(15, 23, 42, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.95) !important;',
    '}'
  ].join('\n');
  document.head.appendChild(st);
})();

/* === MF_BENTO_DESIGN_V97 === */
(function(){
  if (typeof document === 'undefined' || document.getElementById('mf-bento-v97')) return;
  var st = document.createElement('style');
  st.id = 'mf-bento-v97';
  st.textContent = [
    /* --- Ultra-sleek compact pill toasts --- */
    '.mf-tst, #bsToastWrap > div {',
    '  pointer-events: auto;',
    '  display: flex !important;',
    '  align-items: center !important;',
    '  gap: 8px !important;',
    '  padding: 8px 11px !important;',
    '  border-radius: 13px !important;',
    '  border: 1px solid rgba(148, 163, 184, 0.24) !important;',
    '  background: rgba(8, 18, 28, 0.96) !important;',
    '  backdrop-filter: blur(18px) saturate(1.4) !important;',
    '  -webkit-backdrop-filter: blur(18px) saturate(1.4) !important;',
    '  box-shadow: 0 10px 24px -10px rgba(0, 0, 0, 0.78), inset 0 1px 0 rgba(255, 255, 255, 0.08) !important;',
    '  font-size: 12px !important;',
    '  line-height: 1.38 !important;',
    '  color: #f1f5f9 !important;',
    '}',
    '.mf-tst-ic {',
    '  width: 24px !important; height: 24px !important; min-width: 24px !important;',
    '  font-size: 12px !important; border-radius: 999px !important;',
    '  display: inline-flex !important; align-items: center !important; justify-content: center !important;',
    '}',
    '.mf-tst-bd { display: flex !important; flex-direction: column !important; gap: 1px !important; min-width: 0 !important; flex: 1 !important; }',
    '.mf-tst-bd > div { font-weight: 700 !important; font-size: 12px !important; line-height: 1.35 !important; }',
    '.mf-tst-tm { font-size: 10px !important; opacity: 0.62 !important; font-weight: 600 !important; }',
    '.mf-tst.ok, .mf-tst[data-type="ok"] { border-color: rgba(52, 211, 153, 0.40) !important; background: linear-gradient(120deg, rgba(6, 44, 36, 0.97) 0%, rgba(8, 18, 28, 0.97) 65%) !important; }',
    '.mf-tst.warn, .mf-tst[data-type="warn"] { border-color: rgba(251, 191, 36, 0.42) !important; background: linear-gradient(120deg, rgba(52, 34, 8, 0.97) 0%, rgba(8, 18, 28, 0.97) 65%) !important; }',
    '.mf-tst.err, .mf-tst[data-type="err"] { border-color: rgba(251, 113, 133, 0.42) !important; background: linear-gradient(120deg, rgba(56, 14, 28, 0.97) 0%, rgba(8, 18, 28, 0.97) 65%) !important; }',
    'html[data-theme="light"] .mf-tst, html.light .mf-tst {',
    '  background: rgba(255, 255, 255, 0.97) !important;',
    '  color: #0f172a !important;',
    '  border-color: rgba(15, 23, 42, 0.14) !important;',
    '  box-shadow: 0 10px 26px -10px rgba(15, 23, 42, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.95) !important;',
    '}',

    /* --- 2026 Bento Card System --- */
    '.tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) {',
    '  gap: 7px !important;',
    '  padding: 0 11px 11px !important;',
    '  margin-bottom: 12px !important;',
    '  border-radius: 18px !important;',
    '  border: 1px solid rgba(94, 234, 212, 0.16) !important;',
    '  background: linear-gradient(170deg, rgba(13, 26, 42, 0.95) 0%, rgba(8, 16, 28, 0.97) 100%) !important;',
    '  box-shadow: 0 14px 32px -18px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.06) !important;',
    '}',
    '.tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td:first-child {',
    '  margin: 0 -11px 4px !important;',
    '  padding: 10px 14px !important;',
    '  border-bottom: 1px solid rgba(94, 234, 212, 0.13) !important;',
    '  background: linear-gradient(90deg, rgba(20, 184, 166, 0.11) 0%, rgba(15, 23, 42, 0.22) 100%) !important;',
    '  font-size: 13.5px !important;',
    '  font-weight: 800 !important;',
    '  letter-spacing: -0.01em;',
    '}',
    '.tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td:not(:first-child):not(.mf-act-cell) {',
    '  padding: 8px 11px !important;',
    '  border-radius: 12px !important;',
    '  gap: 2px !important;',
    '  border: 1px solid rgba(148, 163, 184, 0.13) !important;',
    '  background: rgba(255, 255, 255, 0.028) !important;',
    '  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.035) !important;',
    '  font-size: 14.5px !important;',
    '  font-weight: 800 !important;',
    '}',
    '.tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td:not(:first-child):not(.mf-act-cell)::before {',
    '  font-size: 10.5px !important;',
    '  font-weight: 600 !important;',
    '  color: rgba(148, 163, 184, 0.86) !important;',
    '  margin-bottom: 1px !important;',
    '}',

    /* Force true semantic colors down to nested b/strong/bdi (fixes white -11.53%) */
    '.tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td.up:not(:first-child),',
    '.tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td.up:not(:first-child) b,',
    '.tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td.up:not(:first-child) strong,',
    '.tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td.up:not(:first-child) bdi { color: #34d399 !important; }',
    '.tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td.dn:not(:first-child),',
    '.tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td.dn:not(:first-child) b,',
    '.tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td.dn:not(:first-child) strong,',
    '.tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td.dn:not(:first-child) bdi { color: #fb7185 !important; }',
    '.tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td.au:not(:first-child),',
    '.tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td.au:not(:first-child) b,',
    '.tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td.au:not(:first-child) strong,',
    '.tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td.au:not(:first-child) bdi { color: #fbbf24 !important; }',

    /* Subtle tinted surface for semantic tiles */
    '.tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td.up:not(:first-child) {',
    '  border-color: rgba(52, 211, 153, 0.28) !important;',
    '  background: linear-gradient(145deg, rgba(16, 185, 129, 0.13) 0%, rgba(6, 78, 59, 0.12) 100%) !important;',
    '}',
    '.tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td.dn:not(:first-child) {',
    '  border-color: rgba(251, 113, 133, 0.28) !important;',
    '  background: linear-gradient(145deg, rgba(244, 63, 94, 0.13) 0%, rgba(136, 19, 55, 0.12) 100%) !important;',
    '}',
    '.tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td.au:not(:first-child) {',
    '  border-color: rgba(251, 191, 36, 0.28) !important;',
    '  background: linear-gradient(145deg, rgba(245, 158, 11, 0.13) 0%, rgba(120, 53, 15, 0.10) 100%) !important;',
    '}',

    /* Hero bottom summary strip (العائد / عائد المدة) */
    '.tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td:last-child:nth-child(even):not(:first-child):not(.mf-act-cell) {',
    '  padding: 10px 13px !important;',
    '  border-radius: 13px !important;',
    '  font-size: 16px !important;',
    '  font-weight: 900 !important;',
    '}',

    /* Light mode Bento harmony */
    'html[data-theme="light"] .tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row),',
    'html.light .tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) {',
    '  border-color: rgba(15, 23, 42, 0.10) !important;',
    '  background: linear-gradient(170deg, #ffffff 0%, #f8fafc 100%) !important;',
    '  box-shadow: 0 10px 24px -14px rgba(15, 23, 42, 0.14) !important;',
    '}',
    'html[data-theme="light"] .tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td:not(:first-child):not(.mf-act-cell),',
    'html.light .tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td:not(:first-child):not(.mf-act-cell) {',
    '  border-color: rgba(15, 23, 42, 0.08) !important;',
    '  background: rgba(241, 245, 249, 0.72) !important;',
    '}',
    'html[data-theme="light"] .tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td.up:not(:first-child),',
    'html[data-theme="light"] .tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td.up:not(:first-child) b,',
    'html.light .tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td.up:not(:first-child) { color: #059669 !important; }',
    'html[data-theme="light"] .tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td.dn:not(:first-child),',
    'html[data-theme="light"] .tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td.dn:not(:first-child) b,',
    'html.light .tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td.dn:not(:first-child) { color: #e11d48 !important; }',
    'html[data-theme="light"] .tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td.au:not(:first-child),',
    'html[data-theme="light"] .tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td.au:not(:first-child) b,',
    'html.light .tb[data-mf-view="cards"] > table > tbody > tr:not(.mf-grp-row) > td.au:not(:first-child) { color: #d97706 !important; }'
  ].join('\n');
  document.head.appendChild(st);
})();

/* === MF_UNIFIED_BENTO_TOAST_V98 === */
(function(){
  if (typeof document === 'undefined' || document.getElementById('mf-unified-bento-v98')) return;
  var st = document.createElement('style');
  st.id = 'mf-unified-bento-v98';
  st.textContent = [
    /* Unified ultra-sleek compact pill toasts across ALL 6 pages */
    '.mf-tst, .dl-toast, .bs-toast, #bsToastStack > div, #hubToast, #rrToast, .toast {',
    '  pointer-events: auto;',
    '  border-radius: 13px !important;',
    '  padding: 8px 12px !important;',
    '  border: 1px solid rgba(148, 163, 184, 0.24) !important;',
    '  background: rgba(8, 18, 28, 0.96) !important;',
    '  color: #f1f5f9 !important;',
    '  backdrop-filter: blur(18px) saturate(1.4) !important;',
    '  -webkit-backdrop-filter: blur(18px) saturate(1.4) !important;',
    '  box-shadow: 0 10px 26px -10px rgba(0, 0, 0, 0.78), inset 0 1px 0 rgba(255, 255, 255, 0.08) !important;',
    '  font-size: 12px !important;',
    '  line-height: 1.38 !important;',
    '}',
    '.mf-tst, .dl-toast, .bs-toast, #bsToastStack > div {',
    '  display: flex !important; align-items: center !important; gap: 8px !important;',
    '}',
    '.mf-tst-ic, .dl-toast-ico, .bs-toast-ico {',
    '  width: 24px !important; height: 24px !important; min-width: 24px !important;',
    '  font-size: 12px !important; border-radius: 999px !important;',
    '  display: inline-flex !important; align-items: center !important; justify-content: center !important;',
    '  flex-shrink: 0 !important;',
    '}',
    '.mf-tst-bd, .dl-toast-body, .bs-toast-body {',
    '  display: flex !important; flex-direction: column !important; gap: 1px !important;',
    '  min-width: 0 !important; flex: 1 !important; font-weight: 700 !important; font-size: 12px !important;',
    '}',
    '.mf-tst-tm, .dl-toast-meta, .bs-toast-meta {',
    '  font-size: 10px !important; opacity: 0.62 !important; font-weight: 600 !important;',
    '}',
    '.mf-tst.ok, .dl-toast.ok, .bs-toast.ok, .dl-toast[data-type="ok"], .bs-toast[data-type="ok"] {',
    '  border-color: rgba(52, 211, 153, 0.40) !important;',
    '  background: linear-gradient(120deg, rgba(6, 44, 36, 0.97) 0%, rgba(8, 18, 28, 0.97) 68%) !important;',
    '}',
    '.mf-tst.warn, .dl-toast.warn, .bs-toast.warn, .dl-toast[data-type="warn"], .bs-toast[data-type="warn"] {',
    '  border-color: rgba(251, 191, 36, 0.42) !important;',
    '  background: linear-gradient(120deg, rgba(52, 34, 8, 0.97) 0%, rgba(8, 18, 28, 0.97) 68%) !important;',
    '}',
    '.mf-tst.err, .dl-toast.err, .bs-toast.err, .dl-toast[data-type="err"], .bs-toast[data-type="err"] {',
    '  border-color: rgba(251, 113, 133, 0.42) !important;',
    '  background: linear-gradient(120deg, rgba(56, 14, 28, 0.97) 0%, rgba(8, 18, 28, 0.97) 68%) !important;',
    '}',
    'html[data-theme="light"] .mf-tst, html[data-theme="light"] .dl-toast, html[data-theme="light"] .bs-toast,',
    'html[data-theme="light"] #bsToastStack > div, html[data-theme="light"] #hubToast, html[data-theme="light"] #rrToast,',
    'html[data-theme="light"] .toast, html.light .mf-tst, html.light .dl-toast, html.light .bs-toast,',
    'html.light #bsToastStack > div, html.light #hubToast, html.light #rrToast, html.light .toast {',
    '  background: rgba(255, 255, 255, 0.97) !important;',
    '  color: #0f172a !important;',
    '  border-color: rgba(15, 23, 42, 0.14) !important;',
    '  box-shadow: 0 10px 26px -10px rgba(15, 23, 42, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.95) !important;',
    '}',

    /* Unified 2026 Bento cards across ALL 6 pages */
    'section.c, .card, .dl-sec-card, .bs-sec-card {',
    '  border-radius: 18px !important;',
    '  border: 1px solid rgba(94, 234, 212, 0.16) !important;',
    '  box-shadow: 0 14px 32px -18px rgba(0, 0, 0, 0.68), inset 0 1px 0 rgba(255, 255, 255, 0.06) !important;',
    '}',
    '.k, .card-soft {',
    '  border-radius: 14px !important;',
    '  border: 1px solid rgba(148, 163, 184, 0.14) !important;',
    '  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04), 0 6px 16px -10px rgba(0, 0, 0, 0.45) !important;',
    '}',
    'html[data-theme="light"] section.c, html[data-theme="light"] .card, html[data-theme="light"] .dl-sec-card, html[data-theme="light"] .bs-sec-card,',
    'html.light section.c, html.light .card, html.light .dl-sec-card, html.light .bs-sec-card {',
    '  border-color: rgba(15, 23, 42, 0.10) !important;',
    '  box-shadow: 0 10px 24px -14px rgba(15, 23, 42, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.9) !important;',
    '}',
    'html[data-theme="light"] .k, html[data-theme="light"] .card-soft, html.light .k, html.light .card-soft {',
    '  border-color: rgba(15, 23, 42, 0.08) !important;',
    '  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.9), 0 6px 16px -10px rgba(15, 23, 42, 0.09) !important;',
    '}'
  ].join('\n');
  document.head.appendChild(st);
})();
