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
    s=s.replace(/(?<!\d)(20\d{2})[-\/](\d{2})[-\/](\d{2})(?!\d)/g,function(m,y,mo,d){
      if(!isMonth(mo)||!isDay(d))return m;
      return LRI+d+'/'+mo+'/'+y+PDI;
    });

    // 3. DD-MM-YYYY -> LRI DD/MM/YYYY PDI
    s=s.replace(/(?<!\d)(\d{2})-(\d{2})-(20\d{2})(?!\d)/g,function(m,d,mo,y){
      if(!isDay(d)||!isMonth(mo))return m;
      return LRI+d+'/'+mo+'/'+y+PDI;
    });

    // 4. Existing DD/MM/YYYY (already in target order!) -> isolate strictly LTR without swapping
    s=s.replace(/(?<![\u2066\d])(\d{2})\/(\d{2})\/(20\d{2})(?![\u2069\d])/g,function(m,d,mo,y){
      if(!isDay(d)||!isMonth(mo))return m;
      return LRI+d+'/'+mo+'/'+y+PDI;
    });

    // 5. Standalone YYYY-MM (e.g. 2026-12) -> LRI MM/YYYY PDI
    s=s.replace(/(?<![\u2066\d\/-])(20\d{2})-(\d{2})(?![\u2069\d\/-])/g,function(m,y,mo){
      if(!isMonth(mo))return m;
      return LRI+mo+'/'+y+PDI;
    });

    // 6. Standalone MM-DD (e.g. 12-17, 12-13) -> LRI DD/MM PDI (never touch ranges like 15-20% or 10-12ج)
    s=s.replace(/(?<![\u2066\d\/-])(\d{2})-(\d{2})(?![\u2069\d\/\-%KMB])/g,function(m,mo,d){
      if(!isMonth(mo)||!isDay(d))return m;
      return LRI+d+'/'+mo+PDI;
    });

    // 6b. Existing MM/YYYY -> isolate strictly LTR without swapping
    s=s.replace(/(?<![\u2066\d\/])(\d{2})\/(20\d{2})(?![\u2069\d\/])/g,function(m,mo,y){
      if(!isMonth(mo))return m;
      return LRI+mo+'/'+y+PDI;
    });

    // 6c. Existing DD/MM -> isolate strictly LTR without swapping
    s=s.replace(/(?<![\u2066\d\/])(\d{2})\/(\d{2})(?![\u2069\d\/])/g,function(m,d,mo){
      if(!isDay(d)||!isMonth(mo))return m;
      return LRI+d+'/'+mo+PDI;
    });

    // 7. Standalone HH:MM[:SS] -> LRI HH:MM[:SS] PDI
    s=s.replace(/(?<![\u2066\d:])(\d{1,2}:\d{2}(?::\d{2})?)(?![\u2069\d:])/g,function(m,t){
      return LRI+t+PDI;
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
