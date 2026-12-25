import{j as e,h as P,X as S,r as i,E as z,U as L}from"./system-C2a3ss3x.js";import{dn as M,ci as H,dp as T,dq as F,dj as $}from"./appEntry-I8uzRfez.js";import{s as X}from"./sanitizeQuestionHtml-B2n5FT-l.js";import{g as Y,f as G,s as B}from"./sprAnswerGrading-L6ECXRSc.js";i.createContext(null);function ue({letter:t,content:s,selected:r,className:a="",disabled:n,onSelect:u,feedback:c,groupName:x}){const o=a.includes("correct-answer")&&!a.includes("incorrect-answer")?"correct":a.includes("incorrect-answer")?"incorrect":void 0,d=e.jsxs(e.Fragment,{children:[e.jsx("span",{className:"option-letter",children:o==="correct"?e.jsx(P,{"aria-hidden":"true"}):o==="incorrect"?e.jsx(S,{"aria-hidden":"true"}):t}),e.jsxs("span",{className:"study-answer-copy",children:[e.jsx("span",{className:"quiz-content-text answer-rich-text",dangerouslySetInnerHTML:{__html:X(s,{allowLinks:!1})}}),c&&e.jsx("span",{className:"sr-only",children:c})]})]}),g=`question-option study-answer ${a}`;return x?e.jsxs("label",{className:g,"data-feedback":o,children:[e.jsx("input",{type:"radio",className:"sr-only",name:x,value:t,checked:r,onChange:u}),d]}):e.jsx("button",{className:g,"data-feedback":o,type:"button","aria-pressed":r,disabled:n,onClick:u,children:d})}const pe=`
        /* HTML content styling for passages, questions, and explanations */
        .quiz-content-text ul {
          list-style-type: disc;
          margin-left: 1.5rem;
          margin-top: 0.5rem;
          margin-bottom: 0.5rem;
        }
        .quiz-content-text ol {
          list-style-type: decimal;
          margin-left: 1.5rem;
          margin-top: 0.5rem;
          margin-bottom: 0.5rem;
        }
        .quiz-content-text li {
          margin-bottom: 0.25rem;
        }
        .quiz-content-text p {
          margin-bottom: 0.5rem;
        }
        .question-option .quiz-content-text p {
          margin-bottom: 0;
        }
        .quiz-content-text strong {
          font-weight: 600;
        }
        .quiz-content-text em {
          font-style: italic;
        }
        .quiz-content-text u {
          text-decoration: underline;
        }
        .quiz-content-text table {
          border-collapse: collapse;
          width: auto;
          max-width: 100%;
          margin: 0.75rem auto;
          display: table;
        }
        .quiz-content-text th,
        .quiz-content-text td {
          border: 1px solid var(--ps-line-strong);
          padding: 3px 8px;
          vertical-align: middle;
        }
        .quiz-content-text th {
          font-weight: normal;
        }
        .quiz-content-text table strong,
        .quiz-content-text table b {
          font-weight: 600;
        }
        .quiz-content-text figure.table {
          display: block;
          overflow-x: auto;
          max-width: 100%;
        }
        .quiz-passage-hl-yellow { background-color: rgba(254, 240, 138, 0.9); color: inherit; }
        .quiz-passage-hl-pink { background-color: rgba(252, 231, 243, 0.95); color: inherit; }
        .quiz-passage-hl-blue { background-color: rgba(219, 234, 254, 0.95); color: inherit; }
        .quiz-passage-text mark { padding: 0 1px; border-radius: 2px; }
        .quiz-passage-annotate-active .quiz-passage-text { cursor: text; user-select: text; }
        .quiz-split-divider {
          flex-shrink: 0;
          width: 6px;
          cursor: col-resize;
          background: var(--line);
          transition: background 0.15s;
          position: relative;
          z-index: 2;
          touch-action: none;
        }
        .quiz-split-divider:hover,
        .quiz-split-divider.quiz-split-divider--active {
          background: var(--muted-soft);
        }
        .quiz-split-divider::after {
          content: '';
          position: absolute;
          top: 0;
          bottom: 0;
          left: -5px;
          right: -5px;
        }
        .quiz-annotate-popover {
          position: absolute;
          top: calc(100% + 8px);
          right: 0;
          z-index: 80;
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 8px 10px;
          border-radius: 14px;
          background: var(--paper);
          border: 1px solid var(--line);
          box-shadow: 0 10px 28px rgba(11, 11, 10, 0.14);
          white-space: nowrap;
        }
        .quiz-annotate-popover::before {
          content: '';
          position: absolute;
          top: -5px;
          right: 20px;
          width: 10px;
          height: 10px;
          background: var(--paper);
          border-left: 1px solid var(--line);
          border-top: 1px solid var(--line);
          transform: rotate(45deg);
        }
        .quiz-annotate-popover__swatch {
          width: 20px;
          height: 20px;
          border-radius: 999px;
          border: 2px solid var(--line);
          cursor: pointer;
          padding: 0;
        }
        .quiz-annotate-popover__swatch[aria-pressed="true"] {
          border-color: var(--ink);
        }
`,q="satlog:quizPassageSplitPercent",xe={yellow:"quiz-passage-hl-yellow",pink:"quiz-passage-hl-pink",blue:"quiz-passage-hl-blue"};function me(){try{const t=Number(localStorage.getItem(q));if(Number.isFinite(t)&&t>=22&&t<=78)return t}catch{}return 50}function he(t,s){const r=Math.min(50,Math.max(22,240/s*100));return Math.min(100-r,Math.max(r,t))}function fe(t){try{localStorage.setItem(q,String(Math.round(t)))}catch{}}function U(t,s){const r=document.createElement("mark");r.className=s;try{t.surroundContents(r)}catch{const a=t.extractContents();r.appendChild(a),t.insertNode(r)}}function ge(t,s){const r=window.getSelection();if(!r||r.rangeCount===0||r.isCollapsed)return!1;const a=r.getRangeAt(0);return t.contains(a.commonAncestorContainer)?(U(a,s),r.removeAllRanges(),!0):!1}const be=({popoverRef:t,color:s,onColor:r,onClear:a})=>e.jsxs("div",{ref:t,className:"quiz-annotate-popover",role:"toolbar","aria-label":"Highlight colors",children:[["yellow","pink","blue"].map(n=>e.jsx("button",{type:"button","aria-label":`${n} highlight`,"aria-pressed":s===n,onClick:()=>r(n),className:"quiz-annotate-popover__swatch",style:{background:n==="yellow"?"rgba(254, 240, 138, 0.95)":n==="pink"?"rgba(252, 231, 243, 0.95)":"rgba(219, 234, 254, 0.95)"}},n)),e.jsx("button",{type:"button",onClick:a,className:"app-btn-ghost text-[11px]",style:{padding:"2px 8px",minHeight:24},children:"Clear"})]}),ve=({letter:t,eliminated:s,disabled:r,onToggle:a})=>e.jsx("button",{type:"button",className:"exam-eliminate","aria-pressed":s,disabled:r,"aria-label":s?`Restore option ${t}`:`Eliminate option ${t}`,title:s?"Restore answer choice":"Eliminate answer choice",onClick:a,children:s?e.jsx(L,{size:17,"aria-hidden":"true"}):e.jsx("span",{"aria-hidden":"true",children:t})}),ye=({number:t,flagged:s,onFlag:r,canEliminate:a,eliminating:n,onEliminating:u})=>e.jsxs("div",{className:"quiz-question-toolbar flex items-stretch w-full flex-shrink-0",style:{borderBottom:"1px solid var(--line)",minHeight:30},children:[e.jsx("span",{className:"quiz-question-toolbar__number text-[11px] sm:text-xs font-semibold px-2.5 py-1 flex items-center justify-center",style:{background:"var(--ink)",color:"var(--paper)",letterSpacing:"0.08em",fontFamily:"var(--font-display), Georgia, serif",minWidth:"2rem"},children:t}),e.jsxs("div",{className:"quiz-question-toolbar__actions flex flex-1 items-center justify-between gap-2 pl-2 pr-2 py-0.5",style:{background:"var(--paper-warm)"},children:[e.jsxs("button",{type:"button",onClick:r,"aria-pressed":s,className:"quiz-question-toolbar__chip text-[11px] sm:text-xs flex items-center transition-colors duration-300 rounded-full px-2 py-0.5",style:{color:s?"var(--accent)":"var(--ink-soft)",background:"transparent"},children:[e.jsx(z,{size:15,fill:s?"currentColor":"none","aria-hidden":"true"}),e.jsx("span",{children:"Mark for Review"})]}),a&&e.jsx("button",{type:"button",className:"exam-elimination-toggle","aria-pressed":n,"aria-label":"Eliminate answers",title:"Eliminate answers",onClick:u,children:e.jsxs("svg",{width:"22",height:"22",viewBox:"0 0 24 24",fill:"none","aria-hidden":"true",children:[e.jsx("circle",{cx:"12",cy:"12",r:"9",stroke:"currentColor",strokeWidth:"1.5"}),e.jsx("path",{d:"m9 15 3-7 3 7m-5-2h4M3 17 21 7",stroke:"currentColor",strokeWidth:"1.5",strokeLinecap:"round",strokeLinejoin:"round"})]})})]})]}),we=()=>e.jsxs("div",{className:"study-question-legend","aria-label":"Question status legend",children:[e.jsx("span",{"data-kind":"current",children:"Current"}),e.jsx("span",{"data-kind":"answered",children:"Answered"}),e.jsx("span",{"data-kind":"unanswered",children:"Unanswered"}),e.jsxs("span",{children:[e.jsx(z,{size:13,className:"study-quiz-bookmark",fill:"currentColor","aria-hidden":"true"})," Marked for review"]})]}),je=t=>{const s=t.currentTarget,r=Array.from(s.querySelectorAll("button")),a=r.indexOf(t.target);if(a<0)return;const n=getComputedStyle(s).gridTemplateColumns.split(" ").length,c={ArrowLeft:-1,ArrowRight:1,ArrowUp:-n,ArrowDown:n}[t.key];c!==void 0&&(t.preventDefault(),r[a+c]?.focus())},ke=t=>!t||typeof t!="string"?t:t.replace(/^[A-Da-d]\)\s*/,"");function W(t){return t==="correct"?{borderColor:"#3F5A2A",background:"var(--section-subtle, rgba(63,90,42,0.08))",color:"var(--ink)"}:t==="incorrect"?{borderColor:"#8C2E1E",background:"var(--paper)",color:"var(--ink)"}:{borderColor:"var(--line)",background:"var(--paper)",color:"var(--ink)"}}function Ne({value:t="",onChange:s,disabled:r=!1,placeholder:a="Enter your answer",id:n,feedback:u=null}){const[c,x]=i.useState(!1),o=W(u),d=String(t??""),g=Y(d),h=i.useCallback(v=>{const m=v.target.value,b=G(m);x(B(m,b)),s?.(b)},[s]);return e.jsxs("div",{className:"spr-math-input space-y-3",children:[e.jsxs("div",{children:[e.jsx("label",{htmlFor:n,className:"block text-xs app-eyebrow m-0 mb-2",style:{color:"var(--muted)",letterSpacing:"0.08em"},children:"Enter your answer"}),e.jsx("input",{id:n,type:"text",inputMode:"decimal",autoComplete:"off",spellCheck:!1,maxLength:g,className:"spr-plain-input w-full max-w-md min-h-[44px] px-3 py-2 rounded border text-base font-mono tracking-wide",style:{...o,borderWidth:1,borderStyle:"solid",fontFamily:"ui-monospace, SFMono-Regular, Menlo, monospace"},value:d,onChange:h,disabled:r,placeholder:a,"aria-label":"Student-produced response answer","aria-describedby":n?`${n}-overview`:void 0}),c?e.jsx("p",{className:"text-xs m-0 mt-1.5",style:{color:"var(--muted)"},role:"status",children:"Only numbers, a decimal point, a slash, or a leading negative sign are allowed."}):null]}),e.jsxs("div",{id:n?`${n}-overview`:void 0,className:"spr-answer-overview rounded border px-3 py-2.5 max-w-md",style:{borderColor:"var(--line)",background:"var(--surface-header, #f7f7f5)",fontFamily:"ui-monospace, SFMono-Regular, Menlo, monospace"},children:[e.jsx("p",{className:"text-[10px] app-eyebrow m-0 mb-1",style:{color:"var(--muted)",letterSpacing:"0.1em"},children:"Your answer"}),e.jsx("p",{className:"text-base m-0 min-h-[1.25rem] tracking-wide",style:{color:d?"var(--ink)":"var(--muted)"},"aria-live":"polite",children:d||"No answer entered"})]})]})}function Ce({compact:t=!1}){const s=t?"0.8125rem":"0.875rem",r=t?"1rem":"1.0625rem",a=t?"0.6875rem":"0.75rem";return e.jsxs("div",{className:"spr-directions-panel",style:{color:"var(--ps-ink)",fontFamily:'var(--font-display), "Times New Roman", Times, serif',fontSize:s,lineHeight:1.55},children:[e.jsx("h2",{className:"m-0 mb-4 font-bold",style:{fontSize:r,color:"var(--ps-ink)",lineHeight:1.3},children:"Student-produced response directions"}),e.jsxs("ul",{className:"m-0 pl-5 space-y-2.5",style:{listStyleType:"disc",color:"var(--ps-ink)"},children:[e.jsxs("li",{children:["If you find ",e.jsx("strong",{children:"more than one correct answer"}),", enter only one answer."]}),e.jsxs("li",{children:["You can enter up to ",e.jsx("strong",{children:"5 characters"})," for a ",e.jsx("strong",{children:"positive"})," answer and up to"," ",e.jsx("strong",{children:"6 characters"})," (including the negative sign) for a ",e.jsx("strong",{children:"negative"})," answer."]}),e.jsxs("li",{children:["If your answer is a ",e.jsx("strong",{children:"fraction"})," that doesn't fit in the provided space, enter the decimal equivalent."]}),e.jsxs("li",{children:["If your answer is a ",e.jsx("strong",{children:"decimal"})," that doesn't fit in the provided space, enter it by truncating or rounding at the fourth digit."]}),e.jsxs("li",{children:["If your answer is a ",e.jsx("strong",{children:"mixed number"})," (such as 3½), enter it as an improper fraction (7/2) or its decimal equivalent (3.5)."]}),e.jsxs("li",{children:["Don't enter ",e.jsx("strong",{children:"symbols"})," such as a percent sign, comma, or dollar sign."]})]}),e.jsxs("div",{className:"mt-5",children:[e.jsx("p",{className:"m-0 mb-2 font-bold text-center",style:{fontSize:r,color:"var(--ps-ink)"},children:"Examples"}),e.jsx("div",{className:"overflow-x-auto",children:e.jsxs("table",{className:"w-full border-collapse",style:{fontSize:a,fontFamily:'ui-monospace, "Courier New", monospace',color:"var(--ps-ink)"},children:[e.jsx("thead",{children:e.jsxs("tr",{children:[e.jsx("th",{className:"font-bold text-left py-1.5 px-2",style:{border:"1px solid var(--ps-ink)"},children:"Answer"}),e.jsx("th",{className:"font-bold text-left py-1.5 px-2",style:{border:"1px solid var(--ps-ink)"},children:"Acceptable ways to enter answer"}),e.jsx("th",{className:"font-bold text-left py-1.5 px-2",style:{border:"1px solid var(--ps-ink)"},children:"Unacceptable: will NOT receive credit"})]})}),e.jsxs("tbody",{children:[e.jsxs("tr",{children:[e.jsx("td",{className:"align-top py-2 px-2",style:{border:"1px solid var(--ps-ink)"},children:"3.5"}),e.jsxs("td",{className:"align-top py-2 px-2",style:{border:"1px solid var(--ps-ink)"},children:["3.5",e.jsx("br",{}),"3.50",e.jsx("br",{}),"7/2"]}),e.jsxs("td",{className:"align-top py-2 px-2",style:{border:"1px solid var(--ps-ink)"},children:["31/2",e.jsx("br",{}),"3 1/2"]})]}),e.jsxs("tr",{children:[e.jsx("td",{className:"align-top py-2 px-2",style:{border:"1px solid var(--ps-ink)"},children:"⅔"}),e.jsxs("td",{className:"align-top py-2 px-2",style:{border:"1px solid var(--ps-ink)"},children:["2/3",e.jsx("br",{}),".6666",e.jsx("br",{}),".6667",e.jsx("br",{}),"0.666",e.jsx("br",{}),"0.667"]}),e.jsxs("td",{className:"align-top py-2 px-2",style:{border:"1px solid var(--ps-ink)"},children:["0.66",e.jsx("br",{}),".66",e.jsx("br",{}),"0.67",e.jsx("br",{}),".67"]})]}),e.jsxs("tr",{children:[e.jsx("td",{className:"align-top py-2 px-2",style:{border:"1px solid var(--ps-ink)"},children:"−⅓"}),e.jsxs("td",{className:"align-top py-2 px-2",style:{border:"1px solid var(--ps-ink)"},children:["-1/3",e.jsx("br",{}),"-.3333",e.jsx("br",{}),"-0.333"]}),e.jsxs("td",{className:"align-top py-2 px-2",style:{border:"1px solid var(--ps-ink)"},children:["-.33",e.jsx("br",{}),"-0.33"]})]})]})]})})]})]})}const O="https://www.desmos.com/api/v1.9/calculator.js";let N=null;function Q(t){return typeof window<"u"&&window.Desmos?Promise.resolve(window.Desmos):(N||(N=new Promise((s,r)=>{const a=document.createElement("script"),n=`?apiKey=${encodeURIComponent(t)}`;a.src=`${O}${n}`,a.async=!0,a.onload=()=>{window.Desmos?s(window.Desmos):r(new Error("Desmos API failed to load"))},a.onerror=()=>r(new Error("Desmos API script failed")),document.head.appendChild(a)})),N)}function J(){const t=i.useRef(null),s=i.useRef(null),[r,a]=i.useState("loading"),n="871959681d824099bd4fea4b907f32ff";return i.useEffect(()=>{let u=!1;if(t.current)return Q(n).then(x=>{u||!t.current||(s.current?.destroy?.(),s.current=x.GraphingCalculator(t.current,{expressions:!0,settingsMenu:!0,zoomButtons:!0,border:!1,keypad:!0}),a("ready"))}).catch(()=>{u||a("error")}),()=>{u=!0,s.current?.destroy?.(),s.current=null}},[n]),r==="no-key"?e.jsxs("div",{className:"flex flex-col items-center justify-center h-full min-h-[200px] px-4 text-center text-sm",style:{color:"var(--muted)",background:"var(--ps-tray)"},children:[e.jsx(M,{size:22,className:"mb-2","aria-hidden":"true"}),e.jsx("p",{className:"m-0 font-medium",style:{color:"var(--ink)"},children:"Graphing calculator"}),e.jsx("p",{className:"m-0 mt-2 max-w-xs",children:"Graphing is unavailable. You can still use the Scientific tab."})]}):r==="error"?e.jsx("div",{className:"flex items-center justify-center h-full min-h-[200px] text-sm",style:{color:"var(--muted)"},children:"Could not load Desmos calculator."}):e.jsx("div",{ref:t,className:"desmos-graph-host w-full h-full min-h-[240px]",style:{background:"#fff"}})}const V="/assets/sat-reference-sheet-CwattDBK.png";function Z(){return e.jsx("div",{className:"sat-reference-sheet h-full min-h-0 flex items-start justify-center bg-white p-2",children:e.jsx("img",{src:V,alt:"SAT Math reference sheet",className:"max-w-full h-auto object-contain select-none",draggable:!1})})}function K(t){const s=String(t??"").trim();if(!s)return null;let r=s.replace(/×/g,"*").replace(/÷/g,"/").replace(/π/g,"Math.PI").replace(/\^/g,"**");if(!/^[0-9+\-*/().\s*Math.PIsqrt]+$/.test(r.replace(/Math\.PI/g,"").replace(/sqrt/g,"")))return null;r=r.replace(/sqrt\(([^)]+)\)/g,"Math.sqrt($1)");try{const a=Function(`"use strict"; return (${r})`)();if(typeof a=="number"&&Number.isFinite(a))return Math.abs(a)>=1e10||Math.abs(a)<1e-6&&a!==0?a.toExponential(6):String(Math.round(a*1e10)/1e10)}catch{return null}return null}const ee=[["RAD","π","(",")","C"],["sin","cos","tan","√","⌫"],["x²","x³","1/x","±","/"],["7","8","9","*","MS"],["4","5","6","-","MR"],["1","2","3","+","MC"],["0",".","EE","=","Enter"]];function te(){const[t,s]=i.useState("0"),[r,a]=i.useState(null),n=i.useCallback(o=>{s(d=>d==="0"&&!/^[\.)]$/.test(o)?o:d+o)},[]),u=i.useCallback(()=>s("0"),[]),c=i.useCallback(()=>{s(o=>o.length<=1?"0":o.slice(0,-1))},[]),x=i.useCallback(o=>{if(o==="C")return u();if(o==="⌫")return c();if(o==="="||o==="Enter"){const d=K(t);d!=null&&s(d);return}if(o==="±"){s(d=>d.startsWith("-")?d.slice(1):`-${d}`);return}if(o==="√")return n("sqrt(");if(o==="x²")return n("^2");if(o==="x³")return n("^3");if(o==="1/x")return n("^(-1)");if(o==="π")return n("π");if(o==="sin")return n("sin(");if(o==="cos")return n("cos(");if(o==="tan")return n("tan(");if(o==="MS")return a(Number(t)||0);if(o==="MR"&&r!=null)return s(String(r));if(o==="MC")return a(null);if(o==="EE")return n("e");o!=="RAD"&&n(o)},[n,c,u,t,r]);return e.jsxs("div",{className:"scientific-calculator flex flex-col h-full min-h-0 select-none",children:[e.jsx("div",{className:"rounded px-3 py-2 text-right font-mono text-lg min-h-[48px] break-all flex-shrink-0 mb-2",style:{background:"var(--ps-surface)",color:"var(--ps-ink)",border:"1px solid var(--ps-line-strong)"},"aria-live":"polite",children:t}),e.jsx("div",{className:"grid grid-cols-5 gap-1 flex-1 min-h-0 content-start",children:ee.flat().map(o=>e.jsx("button",{type:"button",onClick:()=>x(o),className:"min-h-[36px] rounded text-xs font-medium border",style:o==="Enter"||o==="="?{background:"var(--ps-brand-fill)",color:"#fff",borderColor:"var(--ps-brand-fill)",gridColumn:o==="Enter"?"span 1":void 0}:["C","⌫","±","MS","MR","MC","RAD"].includes(o)?{background:"var(--ps-well)",color:"var(--ps-ink)",borderColor:"var(--ps-line-strong)"}:{background:"var(--ps-surface)",color:"var(--ps-ink)",borderColor:"var(--ps-line-strong)"},children:o},o))})]})}const re=300,se=360,E={w:380,h:520},ne={w:520,h:640},A={w:560,h:680},ae={w:720,h:780};function R({open:t,title:s,onClose:r,children:a,storageKey:n,defaultPosition:u={x:80,y:72},defaultSize:c=E,expandedSize:x=A,tabs:o=null,activeTab:d=null,onTabChange:g=null}){const[h,v]=i.useState(u),[m,b]=i.useState(c),[y,C]=i.useState(!1),w=i.useRef(null),j=i.useRef(null);i.useEffect(()=>{if(!(!n||typeof window>"u"))try{const l=sessionStorage.getItem(n);if(!l)return;const p=JSON.parse(l);p?.pos&&v(p.pos),p?.size&&b(p.size),p?.expanded!=null&&C(!!p.expanded)}catch{}},[n,t]),i.useEffect(()=>{if(!(!n||!t))try{sessionStorage.setItem(n,JSON.stringify({pos:h,size:m,expanded:y}))}catch{}},[n,t,h,m,y]);const D=i.useCallback(l=>{l.button!==0||l.target.closest("button")||(l.preventDefault(),w.current={startX:l.clientX,startY:l.clientY,origX:h.x,origY:h.y})},[h.x,h.y]),I=i.useCallback(l=>{l.button===0&&(l.preventDefault(),l.stopPropagation(),j.current={startX:l.clientX,startY:l.clientY,origW:m.w,origH:m.h})},[m.w,m.h]);i.useEffect(()=>{const l=k=>{if(w.current){const f=w.current;v({x:Math.max(8,f.origX+(k.clientX-f.startX)),y:Math.max(8,f.origY+(k.clientY-f.startY))})}if(j.current){const f=j.current;b({w:Math.max(re,f.origW+(k.clientX-f.startX)),h:Math.max(se,f.origH+(k.clientY-f.startY))})}},p=()=>{w.current=null,j.current=null};return window.addEventListener("mousemove",l),window.addEventListener("mouseup",p),()=>{window.removeEventListener("mousemove",l),window.removeEventListener("mouseup",p)}},[]);const _=i.useCallback(()=>{C(l=>{const p=!l;return b(p?x:c),p})},[c,x]);return t?e.jsxs("div",{className:"bluebook-tool-modal fixed z-[1200] flex flex-col shadow-2xl overflow-hidden rounded-md",style:{left:h.x,top:h.y,width:m.w,height:m.h,background:"var(--ps-surface)",border:"1px solid var(--ps-line-strong)"},role:"dialog","aria-modal":"false","aria-label":s,children:[e.jsxs("div",{className:"flex items-center flex-shrink-0 cursor-move select-none",style:{background:"var(--ps-tray)",color:"var(--ps-ink)",minHeight:44},onMouseDown:D,children:[o?e.jsx("div",{className:"flex items-stretch flex-shrink-0",children:o.map(l=>{const p=d===l.id;return e.jsxs("button",{type:"button",onClick:()=>g?.(l.id),className:"flex items-center gap-1.5 px-3 py-2 text-xs font-medium","aria-pressed":p,style:{background:p?"var(--ps-surface)":"transparent",color:p?"var(--ps-brand)":"var(--ps-text-2)",borderBottom:p?"2px solid var(--ps-brand)":"2px solid transparent"},children:[e.jsx(l.icon,{size:16,"aria-hidden":"true"}),l.label]},l.id)})}):e.jsx("span",{className:"px-3 py-2 text-sm font-medium",children:s}),e.jsx("div",{className:"flex-1 flex justify-center items-center min-w-[32px]",children:e.jsx(T,{size:18,"aria-hidden":"true"})}),e.jsxs("div",{className:"flex items-center flex-shrink-0",children:[e.jsx("button",{type:"button",onClick:_,className:"p-2 hover:bg-[var(--ps-well)]","aria-label":y?"Restore size":"Expand",children:y?e.jsx(F,{size:17,"aria-hidden":"true"}):e.jsx($,{size:17,"aria-hidden":"true"})}),e.jsx("button",{type:"button",onClick:r,className:"p-2 hover:bg-[var(--ps-well)]","aria-label":`Close ${s}`,children:e.jsx(S,{size:17,"aria-hidden":"true"})})]})]}),e.jsx("div",{className:"flex-1 overflow-hidden min-h-0 p-0 bg-[var(--ps-surface)]",children:a}),e.jsx("div",{className:"absolute right-0 bottom-0 w-4 h-4 cursor-se-resize",style:{background:"linear-gradient(135deg, transparent 50%, var(--ps-text-3) 50%)"},onMouseDown:I,"aria-hidden":"true"})]}):null}const oe=[{id:"graphing",label:"Graphing",icon:M},{id:"scientific",label:"Scientific",icon:H}];function Se({open:t,onClose:s,quizSessionKey:r}){const[a,n]=i.useState("graphing");i.useEffect(()=>{if(t)try{const c=sessionStorage.getItem(`satlog:calc-tab:${r||"session"}`);(c==="graphing"||c==="scientific")&&n(c)}catch{}},[t,r]);const u=i.useCallback(c=>{n(c);try{sessionStorage.setItem(`satlog:calc-tab:${r||"session"}`,c)}catch{}},[r]);return e.jsx(R,{open:t,title:"Calculator",onClose:s,storageKey:r?`satlog:calc-layout:${r}`:null,defaultPosition:{x:48,y:88},defaultSize:E,expandedSize:A,tabs:oe,activeTab:a,onTabChange:u,children:e.jsx("div",{className:"h-full min-h-0 p-2",children:a==="graphing"?e.jsx(J,{}):e.jsx(te,{})})})}function ze({open:t,onClose:s,quizSessionKey:r}){return e.jsx(R,{open:t,title:"Reference Sheet",onClose:s,storageKey:r?`satlog:ref-layout:${r}`:null,defaultPosition:{x:96,y:72},defaultSize:ne,expandedSize:ae,children:e.jsx("div",{className:"h-full overflow-auto p-1 bg-[var(--ps-surface)]",children:e.jsx(Z,{})})})}export{ue as A,ve as E,xe as H,Se as M,ye as Q,Ne as S,pe as a,be as b,ke as c,Ce as d,he as e,ze as f,we as g,ge as h,je as m,me as r,fe as s};
