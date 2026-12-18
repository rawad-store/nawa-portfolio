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

/* === MF_UNIFIED_GEMINI_V1 === */
(function(){
  'use strict';
  if (window.mfGemini && window.mfGemini.__v === 1) return;

  var KEY_STORE   = 'mf_daily_ai_key_v1';
  var MODEL_STORE = 'mf_daily_ai_model_v1';
  var CACHE_STORE = 'mf_ai_page_cache_v1';
  var DAILY_LAST  = 'mf_daily_ai_last_v1';
  var DEFAULT_MODELS = ['gemini-3.5-flash-lite', 'gemini-2.5-pro', 'gemini-3-flash-preview', 'gemini-3-pro-preview'];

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
  function fmtNum(v, d){
    return num(v).toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
  }
  function richNums(s){
    return esc(s).replace(/(\d{4}-\d{2}(?:-\d{2})?)|([+-]?\d[\d,]*(?:\.\d+)?%)|([+-]?\d[\d,]*(?:\.\d+)?)/g, function(m){
      return '<bdi dir="ltr">' + m + '</bdi>';
    });
  }

  function getApiKey(){ return (safeGet(KEY_STORE) || '').trim(); }
  function getModel(){ return (safeGet(MODEL_STORE) || 'gemini-3.5-flash-lite').trim() || 'gemini-3.5-flash-lite'; }
  function getModelChain(){
    var chosen = getModel();
    var arr = [chosen].concat(DEFAULT_MODELS);
    return arr.filter(function(v, i, a){ return v && a.indexOf(v) === i; });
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
    var today = (window.mfTodayISO ? window.mfTodayISO() : new Date().toISOString().slice(0, 10));

    // Deterministic anchors to prevent arithmetic drift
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

    var lastSnaps = Array.isArray(wlt.snaps) ? wlt.snaps.slice(-5) : [];
    var lastSnap = lastSnaps.length ? lastSnaps[lastSnaps.length - 1] : null;
    var latestFlow = Array.isArray(flows) && flows.length ? flows[flows.length - 1] : null;
    var dueDate = wlt.due || '';
    var daysToDue = null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      daysToDue = Math.round((Date.parse(dueDate + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / 86400000);
    }

    var jPending = Array.isArray(journal) ? journal.filter(function(x){ return !x.evaluated && x.status !== 'evaluated'; }).length : 0;

    return {
      today: today,
      usdEgp: wlt.usd != null ? num(wlt.usd) : null,
      goldOzUsd: wlt.oz != null ? num(wlt.oz) : null,
      zakatDueDate: dueDate || null,
      daysToZakatDue: daysToDue,
      latestWealthSnap: lastSnap,
      recentWealthSnaps: lastSnaps,
      basiraHoldingsCount: holdingRows.length,
      basiraEquityTotalEgp: Math.round(eqTotal),
      basiraTopHoldings: holdingRows.slice(0, 10),
      basiraCapsBreached: holdingRows.filter(function(r){ return r.overCap30; }).map(function(r){ return r.sym + ' (' + r.weightPct + '%)'; }),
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

  function buildSystemPrompt(pageLabel, focusPrompt){
    return [
      'أنت كبير محللي الثروة وإدارة المخاطر في منظومة (محفظتي + بصيرة + اليومي).',
      'الصفحة الحالية: ' + pageLabel + '.',
      'المهمة الأساسية: ' + (focusPrompt || 'تقديم قرارات وتوصيات وتنبيهات رقمية دقيقة وقابلة للتنفيذ فوراً.'),
      'قواعد الدقة الإلزامية:',
      '1) اعتمد حصراً على الأرقام الموجودة في JSON المرفق. ممنوع اختراع أو تقريب غير مبرر لأي سعر أو نسبة أو تاريخ أو رصيد.',
      '2) إذا غاب رقم لازم لحكم معين، اذكر صراحةً أنه غير متاح واضبط مستوى الموثوقية على (متوسطة) أو (منخفضة).',
      '3) اذكر في كل قرار: الإجراء المحدد، الرقم الدقيق (ج.م أو % أو عدد أسهم أو أيام)، والأثر المباشر على المخاطر والسيولة.',
      '4) التزم بسقف تركز السهم الواحد (30%) وأولوية الالتزامات القريبة (الزكاة/الأقساط) قبل أي تعزيز هجومي.',
      '5) اكتب بلغة عربية تنفيذية مهنية مباشرة ومختصرة بدون مقدمات أو حشو أو عبارات إنشائية.'
    ].join('\n');
  }

  async function callStructured(opts){
    var key = getApiKey();
    if (!key) {
      var noKey = new Error('لم يتم حفظ مفتاح Gemini بعد. افتح صفحة اليومي ← المحلل المالي الذكي الشامل لحفظه مرة واحدة وسيتفعل في كل الصفحات تلقائياً.');
      noKey.code = 'NO_KEY';
      throw noKey;
    }
    var snapshot = buildSuiteSnapshot(opts.extraContext || {});
    var sysText = buildSystemPrompt(opts.pageLabel || opts.pageId || 'المنظومة', opts.focusPrompt || '');
    var schema = {
      type: 'OBJECT',
      required: ['verdict', 'confidence', 'topDecisions', 'alerts', 'nextAction'],
      properties: {
        verdict: { type: 'STRING', description: 'حكم تنفيذي حاسم من 2 إلى 3 جمل يربط الأرقام الحقيقية مباشرة.' },
        confidence: { type: 'STRING', enum: ['عالية', 'متوسطة', 'منخفضة'] },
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
            contents: [{ parts: [{ text: JSON.stringify(snapshot) }] }],
            generationConfig: {
              temperature: 0,
              maxOutputTokens: 3072,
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
      '.mfg-card{margin:14px 0;padding:14px;border-radius:18px;background:rgba(10,20,38,.88);border:1px solid rgba(56,189,248,.28);box-shadow:0 12px 30px rgba(0,0,0,.28);color:#e6eef9;font-family:inherit;direction:rtl;text-align:right;min-width:0;max-width:100%;box-sizing:border-box;overflow:hidden}',
      ':root[data-theme="light"] .mfg-card{background:#f8fbff;border-color:rgba(14,116,144,.25);color:#0f172a;box-shadow:0 8px 20px rgba(15,23,42,.08)}',
      '.mfg-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px}',
      '.mfg-title{font-weight:800;font-size:14px;display:flex;align-items:center;gap:6px;min-width:0}',
      '.mfg-badge{font-size:11px;font-weight:700;padding:3px 9px;border-radius:999px;background:rgba(16,185,129,.16);color:#34d399;border:1px solid rgba(16,185,129,.35);white-space:nowrap}',
      '.mfg-badge.warn{background:rgba(245,158,11,.16);color:#fbbf24;border-color:rgba(245,158,11,.35)}',
      '.mfg-sub{font-size:12px;opacity:.8;margin:0 0 10px;line-height:1.55}',
      '.mfg-actions{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px}',
      '.mfg-btn{appearance:none;border:0;border-radius:12px;padding:9px 13px;font-size:12.5px;font-weight:700;cursor:pointer;font-family:inherit;display:inline-flex;align-items:center;gap:6px;transition:transform .12s,opacity .15s}',
      '.mfg-btn:active{transform:scale(.98)}',
      '.mfg-btn.primary{background:linear-gradient(135deg,#22d3ee,#0ea5e9);color:#04121f;flex:1 1 170px;justify-content:center}',
      '.mfg-btn.ghost{background:rgba(148,163,184,.14);color:inherit;border:1px solid rgba(148,163,184,.28)}',
      '.mfg-btn:disabled{opacity:.6;cursor:wait}',
      '.mfg-body{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;margin-top:8px}',
      '.mfg-box{padding:11px 12px;border-radius:13px;background:rgba(15,23,42,.55);border:1px solid rgba(148,163,184,.18);min-width:0;overflow-wrap:anywhere;line-height:1.6;font-size:12.5px}',
      ':root[data-theme="light"] .mfg-box{background:#ffffff;border-color:rgba(15,23,42,.1)}',
      '.mfg-box.urg{border-right:3px solid #f43f5e}',
      '.mfg-box.imp{border-right:3px solid #f59e0b}',
      '.mfg-box.mon{border-right:3px solid #38bdf8}',
      '.mfg-pill{display:inline-block;font-size:10.5px;font-weight:700;padding:2px 8px;border-radius:999px;margin-bottom:4px;background:rgba(56,189,248,.16);color:#7dd3fc}',
      '.mfg-pill.urg{background:rgba(244,63,94,.18);color:#fda4af}',
      '.mfg-pill.imp{background:rgba(245,158,11,.18);color:#fcd34d}',
      ':root[data-theme="light"] .mfg-pill.urg{color:#be123c}',
      ':root[data-theme="light"] .mfg-pill.imp{color:#b45309}',
      ':root[data-theme="light"] .mfg-pill{color:#0369a1}',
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
    html.push('<div>' + richNums(d.verdict || '') + '</div>');
    html.push('</div>');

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
    var lines = ['🤖 تحليل Gemini الذكي — ' + pageLabel + ' (' + (record.model || '') + ')'];
    lines.push('الموثوقية: ' + (d.confidence || ''));
    lines.push('\nالخلاصة:\n' + (d.verdict || ''));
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
      '<p class="mfg-sub">' + esc(opts.subtitle || 'يقرأ أرقام الصفحة والمنظومة الحية لإصدار قرارات وتوصيات وتنبيهات رقمية دقيقة بمستوى احترافي.') + '</p>',
      '<div class="mfg-actions">',
        '<button type="button" class="mfg-btn primary" data-mfg-run>✨ تحليل القرارات والتنبيهات الآن</button>',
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
    var copyBtn = card.querySelector('[data-mfg-copy]');
    var badgeEl = card.querySelector('[data-mfg-status]');
    var lastRec = getCache()[opts.pageId] || null;
    if (lastRec) renderRecord(outEl, lastRec);

    runBtn.addEventListener('click', async function(){
      var keyNow = getApiKey();
      badgeEl.className = 'mfg-badge ' + (keyNow ? '' : 'warn');
      badgeEl.textContent = keyNow ? 'Gemini تلقائي ✓' : 'مفتاح Gemini غير مربوط';
      runBtn.disabled = true;
      var oldTxt = runBtn.textContent;
      runBtn.textContent = '⏳ جارٍ التحليل الرقمي...';
      try {
        var extra = (typeof opts.buildExtraContext === 'function') ? (opts.buildExtraContext() || {}) : {};
        var rec = await callStructured({
          pageId: opts.pageId,
          pageLabel: opts.pageLabel || opts.title || opts.pageId,
          focusPrompt: opts.focusPrompt || '',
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

  window.mfGemini = {
    __v: 1,
    hasKey: function(){ return !!getApiKey(); },
    getModel: getModel,
    buildSuiteSnapshot: buildSuiteSnapshot,
    callStructured: callStructured,
    mountPanel: mountPanel,
    getPageCache: function(pageId){ return getCache()[pageId] || null; }
  };
})();
