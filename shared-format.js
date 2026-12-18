/* محفظتي وبصيرة — المحرك المشترك للتنسيق والأمان (v38) */
(function(){
  'use strict';
  if(window.__mfFmtV34)return;
  window.__mfFmtV34=true;

  var LRI='\u2066',PDI='\u2069';
  var SKIP={SCRIPT:1,STYLE:1,TEXTAREA:1,INPUT:1,SELECT:1,OPTION:1,CODE:1,PRE:1,NOSCRIPT:1,SVG:1,PATH:1,TEXT:1,TSPAN:1};

  // Convert Arabic-Indic & Extended Arabic-Indic digits to Western 0-9
  function toEnDigits(s){
    return s
      .replace(/[\u0660-\u0669]/g,function(c){return String(c.charCodeAt(0)-0x0660)})
      .replace(/[\u06F0-\u06F9]/g,function(c){return String(c.charCodeAt(0)-0x06F0)})
      .replace(/\u066B/g,'.')
      .replace(/\u066C/g,',');
  }

  function isMonth(m){var n=+m;return n>=1&&n<=12}
  function isDay(d){var n=+d;return n>=1&&n<=31}

  function formatText(raw){
    if(!raw)return raw;
    // Strip any prior isolates so function is 100% idempotent
    var s=raw.replace(/[\u2066\u2069]/g,'');
    // 1. Normalize Arabic-Indic digits to Western digits
    if(/[\u0660-\u0669\u06F0-\u06F9]/.test(s)) s=toEnDigits(s);
    // Quick exit if no date/time separator exists
    if(!/\d[:\/-]\d/.test(s)) return s;

    // 2. YYYY-MM-DD or YYYY/MM/DD (with optional HH:MM[:SS]) -> LRI DD/MM/YYYY [HH:MM[:SS]] PDI
    s=s.replace(/(^|[^\d])(20\d{2})[-\/](\d{2})[-\/](\d{2})(?!\d)/g,function(m,p,y,mo,d){
      if(!isMonth(mo)||!isDay(d))return m;
      return p+LRI+d+'/'+mo+'/'+y+PDI;
    });

    // 3. DD-MM-YYYY -> LRI DD/MM/YYYY PDI
    s=s.replace(/(^|[^\d])(\d{2})-(\d{2})-(20\d{2})(?!\d)/g,function(m,p,d,mo,y){
      if(!isDay(d)||!isMonth(mo))return m;
      return p+LRI+d+'/'+mo+'/'+y+PDI;
    });

    // 4. Existing DD/MM/YYYY (already in target order!) -> isolate strictly LTR without swapping
    s=s.replace(/(^|[^\u2066\d])(\d{2})\/(\d{2})\/(20\d{2})(?![\u2069\d])/g,function(m,p,d,mo,y){
      if(!isDay(d)||!isMonth(mo))return m;
      return p+LRI+d+'/'+mo+'/'+y+PDI;
    });

    // 5. Standalone YYYY-MM (e.g. 2026-12) -> LRI MM/YYYY PDI
    s=s.replace(/(^|[^\u2066\d\/-])(20\d{2})-(\d{2})(?![\u2069\d\/-])/g,function(m,p,y,mo){
      if(!isMonth(mo))return m;
      return p+LRI+mo+'/'+y+PDI;
    });

    // 6. Standalone MM-DD (e.g. 12-17, 12-13) -> LRI DD/MM PDI (never touch ranges like 15-20% or 10-12ج)
    s=s.replace(/(^|[^\u2066\d\/-])(\d{2})-(\d{2})(?![\u2069\d\/\-%KMB])/g,function(m,p,mo,d){
      if(!isMonth(mo)||!isDay(d))return m;
      return p+LRI+d+'/'+mo+PDI;
    });

    // 6b. Existing MM/YYYY -> isolate strictly LTR without swapping
    s=s.replace(/(^|[^\u2066\d\/])(\d{2})\/(20\d{2})(?![\u2069\d\/])/g,function(m,p,mo,y){
      if(!isMonth(mo))return m;
      return p+LRI+mo+'/'+y+PDI;
    });

    // 6c. Existing DD/MM -> isolate strictly LTR without swapping
    s=s.replace(/(^|[^\u2066\d\/])(\d{2})\/(\d{2})(?![\u2069\d\/])/g,function(m,p,d,mo){
      if(!isDay(d)||!isMonth(mo))return m;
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
  function scan(root){
    if(!root)return;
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
  }

  function sched(){
    if(pending)return;
    pending=true;
    var run=function(){pending=false;try{scan(document.body)}catch(_){}};
    if(window.requestIdleCallback)requestIdleCallback(run,{timeout:250});
    else setTimeout(run,50);
  }

  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',sched,{once:true});
  else sched();

  try{
    var mo=new MutationObserver(function(muts){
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

  function safeJsonParse(raw, fallback) {
    try { return raw ? JSON.parse(raw) : fallback; } catch (_) { return fallback; }
  }

  window.mfGetUnifiedInflation = function() {
    var autoInf = safeJsonParse(localStorage.getItem('mf_inf_auto_v1'), null);
    var wlt = safeJsonParse(localStorage.getItem('wlt1'), null);
    var macroInf = wlt && wlt.allocAuto && wlt.allocAuto.macro ? Number(wlt.allocAuto.macro.egyptInf) : NaN;
    var autoRate = autoInf ? Number(autoInf.rate) : NaN;
    if (Number.isFinite(autoRate) && autoRate > 0) return { rate: autoRate, source: autoInf.src || 'auto', year: autoInf.year || '' };
    if (Number.isFinite(macroInf) && macroInf > 0) return { rate: macroInf, source: 'macro', year: (wlt.allocAuto.macro.asOf || '').slice(0, 4) };
    return null;
  };

  window.mfReconcileSuiteData = function() {
    try {
      // 1. Reconcile today's mf_daily_companion_v1 with latest wlt1 snapshot & basira total
      var wlt = safeJsonParse(localStorage.getItem('wlt1'), null);
      var bs = safeJsonParse(localStorage.getItem('basira_egx_state_v1'), null);
      if (wlt && Array.isArray(wlt.snaps) && wlt.snaps.length) {
        var latest = wlt.snaps[wlt.snaps.length - 1];
        if (latest && latest.d && Number(latest.t) > 0) {
          var compList = safeJsonParse(localStorage.getItem('mf_daily_companion_v1'), []);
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
            if (Number(c.gold) > 0) entry.mfGold = Math.round(c.gold);
            if (Number(c.cash) > 0) entry.mfCash = Math.round(c.cash);
            if (Number(c.cert) > 0) entry.mfCert = Math.round(c.cert);
            localStorage.setItem('mf_daily_companion_v1', JSON.stringify(compList.slice(-365)));
          }
        }
      }

      // 2. Keep flows keys aligned with the richest non-empty flows list (basira is primary source)
      var bsFlows = (bs && Array.isArray(bs.flows)) ? bs.flows : [];
      var uFlows = safeJsonParse(localStorage.getItem('u_flows_v1'), []);
      var mFlows = safeJsonParse(localStorage.getItem('mf_egx_flows_v1'), []);
      var best = [bsFlows, uFlows, mFlows].reduce(function(a, b){
        return (Array.isArray(b) && b.length > a.length) ? b : a;
      }, []);
      if (best.length > 0) {
        var bestJson = JSON.stringify(best);
        if (Array.isArray(uFlows) && uFlows.length < best.length) localStorage.setItem('u_flows_v1', bestJson);
        if (Array.isArray(mFlows) && mFlows.length < best.length) localStorage.setItem('mf_egx_flows_v1', bestJson);
      }
    } catch (_) {}
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function(){ setTimeout(window.mfReconcileSuiteData, 800); });
  } else {
    setTimeout(window.mfReconcileSuiteData, 800);
  }
})();


/* محرك التوقيت والتواريخ الموحد بتوقيت القاهرة (Africa/Cairo) — v42 */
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
      var h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hour12: false }).format(d)); return isFinite(h) ? (h % 24) : 0;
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
      return new Intl.DateTimeFormat('ar-EG', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: true }).format(d);
    } catch (_) {
      return new Date(ts || Date.now()).toLocaleTimeString('ar-EG');
    }
  };

  window.mfFmtDateTimeCairo = function(ts) {
    try {
      var d = ts ? new Date(ts) : new Date();
      return new Intl.DateTimeFormat('ar-EG', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true }).format(d);
    } catch (_) {
      return new Date(ts || Date.now()).toLocaleString('ar-EG');
    }
  };
})();


/* تحسينات بصرية وتفاعلية خفيفة موحدة (tabular-nums + focus-visible + حركة ناعمة) — v44 */
(function(){
  'use strict';
  if (document.getElementById('mf-suite-polish-v44')) return;
  function inject(){
    if (document.getElementById('mf-suite-polish-v44') || !document.head) return;
    var st = document.createElement('style');
    st.id = 'mf-suite-polish-v44';
    st.textContent = [
      'html{scroll-behavior:smooth}',
      'bdi,.kpi,.k b,.hero>b,td,.num,.priv{font-variant-numeric:tabular-nums}',
      'a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible,summary:focus-visible{outline:2px solid #2dd4bf;outline-offset:2px;border-radius:8px}',
      '@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}*{transition-duration:.01ms!important;animation-duration:.01ms!important}}'
    ].join('\n');
    document.head.appendChild(st);
  }
  if (document.head) inject();
  else document.addEventListener('DOMContentLoaded', inject);
})();
