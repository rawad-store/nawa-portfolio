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
