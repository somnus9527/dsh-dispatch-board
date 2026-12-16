window.__ModuleLoader__.load({ id: "dsh-dispatch-board", factory: (require) => {
var module = { exports: {} }; var exports = module.exports;
Object.defineProperty(exports,Symbol.toStringTag,{value:`Module`});var e=Object.create,t=Object.defineProperty,n=Object.getOwnPropertyDescriptor,r=Object.getOwnPropertyNames,i=Object.getPrototypeOf,a=Object.prototype.hasOwnProperty,o=(e,i,o,s)=>{if(i&&typeof i==`object`||typeof i==`function`)for(var c=r(i),l=0,u=c.length,d;l<u;l++)d=c[l],!a.call(e,d)&&d!==o&&t(e,d,{get:(e=>i[e]).bind(null,d),enumerable:!(s=n(i,d))||s.enumerable});return e},s=(n,r,a)=>(a=n==null?{}:e(i(n)),o(r||!n||!n.__esModule?t(a,`default`,{value:n,enumerable:!0}):a,n));let c=require("react");c=s(c,1);let l=require("react-dom");l=s(l,1);let u=require("react/jsx-runtime");function d(e,...t){let n=new URL(`https://lexical.dev/docs/error`),r=new URLSearchParams;r.append(`code`,e);for(let e of t)r.append(`v`,e);throw n.search=r.toString(),Error(`Minified Lexical error #${e}; visit ${n.toString()} for the full message or use the non-minified dev environment for full errors and additional helpful warnings.`)}function f(e,...t){let n=new URL(`https://lexical.dev/docs/error`),r=new URLSearchParams;r.append(`code`,e);for(let e of t)r.append(`v`,e);n.search=r.toString(),console.warn(`Minified Lexical warning #${e}; visit ${n.toString()} for the full message or use the non-minified dev environment for full errors and additional helpful warnings.`)}const p=typeof window<`u`&&window.document!==void 0&&window.document.createElement!==void 0,m=p&&`documentMode`in document?document.documentMode:null,h=p&&/Mac|iPod|iPhone|iPad/.test(navigator.platform),g=p&&/^(?!.*Seamonkey)(?=.*Firefox).*/i.test(navigator.userAgent),_=!(!p||!(`InputEvent`in window)||m)&&`getTargetRanges`in new window.InputEvent(`input`),v=p&&/iPad|iPhone|iPod/.test(navigator.userAgent)&&!window.MSStream,y=p&&/Android/.test(navigator.userAgent),b=p&&/Version\/[\d.]+.*Safari/.test(navigator.userAgent)&&!y,x=p&&/^(?=.*Chrome).*/i.test(navigator.userAgent),S=p&&y&&x,C=p&&/AppleWebKit\/[\d.]+/.test(navigator.userAgent)&&h&&!x,w=b||v||C?`\xA0`:`​`,T=g?`\xA0`:w,E={bold:1,capitalize:1024,code:16,highlight:128,italic:2,lowercase:256,strikethrough:4,subscript:32,superscript:64,underline:8,uppercase:512},D={directionless:1,unmergeable:2},O={center:2,end:6,justify:4,left:1,right:3,start:5},k={2:`center`,6:`end`,4:`justify`,1:`left`,3:`right`,5:`start`},A={normal:0,segmented:2,token:1},j={0:`normal`,2:`segmented`,1:`token`},M=`$config`;function N(){return ms()._blockCursorElement}function P(e){return e!==null&&e.nodeType===1&&e.hasAttribute(`data-lexical-slot`)}var ee=class e{element;before;after;constructor(e,t,n){this.element=e,this.before=t||null,this.after=n||null}withBefore(t){return new e(this.element,t,this.after)}withAfter(t){return new e(this.element,this.before,t)}withElement(t){return this.element===t?this:new e(t,this.before,this.after)}insertChild(e){let t=this.getInsertionAnchor();return t!==null&&t.parentElement!==this.element&&d(357),this.element.insertBefore(e,t),this}removeChild(e){return e.parentElement!==this.element&&d(358),this.element.removeChild(e),this}replaceChild(e,t){return t.parentElement!==this.element&&d(359),this.element.replaceChild(e,t),this}getFirstChild(){let e=this.getFirstChildAnchor(),t=e?e.nextSibling:this.element.firstChild;return t===this.getInsertionAnchor()?null:t}getFirstChildAnchor(){return this.after}resolveLeafPosition(e,t,n){if(this.element===e)return t===e&&n===0?`before`:`after`;let r=te(e,this.element);if(r===null)return`after`;let i=Array.prototype.indexOf.call(e.childNodes,r);if(i<0)return`after`;if(t===e)return n<=i?`before`:`after`;let a=te(e,t);if(a===null)return`after`;let o=Array.prototype.indexOf.call(e.childNodes,a);return o>=0&&o<=i?`before`:`after`}getInsertionAnchor(){return this.before}};function te(e,t){let n=t;for(;n!==null&&n.parentNode!==e;)n=n.parentNode;return n}var ne=class e extends ee{withBefore(t){return new e(this.element,t,this.after)}withAfter(t){return new e(this.element,this.before,t)}withElement(t){return this.element===t?this:new e(t,this.before,this.after)}getInsertionAnchor(){return super.getInsertionAnchor()||this.getManagedLineBreak()}getFirstChildAnchor(){let e=super.getFirstChildAnchor(),t=e?e.nextSibling:this.element.firstChild;for(;P(t);)e=t,t=t.nextSibling;let n=e?e.nextSibling:this.element.firstChild;return n!==null&&n===N()?n:e}getManagedLineBreak(){return this.element.__lexicalLineBreak||null}setManagedLineBreak(e){if(this.element.__lexicalLastChildKind=e,e===null)this.removeManagedLineBreak();else{let t=e===`decorator`&&(C||v||b);this.insertManagedLineBreak(t)}}removeManagedLineBreak(){let e=this.getManagedLineBreak();if(e){let t=this.element,n=e.nodeName===`IMG`?e.nextSibling:null;n&&t.removeChild(n),t.removeChild(e),t.__lexicalLineBreak=void 0}}insertManagedLineBreak(e){let t=this.getManagedLineBreak();if(t){if(e===(t.nodeName===`IMG`))return;this.removeManagedLineBreak()}let n=this.element,r=this.before,i=Xo().createElement(`br`);if(i.setAttribute(`data-lexical-managed-linebreak`,`true`),n.insertBefore(i,r),e){let e=Xo().createElement(`img`);e.setAttribute(`data-lexical-managed-linebreak`,`true`),e.style.setProperty(`display`,`inline`,`important`),e.style.setProperty(`border`,`0px`,`important`),e.style.setProperty(`margin`,`0px`,`important`),e.alt=``,n.insertBefore(e,i),n.__lexicalLineBreak=e}else n.__lexicalLineBreak=i}getFirstChildOffset(){let e=this.getFirstChild(),t=this.getInsertionAnchor(),n=0;for(let r=this.element.firstChild;r!==null&&r!==e&&r!==t;r=r.nextSibling)n++;return n}resolveChildIndex(e,t,n,r){if(n===this.element){let t=this.getFirstChildOffset(),n=N(),i=this.element.childNodes,a=Math.min(r,i.length),o=0;for(let e=t;e<a;e++)i[e]!==n&&o++;return[e,Math.min(o,e.getChildrenSize())]}let i=re(t,n);i.push(r);let a=re(t,this.element),o=e.getIndexWithinParent();for(let e=0;e<a.length;e++){let t=i[e],n=a[e];if(t===void 0||t<n)break;if(t>n){o+=1;break}}return[e.getParentOrThrow(),o]}};function re(e,t){let n=[],r=t;for(;r!==e&&r!==null;r=r.parentNode){let e=0;for(let t=r.previousSibling;t!==null;t=t.previousSibling)e++;n.push(e)}return r!==e&&d(225),n.reverse()}let ie;try{ie=`0.49.0+prod.esm`}catch{}const ae=ie??`"<unknown>+source"`;var oe=class{_front=new Set;_back=new Set;_cache;get size(){return this._front.size+this._back.size}addBack(e){return delete this._cache,this._front.has(e)||this._back.add(e),this}addFront(e){return delete this._cache,this._back.has(e)||this._front.add(e),this}delete(e){return delete this._cache,this._front.delete(e)||this._back.delete(e)}toArray(){let e=Array.from(this._front).reverse();for(let t of this._back)e.push(t);return e}toReadonlyArray(){return this._cache=this._cache||this.toArray(),this._cache}[Symbol.iterator](){return this.toReadonlyArray()[Symbol.iterator]()}};function se(e,t=1e3){return e instanceof ce?e.clone():e.size<t?new Map(e):new ce().init(new Map(e),void 0,e.size)}var ce=class e{_mutable=!1;_old=void 0;_nursery=void 0;_size=0;clone(){return this._mutable=!1,new e().init(this._old,this._nursery,this._size)}init(e,t,n){return this._old=e,this._nursery=t,this._size=n,this}get size(){return this._size}has(e){return this.get(e)!==void 0}getWithTombstone(e){let t=this._nursery&&this._nursery.get(e);return t===void 0?this._old&&this._old.get(e):t}get(e){let t=this.getWithTombstone(e);return t===null?void 0:t}shouldCompact(){return this._nursery!==void 0&&2*this._nursery.size>this._size}getNursery(){return this._mutable&&this._nursery||(this.compact(),this._nursery=new Map(this._nursery),this._mutable=!0),this._nursery}compact(e=!1){if(this._nursery&&this._nursery.size>0&&(e||this.shouldCompact())){let e=new Map(this._old);for(let[t,n]of this._nursery)n===null?e.delete(t):e.set(t,n);this._old=e,this._nursery=void 0}return this._mutable=!1,this}set(e,t){let n=this.getWithTombstone(e);if(n===t)return this;let r=this.getNursery();return n??(this._size++,n===null&&r.delete(e)),r.set(e,t),this}delete(e){let t=this.has(e);return t&&(this.getNursery().set(e,null),this._size--),t}getOrInsert(e,t){let n=this.get(e);return n===void 0?(this.set(e,t),t):n}getOrInsertComputed(e,t){let n=this.get(e);if(n!==void 0)return n;let r=t(e);return this.set(e,r),r}clear(){this._mutable=!1,this._old=void 0,this._nursery=void 0,this._size=0}*keys(){for(let e of this.entries())yield e[0]}*values(){for(let e of this.entries())yield e[1]}*entries(){let e=this._nursery,t=this._old;if(t)for(let n of t){let t=n[0],r=e?e.get(t):void 0;r!==null&&(r!==void 0&&(n[1]=r),yield n)}if(e)for(let n of e)n[1]===null||t&&t.has(n[0])||(yield n)}forEach(e,t){t!==void 0&&(e=e.bind(t));for(let[t,n]of this.entries())e(n,t,this)}get[Symbol.toStringTag](){return`GenMap`}[Symbol.iterator](){return this.entries()}};function le(e,t,n,r,i,a){if(q(e)){let o=e.getFirstChild();for(;o!==null;){let e=o.__key;o.__parent===t&&((q(o)||Vs(o)&&o.__slots!==null)&&le(o,e,n,r,i,a),n.has(e)||a.delete(e),i.push(e)),o=o.getNextSibling()}}for(let o of Vs(e)&&e.__slots!==null?e.__slots.values():[]){let e=r.get(o);e!==void 0&&Hs(e)&&e.__slotHost===t&&((q(e)||Vs(e)&&e.__slots!==null)&&le(e,o,n,r,i,a),n.has(o)||a.delete(o),i.push(o))}}let ue=!1,F=0;function de(e){F=e.timeStamp}function fe(e,t,n){let r=e.nodeName===`BR`,i=t.__lexicalLineBreak;return i&&(e===i||r&&e.previousSibling===i)||r&&Za(e,n)!==void 0}function I(e,t,n){let r=Uo(Mo(n)),i=r&&$o(r,n._rootElement),a=null,o=null;i!==null&&i.anchorNode===e&&(a=i.anchorOffset,o=i.focusOffset);let s=e.nodeValue;s!==null&&uo(t,s,a,o,!1)}function pe(e,t,n){if(G(e)){let t=e.anchor.getNode();if(t.is(n)&&e.format!==t.getFormat())return!1}return za(t)&&n.isAttached()}function me(e,t,n){for(let r=e;r&&!Os(r);r=Eo(r)){let e=Za(r,t);if(e!==void 0){let t=Ja(e,n);if(t)return Zi(t)||!os(r)?void 0:[r,t]}}}function L(e,t,n){ue=!0;let r=performance.now()-F>100;try{Ki(e,()=>{let i=K()||function(e){return e.read(`latest`,()=>{let e=K();return e===null?null:e.clone()})}(e),a=new Map,o=e._editorState,s=e._blockCursorElement,c=!1,l=``;for(let n=0;n<t.length;n++){let u=t[n],d=u.type,f=u.target,p=me(f,e,o);if(!p)continue;let[m,h]=p;if(d===`characterData`)r&&W(h)&&za(f)&&pe(i,f,h)&&I(f,h,e);else if(d===`childList`){c=!0;let t=u.addedNodes;for(let n=0;n<t.length;n++){let r=t[n],i=Ya(r),a=r.parentNode;if(!(a==null||r===s||i!==null||fe(r,a,e)||e._slotsUsed&&os(r)&&r.hasAttribute(`data-lexical-slot`)||Os(r))){if(g){let e=(os(r)?r.innerText:null)||r.nodeValue;e&&(l+=e)}a.removeChild(r)}}let n=u.removedNodes,r=n.length;if(r>0){let t=0;for(let i=0;i<r;i++){let r=n[i];(fe(r,f,e)||s===r)&&(f.appendChild(r),t++)}r!==t&&a.set(m,h)}}}if(a.size>0)for(let[t,n]of a)n.reconcileObservedMutation(t,e);let u=n.takeRecords();if(u.length>0){for(let t=0;t<u.length;t++){let n=u[t],r=n.addedNodes,i=n.target;for(let t=0;t<r.length;t++){let n=r[t],a=n.parentNode;a==null||n.nodeName!==`BR`||fe(n,i,e)||a.removeChild(n)}}n.takeRecords()}i!==null&&(c&&no(i),g&&wo(e)&&i.insertRawText(l))})}finally{ue=!1}}function he(e){let t=e._observer;t!==null&&L(e,t.takeRecords(),t)}function ge(e){(function(e){F===0&&Mo(e).addEventListener(`textInput`,de,!0)})(e),e._observer=new MutationObserver((t,n)=>{L(e,t,n)})}var _e=class{key;parse;unparse;isEqual;defaultValue;resetOnCopyNode;constructor(e,t){this.key=e,this.parse=t.parse.bind(t),this.unparse=(t.unparse||R).bind(t),this.isEqual=(t.isEqual||Object.is).bind(t),this.defaultValue=this.parse(void 0),this.resetOnCopyNode=t.resetOnCopyNode||!1}};function ve(e,t){return new _e(e,t)}function ye(e){let t=new Map,n=new Set;for(let{ownNodeConfig:r}of Fs(typeof e==`function`?e:e.replace))if(r&&r.stateConfigs)for(let e of r.stateConfigs){let r;`stateConfig`in e?(r=e.stateConfig,e.flat&&n.add(r.key)):r=e,t.set(r.key,r)}return{flatKeys:n,sharedConfigMap:t}}const be=new Set([`__proto__`,`constructor`,`prototype`]);var xe=class e{node;knownState;unknownState;sharedNodeState;size;constructor(e,t,n=void 0,r=new Map,i=void 0){this.node=e,this.sharedNodeState=t,this.unknownState=n,this.knownState=r;let{sharedConfigMap:a}=this.sharedNodeState,o=i===void 0?function(e,t,n){let r=n.size;if(t)for(let i in t){let t=e.get(i);t&&n.has(t)||r++}return r}(a,n,r):i;this.size=o}getValue(e){let t=this.knownState.get(e);if(t!==void 0)return t;this.sharedNodeState.sharedConfigMap.set(e.key,e);let n=e.defaultValue;if(this.unknownState&&e.key in this.unknownState){let t=this.unknownState[e.key];t!==void 0&&(n=e.parse(t)),this.updateFromKnown(e,n)}return n}getInternalState(){return[this.unknownState,this.knownState]}toJSON(){let e={...this.unknownState},t={};for(let[t,n]of this.knownState)t.isEqual(n,t.defaultValue)?delete e[t.key]:e[t.key]=t.unparse(n);for(let n of this.sharedNodeState.flatKeys)n in e&&(t[n]=e[n],delete e[n]);return we(e)&&(t.$=e),t}getWritable(t){if(this.node===t)return this;let{sharedNodeState:n,unknownState:r}=this,i=new Map(this.knownState);return new e(t,n,function(e,t,n){let r;if(n)for(let[i,a]of Object.entries(n)){if(be.has(i))continue;let n=e.get(i);n?t.has(n)||t.set(n,n.parse(a)):(r||={},r[i]=a)}return r}(n.sharedConfigMap,i,r),i,this.size)}resetOnCopyNode(){for(let e of this.knownState.keys())e.resetOnCopyNode&&this.knownState.set(e,e.defaultValue);return this}updateFromKnown(e,t){let n=e.key;this.sharedNodeState.sharedConfigMap.set(n,e);let{knownState:r,unknownState:i}=this;r.has(e)||i&&n in i||(i&&(delete i[n],this.unknownState=we(i)),this.size++),r.set(e,t)}updateFromUnknown(e,t){if(be.has(e))return;let n=this.sharedNodeState.sharedConfigMap.get(e);n?this.updateFromKnown(n,n.parse(t)):(this.unknownState=this.unknownState||{},e in this.unknownState||this.size++,this.unknownState[e]=t)}updateFromJSON(e){let{knownState:t}=this;for(let e of t.keys())t.set(e,e.defaultValue);if(this.size=t.size,this.unknownState=void 0,e)for(let[t,n]of Object.entries(e))this.updateFromUnknown(t,n)}};function Se(e){let t=e.getWritable(),n=t.__state?t.__state.getWritable(t):new xe(t,Ce(t));return t.__state=n,n}function Ce(e){return e.__state?e.__state.sharedNodeState:ka(ms(),e.getType()).sharedNodeState}function we(e){if(e)for(let t in e)return e}function R(e){return e}function Te(e,t,n){for(let[r,i]of t.knownState){if(e.has(r.key))continue;e.add(r.key);let t=n?n.getValue(r):r.defaultValue;if(t!==i&&!r.isEqual(t,i))return!0}return!1}function Ee(e,t,n){let{unknownState:r}=t,i=n?n.unknownState:void 0;if(r){for(let[t,n]of Object.entries(r))if(!e.has(t)&&(e.add(t),n!==(i?i[t]:void 0)))return!0}return!1}function De(e,t){let n=e.__state;return n&&n.node===e?n.getWritable(t):n}function Oe(e,t){let n=e.__mode,r=e.__format,i=e.__style,a=t.__mode,o=t.__format,s=t.__style,c=e.__state,l=t.__state;return(n===null||n===a)&&(r===null||r===o)&&(i===null||i===s)&&(e.__state===null||c===l||function(e,t){if(e===t)return!0;let n=new Set;return!(e&&Te(n,e,t)||t&&Te(n,t,e)||e&&Ee(n,e,t)||t&&Ee(n,t,e))}(c,l))}function ke(e,t){let n=e.mergeWithSibling(t),r=ji()._normalizedNodes;return r.add(e.__key),r.add(t.__key),n}function Ae(e){let t,n,r=e;if(r.__text!==``||!r.isSimpleText()||r.isUnmergeable()){for(;(t=r.getPreviousSibling())!==null&&W(t)&&t.isSimpleText()&&!t.isUnmergeable();){if(t.__text!==``){if(Oe(t,r)){r=ke(t,r);break}break}t.remove()}for(;(n=r.getNextSibling())!==null&&W(n)&&n.isSimpleText()&&!n.isUnmergeable();){if(n.__text!==``){if(Oe(r,n)){r=ke(r,n);break}break}n.remove()}}else r.remove()}function je(e){return Me(e.anchor),Me(e.focus),e}function Me(e){for(;e.type===`element`;){let t=e.getNode(),n=e.offset,r,i;if(n===t.getChildrenSize()?(r=t.getChildAtIndex(n-1),i=!0):(r=t.getChildAtIndex(n),i=!1),W(r)){e.set(r.__key,i?r.getTextContentSize():0,`text`,!0);break}if(!q(r))break;e.set(r.__key,i?r.getChildrenSize():0,`element`,!0)}}const Ne=Symbol.for(`@lexical/CachedTextSize`);function z(e,t){return Ke.read(()=>{let n=0,r=e;for(let e=0;e<t&&r!==null;e++){let i=Ge.get(r);if(i===void 0&&d(345,r),q(i)){let a=qe.get(r);if(a!==void 0&&q(a)&&a.__parent!==i.__parent)n+=i.getTextContentSize();else{let e=Je.get(r),t=e&&e.__lexicalTextContent;typeof t!=`string`&&d(346,i.getType()),n+=t.length}e<t-1&&!i.isInline()&&(n+=2)}else{let e=i[Ne];e===void 0&&d(347,i.getType(),r),n+=e}r=i.__next}return n},{editor:B})}function Pe(e){q(e)||e[Ne]===void 0&&(e[Ne]=W(e)?e.__text.length:e.getTextContentSize())}let Fe,B,Ie,V=``,Le=null,Re=null,H=null;function ze(){return{firstTextKey:H,format:Le,style:Re}}function Be(e){e.firstTextKey!==null&&(Le=e.format,Re=e.style,H=e.firstTextKey)}function Ve(e){if(H!==null)return;let t=e.__lexicalFirstTextKey;if(t===void 0&&d(348),t===null)return;let n=qe.get(t);W(n)&&(Le=n.getFormat(),Re=n.getStyle(),H=t)}let He,Ue,We,Ge,Ke,qe,Je,Ye,Xe,Ze,Qe=!1,$e=!1;function et(e,t){let n=Ge.get(e),r=qe.has(e);if(t!==null){let n=Ct(e);n.parentNode===t&&t.removeChild(n)}if(!r){if(B._keyToDOMMap.delete(e),q(n)){let e=Rs(n,Ge);tt(e,0,e.length-1,null)}if(n!==void 0){for(let e of lt(n).values()){let t=dt(e);et(e,null),t!==null&&t.remove()}xo(Xe,Ie,He,n,`destroyed`)}}}function tt(e,t,n,r){for(let i=t;i<=n;++i){let t=e[i];t!==void 0&&et(t,r)}}function nt(e,t){e.setProperty(`text-align`,t)}function rt(e,t){let n=Fe.theme.indent;if(typeof n==`string`){let r=e.classList.contains(n);t>0&&!r?e.classList.add(n):t<1&&r&&e.classList.remove(n)}e.style.setProperty(`padding-inline-start`,t===0?``:`calc(${t} * var(--lexical-indent-base-value, 40px))`)}function it(e,t){let n=e.style;t===0?nt(n,``):t===1?nt(n,`left`):t===2?nt(n,`center`):t===3?nt(n,`right`):t===4?nt(n,`justify`):t===5?nt(n,`start`):t===6&&nt(n,`end`)}function at(e,t){let n=function(e){let t=e.__dir;if(t!==null)return t;if($i(e))return null;let n=e.getParent();return n===null||Io(n)&&n.__dir===null?`auto`:null}(t);n===null?e.removeAttribute(`dir`):e.dir=n}function ot(e){let t=Xo().createElement(`div`);return t.setAttribute(`data-lexical-slot`,e),t.style.display=`none`,t}function st(e,t,n){t||e.contentEditable===`false`?ks(n,B):n.removeAttribute(`contenteditable`)}function ct(e,t,n){let r=V,i=ze();V=``;let a=``,o=Zi(e);for(let[r,i]of n){let n=ot(r);st(t,o,n),t.appendChild(n),V=``;let s=ze();pt(i,gs(e,n,B)),Be(s),ut(e,r,t,n),a+=V}return Be(i),V=r,a}function lt(e){return Vs(e)&&e.__slots!==null?e.__slots:Bs}function ut(e,t,n,r){let i=Ze.$getSlotTargetElement(e,t,n,B);i!==null&&(r.parentElement!==i&&i.appendChild(r),r.style.display=``)}function dt(e){let t=Je.get(e);return t===void 0?null:t.parentElement}function ft(e,t,n){let r=lt(e),i=lt(t);for(let[e,t]of r)if(!i.has(e)){let e=dt(t);et(t,null),e!==null&&e.remove()}let a=V,o=ze(),s=``,c=null,l=Zi(t);for(let[e,a]of i){let i=r.get(e),o=i===void 0?null:dt(i);V=``;let u=ze();if(o===null){o=ot(e);let r=null;for(let e of n.children)if(!e.hasAttribute(`data-lexical-slot`)){r=e;break}n.insertBefore(o,r),pt(a,gs(t,o,B))}else i===a?vt(a,o):(i!==void 0&&et(i,o),pt(a,gs(t,o,B)));if(Be(u),st(n,l,o),ut(t,e,n,o),s+=V,o.parentElement===n){let e=c===null?n.firstChild:c.nextSibling;e!==o&&n.insertBefore(o,e),c=o}}return Be(o),V=a,s}function pt(e,t){let n=qe.get(e);if(n===void 0&&d(60),t!==null){let r=Ge.get(e);if(r!==void 0){let i=Je.get(e);if(i!==void 0){let a=Hs(r)?r.__slotHost:null,o=Hs(n)?n.__slotHost:null,s=r.__parent!==n.__parent||a!==o,c=o!==null&&i.parentElement!==t.element;if(s||c)return t.insertChild(i),vt(e,t.element)}}}let r=Ze.$createDOM(n,B);if(function(e,t,n){let r=n._keyToDOMMap;Xa(t,n,e),r.set(e,t)}(e,r,B),W(n)?r.setAttribute(`data-lexical-text`,`true`):Zi(n)&&(r.setAttribute(`data-lexical-decorator`,`true`),Ds(r,{captureSelection:!0})),q(n)){let e=n.__indent,t=n.__size;at(r,n),e!==0&&rt(r,e);let i=lt(n),a=i.size>0?ct(n,r,i):``;if(t===0)r.__lexicalTextContent=a,r.__lexicalFirstTextKey=null,V+=a,i.size>0&&(r.__lexicalSlotTextLength=a.length);else{let e=V,o=t-1;if(mt(Rs(n,qe),n,0,o,gs(n,r,B)),a!==``){let t=r.__lexicalTextContent||``;r.__lexicalTextContent=a+t,V=e+a+t}i.size>0&&(r.__lexicalSlotTextLength=a.length)}let o=n.__format;o!==0&&it(r,o),n.isInline()||ht(null,n,r)}else{let t=n.getTextContent();if(Zi(n)){let t=n.decorate(B,Fe);t!==null&&yt(e,t),r.contentEditable=`false`;let i=lt(n);i.size>0&&ct(n,r,i)}V+=t}return t!==null&&t.insertChild(r),Ze.$decorateDOM(n,null,r,B),Pe(n),xo(Xe,Ie,He,n,`created`),r}function mt(e,t,n,r,i){let a=V,o=ze();V=``,Le=null,Re=null,H=null;let s=n;for(;s<=r;++s){let t=ze();pt(e[s],i);let n=qe.get(e[s]);n!==null&&W(n)?Le===null&&(Le=n.getFormat(),Re=n.getStyle(),H=n.__key):q(n)&&s<r&&!n.isInline()&&(V+=`

`),Be(t)}let c=B._keyToDOMMap.get(t.__key);c===void 0&&d(349,t.__key),c.__lexicalTextContent=V,c.__lexicalFirstTextKey=H,V=a+V,Be(o)}function ht(e,t,n){let r=gs(t,n,B),i=r.element.__lexicalLastChildKind??null,a=function(e,t){if(e){let n=e.__last;if(n){let e=t.get(n);if(e)return la(e)?`line-break`:Zi(e)&&e.isInline()?`decorator`:null}return lt(e).size>0?null:`empty`}return null}(t,qe);i!==a&&r.setManagedLineBreak(a)}function gt(e,t,n){var r;Le=null,Re=null,H=null,function(e,t,n){let r=V,i=e.__size,a=t.__size;V=``;let o=n.element,s=B._keyToDOMMap.get(t.__key);s===void 0&&d(351,t.__key);let c=a-i;if(!Qe&&Math.abs(c)<=1&&i>=4&&e.__first===t.__first&&(c!==0||!B._cloneNotNeeded.has(e.__key))){let i=s.__lexicalTextContent,l=Ye.get(e.__key);if(!Qe&&typeof i==`string`&&l!==void 0){let a=function(e,t){let n=t.size;if(n===0||n>=e.__size)return null;let r=e.__last,i=null,a=0;for(;r!==null&&a<n;){if(!t.has(r))return null;i=r;let e=qe.get(r);if(e===void 0)return null;r=e.__prev,a++}return a!==n||r!==null&&t.has(r)?null:i}(t,l);if(a!==null){let u=l.size;if(c===0){let e=z(a,u),n=a,c=0;for(;n!==null&&c<u;){let e=qe.get(n);if(e===void 0)break;let t=ze();vt(n,o),W(e)&&Le===null&&(Le=e.getFormat(),Re=e.getStyle(),H=e.__key),Be(t),n=e.__next,c++}let f=``;for(n=a,c=0;n!==null&&c<u;){let e=qe.get(n);if(e===void 0)break;let t;if(q(e)){let r=B._keyToDOMMap.get(n),i=r&&r.__lexicalTextContent;typeof i!=`string`&&d(352,e.getType()),t=i}else t=e.getTextContent();f+=t,c<u-1&&q(e)&&!e.isInline()&&(f+=`

`),n=e.__next,c++}let p=s.__lexicalSlotTextLength||0,m=p>0?i.slice(p):i,h=m.slice(0,m.length-e)+f;s.__lexicalTextContent=h,V=r+h,_t(t,s,l);return}if(function(e,t,n,r,i,a,o,s){if(s!==1&&s!==-1||o!==(s===1?2:1))return!1;let c=o-s,l=e.__last;for(let e=0;e<c-1;e++){if(l===null)return!1;let e=Ge.get(l);if(e===void 0)return!1;l=e.__prev}if(l===null)return!1;let u=qe.get(a),f=Ge.get(l);if(u===void 0||f===void 0||u.__prev!==f.__prev)return!1;let p=[],m=a;for(let e=0;e<o;e++){if(m===null)return!1;p.push(m);let e=qe.get(m);m=e?e.__next:null}let h=[];m=l;for(let e=0;e<c;e++){if(m===null)return!1;h.push(m);let e=Ge.get(m);m=e?e.__next:null}let g=new Set(h),_=new Set(p),v=[],y=0,b=0;for(;y<c&&b<o;)if(p[b]===h[y])v.push({key:p[b],kind:`reconcile`}),y++,b++;else if(_.has(h[y])){if(g.has(p[b]))return!1;v.push({key:p[b],kind:`create`,nextIndex:b}),b++}else v.push({key:h[y],kind:`destroy`}),y++;for(;y<c;)v.push({key:h[y++],kind:`destroy`});for(;b<o;)v.push({key:p[b],kind:`create`,nextIndex:b}),b++;let x=z(l,c);for(let e of v){let t=ze();if(e.kind===`reconcile`)vt(e.key,n.element);else if(e.kind===`destroy`)et(e.key,n.element);else{let t=null;for(let n=e.nextIndex+1;n<o;n++){let e=B._keyToDOMMap.get(p[n]);if(e!==void 0){t=e;break}}pt(e.key,n.withBefore(t??n.before))}if(e.kind!==`destroy`){let t=qe.get(e.key);t&&W(t)&&Le===null&&(Le=t.getFormat(),Re=t.getStyle(),H=t.__key)}Be(t)}let S=``;for(let e=0;e<o;e++){let t=qe.get(p[e]);if(t===void 0)return!1;let n;if(q(t)){let r=B._keyToDOMMap.get(p[e]),i=r&&r.__lexicalTextContent;typeof i!=`string`&&d(350,t.getType()),n=i}else n=t.getTextContent();S+=n,e<o-1&&q(t)&&!t.isInline()&&(S+=`

`)}let C=r.__lexicalSlotTextLength||0,w=C>0?i.slice(C):i;return r.__lexicalTextContent=w.slice(0,w.length-x)+S,!0}(e,0,n,s,i,a,u,c)){let e=s.__lexicalTextContent;typeof e!=`string`&&d(353),V=r+e,_t(t,s,l);return}}}if(c===0){let t=e.__first,n=0;for(;t!==null;){let e=qe.get(t);if(e===void 0)break;let r=Qe||We.has(t)||Ue.has(t),i=ze();if(r)vt(t,o);else{let n,r;if(q(e)){r=Je.get(t);let i=r&&r.__lexicalTextContent;typeof i!=`string`&&d(354,e.getType()),n=i}else n=e.getTextContent();V+=n,r!==void 0&&Ve(r)}W(e)?Le===null&&(Le=e.getFormat(),Re=e.getStyle(),H=e.__key):q(e)&&n<a-1&&!e.isInline()&&(V+=`

`),Be(i),t=e.__next,n++}s.__lexicalTextContent=V,s.__lexicalFirstTextKey=H,V=r+V;return}}if(i===1&&a===1){let r=e.__first,i=t.__first;if(r===i)vt(r,o);else{let e=Ct(r),t=pt(i,null);try{e.parentNode===o?o.replaceChild(t,e):n.insertChild(t)}catch(n){if(typeof n==`object`&&n){let a=`${n.toString()} Parent: ${o.tagName}, new child: {tag: ${t.tagName} key: ${i}}, old child: {tag: ${e.tagName}, key: ${r}}.`;throw Error(a)}throw n}et(r,null)}let a=qe.get(i);W(a)&&Le===null&&(Le=a.getFormat(),Re=a.getStyle(),H=a.__key)}else{let r=Rs(e,Ge),s=Rs(t,qe);if(r.length!==i&&d(227),s.length!==a&&d(228),i===0)a!==0&&mt(s,t,0,a-1,n);else if(a===0){if(i!==0){let e=n.after==null&&n.before==null&&lt(t).size===0&&n.element.__lexicalLineBreak==null;tt(r,0,i-1,e?null:o),e&&(o.textContent=``)}}else(function(e,t,n,r,i,a){let o=r-1,s=i-1,c,l,u=a.getFirstChild(),d=0,f=0;for(;d<=o&&f<=s;){let e=t[d],r=n[f],i=ze();if(e===r)u=bt(vt(r,a.element)),d++,f++;else{if(l===void 0&&(l=xt(n,f)),c===void 0)c=xt(t,d);else if(!c.has(e)){d++,Be(i);continue}if(!l.has(e)){u=bt(Ct(e)),et(e,a.element),d++,c.delete(e),Be(i);continue}if(c.has(r)){let e=To(B,r);e!==u&&a.withBefore(u??a.before).insertChild(e),u=bt(vt(r,a.element)),d++,f++}else pt(r,a.withBefore(u??a.before)),f++}let o=qe.get(r);o!==null&&W(o)?Le===null&&(Le=o.getFormat(),Re=o.getStyle(),H=o.__key):q(o)&&f<=s&&!o.isInline()&&(V+=`

`),Be(i)}let p=d>o,m=f>s;if(p&&!m){let t=n[s+1],r=t===void 0?null:B.getElementByKey(t);mt(n,e,f,s,a.withBefore(r??a.before))}else m&&!p&&tt(t,d,o,a.element)})(t,r,s,i,a,n)}s.__lexicalTextContent=V,s.__lexicalFirstTextKey=H,V=r+V}(e,t,gs(t,n,B)),Io(t)||(r=t,Le==null||Le===r.__textFormat||$e||r.setTextFormat(Le),function(e){Re==null||Re===e.__textStyle||$e||e.setTextStyle(Re)}(t))}function _t(e,t,n){let r=t.__lexicalFirstTextKey;if(r!=null){let t=e.__key,i=r;for(;i!==null;){let e=qe.get(i);if(e===void 0){i=null;break}if(e.__parent===t)break;i=e.__parent}if(i!==null&&!n.has(i)){let e=qe.get(r);if(W(e))return Le=e.getFormat(),void(Re=e.getStyle())}}t.__lexicalFirstTextKey=H}function vt(e,t){let n=Ge.get(e),r=qe.get(e);n!==void 0&&r!==void 0||d(61);let i=Qe||We.has(e)||Ue.has(e),a=To(B,e);if(n===r&&!i){let e;if(q(n)){let t=a.__lexicalTextContent;typeof t!=`string`&&d(355,n.getType()),e=t,Ve(a)}else e=n.getTextContent();return V+=e,a}if(n!==r&&i&&xo(Xe,Ie,He,r,`updated`),Ze.$updateDOM(r,n,a,B)){let n=pt(e,null);return t===null&&d(62),t.replaceChild(n,a),et(e,null),n}if(q(n)){q(r)||d(334,e);let t=r.__indent;(Qe||t!==n.__indent)&&rt(a,t);let o=r.__format;(Qe||o!==n.__format)&&it(a,o);let s=i&&(lt(r).size>0||lt(n).size>0)?ft(n,r,a):``;if(i){let e=V;if(gt(n,r,a),$i(r)||r.isInline()||ht(0,r,a),s!==``){let t=a.__lexicalTextContent||``;a.__lexicalTextContent=s+t,V=e+s+t,a.__lexicalSlotTextLength=s.length}else(lt(r).size>0||lt(n).size>0)&&(a.__lexicalSlotTextLength=0)}else{let e=a.__lexicalTextContent;typeof e!=`string`&&d(356,n.getType()),V+=e,Ve(a)}if((Qe||r.__dir!==n.__dir||r.__parent!==n.__parent)&&(at(a,r),$i(r)&&!Qe))for(let e of r.getChildren())q(e)&&at(To(B,e.getKey()),e)}else{let t=r.getTextContent();if(Zi(r)){let t=r.decorate(B,Fe);t!==null&&yt(e,t),i&&(lt(r).size>0||lt(n).size>0)&&ft(n,r,a)}V+=t}if(!$e&&$i(r)){let e=r.getLatest();if(e.__cachedText!==V){let t=e.getWritable();t.__cachedText=V,r=t}}return Ze.$decorateDOM(r,n,a,B),Pe(r),a}function yt(e,t){let n=B._pendingDecorators,r=B._decorators;if(n===null){if(r[e]===t)return;n=$a(B)}n[e]=t}function bt(e){let t=e.nextSibling;return t!==null&&t===B._blockCursorElement&&(t=t.nextSibling),t}function xt(e,t){let n=new Set;for(let r=t;r<e.length;r++)n.add(e[r]);return n}function St(e,t,n,r,i,a){V=``,Le=null,Re=null,H=null,Qe=r===2,B=n,Fe=n._config,Ze=n._config.dom||ba,Ie=n._nodes,He=B._listeners.mutation,Ue=i,We=a,Ge=e._nodeMap,Ke=e,qe=t._nodeMap,$e=t._readOnly,Je=se(n._keyToDOMMap),Ye=function(){let e=new Map,t=t=>{for(let n of t){let t=qe.get(n);if(t===void 0)continue;let r=t.__parent;if(r===null)continue;let i=e.get(r);i===void 0&&(i=new Set,e.set(r,i)),i.add(n)}};return t(Ue.keys()),t(We),e}();let o=new Map;return Xe=o,vt(`root`,null),B=void 0,Ie=void 0,Ue=void 0,We=void 0,Ge=void 0,Ke=void 0,qe=void 0,Fe=void 0,Je=void 0,Ye=void 0,Xe=void 0,Ze=ba,o}function Ct(e){let t=Je.get(e);return t===void 0&&d(75,e),t}function U(e){return{type:e}}const wt=U(`SELECTION_CHANGE_COMMAND`),Tt=U(`CLICK_COMMAND`),Et=U(`BEFORE_INPUT_COMMAND`),Dt=U(`INPUT_COMMAND`),Ot=U(`COMPOSITION_START_COMMAND`),kt=U(`COMPOSITION_END_COMMAND`),At=U(`DELETE_CHARACTER_COMMAND`),jt=U(`INSERT_LINE_BREAK_COMMAND`),Mt=U(`INSERT_PARAGRAPH_COMMAND`),Nt=U(`CONTROLLED_TEXT_INSERTION_COMMAND`),Pt=U(`PASTE_COMMAND`),Ft=U(`REMOVE_TEXT_COMMAND`),It=U(`DELETE_WORD_COMMAND`),Lt=U(`DELETE_LINE_COMMAND`),Rt=U(`FORMAT_TEXT_COMMAND`),zt=U(`UNDO_COMMAND`),Bt=U(`REDO_COMMAND`),Vt=U(`KEYDOWN_COMMAND`),Ht=U(`KEY_ARROW_RIGHT_COMMAND`),Ut=U(`MOVE_TO_END`),Wt=U(`KEY_ARROW_LEFT_COMMAND`),Gt=U(`MOVE_TO_START`),Kt=U(`KEY_ARROW_UP_COMMAND`),qt=U(`KEY_ARROW_DOWN_COMMAND`),Jt=U(`KEY_ENTER_COMMAND`),Yt=U(`KEY_SPACE_COMMAND`),Xt=U(`KEY_BACKSPACE_COMMAND`),Zt=U(`KEY_ESCAPE_COMMAND`),Qt=U(`KEY_DELETE_COMMAND`),$t=U(`KEY_TAB_COMMAND`),en=U(`DROP_COMMAND`),tn=U(`DRAGSTART_COMMAND`),nn=U(`DRAGOVER_COMMAND`),rn=U(`DRAGEND_COMMAND`),an=U(`COPY_COMMAND`),on=U(`CUT_COMMAND`),sn=U(`SELECT_ALL_COMMAND`),cn=U(`CLEAR_EDITOR_COMMAND`),ln=U(`CLEAR_HISTORY_COMMAND`),un=U(`CAN_REDO_COMMAND`),dn=U(`CAN_UNDO_COMMAND`),fn=U(`FOCUS_COMMAND`),pn=U(`BLUR_COMMAND`),mn=U(`KEY_MODIFIER_COMMAND`);function hn(e){let t=new Map;return{dispose(){for(let e of t.values())e.dispose();t.clear()},register(n,r){let i=t.get(n);i===void 0&&(i={dispose:e(n,r),holders:new Set},t.set(n,i));let a=()=>{let e=t.get(n);e&&e.holders.delete(a)&&e.holders.size===0&&(t.delete(n),e.dispose())};return i.holders.add(a),a}}}function gn(e,t,n,r){return e.addEventListener(t,n,r),e.removeEventListener.bind(e,t,n,r)}const _n=Object.freeze({}),vn=[[`keydown`,function(e,t){let n=t._inputState;n.lastKeyDownTimeStamp=e.timeStamp,n.lastKeyCode=e.key,e.key!==`Backspace`&&kn(n),!t.isComposing()&&J(t,Vt,e)}],[`pointerdown`,function(e,t){let n=as(e),r=e.pointerType;ss(n)&&r!==`touch`&&r!==`pen`&&e.button===0&&Ki(t,()=>{As(n,t)||(t._inputState.isSelectionChangeFromMouseDown=!0)})}],[`compositionstart`,function(e,t){J(t,Ot,e)}],[`compositionend`,function(e,t){let n=t._inputState;g?n.compositionPhase=`ending-firefox`:v||!b&&!C?J(t,kt,e):(n.compositionPhase=`ending-safari`,n.compositionEndData=e.data)}],[`input`,function(e,t){e.stopPropagation();let n=t._inputState;kn(n),Ki(t,()=>{jn(e,t)||t.dispatchCommand(Dt,e)},{event:e}),n.unprocessedBeforeInputData=null}],[`click`,function(e,t){Ki(t,()=>{let n=K(),r=Uo(Mo(t)),i=ni();if(r){if(G(n)){let e=n.anchor,t=e.getNode();e.type===`element`&&e.offset===0&&n.isCollapsed()&&!$i(t)&&to().getChildrenSize()===1&&t.getTopLevelElementOrThrow().isEmpty()&&i!==null&&n.is(i)&&(r.removeAllRanges(),n.dirty=!0)}else if(e.pointerType===`touch`||e.pointerType===`pen`){let n=$o(r,t._rootElement).anchorNode;(os(n)||za(n))&&no(ti(i,r,t,e))}}if(g&&r!==null&&r.rangeCount===0){let n=t._rootElement;if(n!==null&&e.target===n){let a=e.clientY,o=n.childNodes.length;for(let e=0;e<n.childNodes.length;e++){let t=n.childNodes[e];if(os(t)){let n=t.getBoundingClientRect();if(a<=(n.top+n.bottom)/2){o=e;break}}}r.setBaseAndExtent(n,o,n,o);let s=ti(i,r,t,e);s===null?r.removeAllRanges():no(s)}}J(t,Tt,e)})}],[`cut`,_n],[`copy`,_n],[`dragstart`,_n],[`dragover`,_n],[`dragend`,_n],[`paste`,_n],[`focus`,_n],[`blur`,_n],[`drop`,_n]];_&&vn.push([`beforeinput`,(e,t)=>function(e,t){let n=e.inputType;n===`deleteCompositionText`||g&&wo(t)||n!==`insertCompositionText`&&Ki(t,()=>{jn(e,t)||J(t,Et,e)},{event:e})}(e,t)]);const yn=new WeakMap,bn=new WeakMap,xn=hn(e=>(e.addEventListener(`selectionchange`,Vn),()=>e.removeEventListener(`selectionchange`,Vn)));function Sn(e,t,n,r,i,a){let o=e.anchor,s=e.focus,c=o.getNode(),l=ji(),u;if(a!==void 0)u=a;else{let e=Uo(Mo(l));u=e===null?null:$o(e,l._rootElement)}let d=u===null?null:u.anchorNode,f=o.key,p=l.getElementByKey(f),m=n.length;return f!==s.key||!W(c)||(!i&&(!_||l._inputState.lastBeforeInputInsertTextTimeStamp<r+50)||c.isDirty()&&m<2||ao(n))&&o.offset!==s.offset&&!c.isComposing()||Ra(c)||c.isDirty()&&m>1||(i||!_)&&p!==null&&!c.isComposing()&&d!==vs(c,p,l)||u!==null&&t!==null&&(!t.collapsed||t.startContainer!==u.anchorNode||t.startOffset!==u.anchorOffset)||!c.isComposing()&&(c.getFormat()!==e.format||c.getStyle()!==e.style)||function(e,t){if(t.isSegmented())return!0;if(!e.isCollapsed())return!1;let n=e.anchor.offset,r=t.getParentOrThrow(),i=La(t);return n===0?!t.canInsertTextBefore()||!r.canInsertTextBefore()&&!t.isComposing()||i||function(e){let t=e.getPreviousSibling();return(W(t)||q(t)&&t.isInline())&&!t.canInsertTextAfter()}(t):n===t.getTextContentSize()&&(!t.canInsertTextAfter()||!r.canInsertTextAfter()&&!t.isComposing()||i)}(e,c)}function Cn(e,t){return za(e)&&e.nodeValue!==null&&t!==0&&t!==e.nodeValue.length}function wn(e,t,n){let{anchorNode:r,anchorOffset:i,focusNode:a,focusOffset:o}=$o(e,t._rootElement),s=t._inputState;s.isSelectionChangeFromDOMUpdate&&(s.isSelectionChangeFromDOMUpdate=!1,Cn(r,i)&&Cn(a,o)&&!s.postDeleteSelectionToRestore)||Ki(t,()=>{if(!n)return void no(null);if(!Na(t,r,a))return;let c=K();if(s.postDeleteSelectionToRestore&&G(c)&&c.isCollapsed()){let e=c.anchor,t=s.postDeleteSelectionToRestore.anchor;(e.key===t.key&&e.offset===t.offset+1||e.offset===1&&t.getNode().is(e.getNode().getPreviousSibling()))&&(c=s.postDeleteSelectionToRestore.clone(),no(c))}if(s.postDeleteSelectionToRestore=null,G(c)){let n=c.anchor,l=n.getNode();if(c.isCollapsed()){e.type===`Range`&&r===a&&(c.dirty=!0);let i=Mo(t).event,o=i?i.timeStamp:performance.now(),{format:u,style:f,offset:p,key:m,timeStamp:h}=s.collapsedSelectionFormat,g=to(),_=!1===t.isComposing()&&g.getTextContent()===``;if(o<h+200&&n.offset===p&&n.key===m)Tn(c,u,f);else if(n.type===`text`)W(l)||d(141),En(c,l);else if(n.type===`element`&&!_){q(l)||d(259);let e=n.getNode();e.isEmpty()?function(e,t){Tn(e,t.getTextFormat(),t.getTextStyle())}(c,e):Tn(c,c.format,``)}}else{let e=n.key,t=c.focus.key,r=c.getNodes(),a=r.length,s=c.isBackward(),l=s?o:i,u=s?i:o,d=s?t:e,f=s?e:t,p=2047,m=!1;for(let e=0;e<a;e++){let t=r[e],n=t.getTextContentSize();if(W(t)&&n!==0&&!(e===0&&t.__key===d&&l===n||e===a-1&&t.__key===f&&u===0)&&(m=!0,p&=t.getFormat(),p===0))break}c.format=m?p:0}}J(t,wt)})}function Tn(e,t,n){e.format===t&&e.style===n||(e.format=t,e.style=n,e.dirty=!0)}function En(e,t){Tn(e,t.getFormat(),t.getStyle())}function Dn(e){if(!e.getTargetRanges)return null;let t=e.getTargetRanges();return t.length===0?null:t[0]}function On(e){let{lastKeyCode:t}=ji()._inputState;if(e==null||e.length<=1||t==null)return;let n=t.length===1?t:t===`Enter`?`
`:t===`Tab`?`	`:null;if(!n)return;let r=K();if(!G(r)||!r.isCollapsed())return;let i=r.anchor.getNode();if(!W(i))return;let{offset:a}=r.anchor;if(i.getTextContentSize()===a){let e=i.getNextSibling();if(n===`
`){if(la(e))e.selectEnd();else if(!e){let e=Ls(i,Zr),t=e&&e.getNextSibling();q(t)&&t.selectStart()}}else n===`	`?Cr(e)&&e.selectEnd():W(e)&&e.getTextContent()[0]===n&&e.select(1,1)}else i.getTextContent()[a]===n&&i.select(a+1,a+1)}function kn(e){e.isInsertTextAfterHandledSelectionCommand=!1,e.handledSelectionCommandTimeoutId!==null&&(clearTimeout(e.handledSelectionCommandTimeoutId),e.handledSelectionCommandTimeoutId=null)}function An(e){kn(e),e.isInsertTextAfterHandledSelectionCommand=!0,e.handledSelectionCommandTimeoutId=setTimeout(()=>kn(e),0)}function jn(e,t){let n=as(e);if(os(n)&&As(n,t))return!0;let r=t.getRootElement();if(r===null)return!1;let i=is(r.ownerDocument);return i!==null&&r.contains(i)&&As(i,t)}function Mn(e){let t=e.inputType,n=Dn(e),r=ji(),i=r._inputState,a=K();if(t===`insertText`&&e.data&&i.isInsertTextAfterHandledSelectionCommand){if(kn(i),e.preventDefault(),G(a)&&!a.isCollapsed()){let e=a.isBackward()?a.anchor:a.focus;a.anchor.set(e.key,e.offset,e.type),a.focus.set(e.key,e.offset,e.type)}return!0}if(t===`deleteContentBackward`){if(a===null){let e=ni();if(!G(e))return!0;no(e.clone())}if(G(a)){let t=a.anchor.key===a.focus.key;if(function(e,t){return e.lastKeyCode===`MediaLast`&&t<e.lastKeyDownTimeStamp+30}(i,e.timeStamp)&&r.isComposing()&&t){if(Ka(null),i.lastKeyDownTimeStamp=0,setTimeout(()=>{Ki(r,()=>{Ka(null)})},30),G(a)){let e=a.anchor.getNode();e.markDirty(),W(e)||d(142),En(a,e)}}else{if(Ka(null),v&&n!==null&&!n.collapsed&&(a.applyDOMRange(n),!a.isCollapsed()))return e.preventDefault(),a.removeText(),!0;e.preventDefault();let o=a.anchor.getNode(),s=o.getTextContent(),c=o.canInsertTextAfter(),l=a.anchor.offset===0&&a.focus.offset===s.length,u=S&&t&&!l&&c;if(u&&a.isCollapsed()&&(u=!Zi(Co(a.anchor,!0))),!u){J(r,At,!0);let e=K();S&&G(e)&&e.isCollapsed()&&(i.postDeleteSelectionToRestore=e,setTimeout(()=>i.postDeleteSelectionToRestore=null))}}return!0}}if(!G(a))return!0;let o=e.data;i.unprocessedBeforeInputData!==null&&lo(!1,r,i.unprocessedBeforeInputData),a.dirty&&i.unprocessedBeforeInputData===null||!a.isCollapsed()||$i(a.anchor.getNode())||n===null||a.applyDOMRange(n),i.unprocessedBeforeInputData=null;let s=a.anchor,c=a.focus,l=s.getNode(),u=c.getNode();if(t===`insertText`||t===`insertTranspose`){if(o===`
`)e.preventDefault(),J(r,jt,!1);else if(o===`

`)e.preventDefault(),J(r,Mt);else if(o==null&&e.dataTransfer){let t=e.dataTransfer.getData(`text/plain`);e.preventDefault(),a.insertRawText(t)}else o!=null&&Sn(a,n,o,e.timeStamp,!0)?(e.preventDefault(),J(r,Nt,o),On(o)):i.unprocessedBeforeInputData=o;return i.lastBeforeInputInsertTextTimeStamp=e.timeStamp,!0}switch(e.preventDefault(),t){case`insertFromYank`:case`insertFromDrop`:case`insertReplacementText`:J(r,Nt,e),On((e.dataTransfer?e.dataTransfer.getData(`text/plain`):null)??e.data);break;case`insertFromComposition`:{let t=i.hadOrphanedCompositionEvents;i.hadOrphanedCompositionEvents=!1;let n=r._compositionKey;Ka(null),t||J(r,Nt,e),In(n);break}case`insertLineBreak`:Ka(null),J(r,jt,!1);break;case`insertParagraph`:Ka(null),i.isInsertLineBreak&&!v?(i.isInsertLineBreak=!1,J(r,jt,!1)):J(r,Mt);break;case`insertFromPaste`:case`insertFromPasteAsQuotation`:J(r,Pt,e);break;case`deleteByComposition`:(function(e,t){return e!==t||q(e)||q(t)||!La(e)||!La(t)})(l,u)&&J(r,Ft,e);break;case`deleteByDrag`:Oo(Qn),J(r,Ft,e);break;case`deleteByCut`:J(r,Ft,e);break;case`deleteContent`:J(r,At,!1);break;case`deleteWordBackward`:J(r,It,!0);break;case`deleteWordForward`:J(r,It,!1);break;case`deleteHardLineBackward`:case`deleteSoftLineBackward`:J(r,Lt,!0);break;case`deleteContentForward`:case`deleteHardLineForward`:case`deleteSoftLineForward`:J(r,Lt,!1);break;case`formatStrikeThrough`:J(r,Rt,`strikethrough`);break;case`formatBold`:J(r,Rt,`bold`);break;case`formatItalic`:J(r,Rt,`italic`);break;case`formatUnderline`:J(r,Rt,`underline`);break;case`historyUndo`:J(r,zt);break;case`historyRedo`:J(r,Bt)}return!0}function Nn(e){let t=ji(),n=t._inputState,r=K(),i=e.data,a=Dn(e),o=!1;if(i!=null&&G(r)){let s=Uo(Mo(t)),c=s===null?null:$o(s,t._rootElement),l=e.inputType===`insertCompositionText`&&n.compositionPhase!==`ending-firefox`&&!t.isComposing();l&&(n.hadOrphanedCompositionEvents=!0);let u=r.anchor.getNode(),d=e.inputType===`insertCompositionText`&&n.compositionPhase!==`ending-firefox`&&t.isComposing()&&W(u)&&Ra(u);if(!l&&!d&&Sn(r,a,i,e.timeStamp,!1,c)){if(o=!0,n.compositionPhase===`ending-firefox`){let e=Ln(t,i);if(n.compositionPhase=`idle`,e)return Oo($n),ro(),!0}let a=r.anchor.getNode();if(s===null||c===null)return!0;let l=r.isBackward(),u=l?r.anchor.offset:r.focus.offset,d=l?r.focus.offset:r.anchor.offset;_&&!r.isCollapsed()&&W(a)&&c.anchorNode!==null&&a.getTextContent().slice(0,u)+i+a.getTextContent().slice(u+d)===co(c.anchorNode)||J(t,Nt,i);let f=i.length;g&&f>1&&e.inputType===`insertCompositionText`&&!t.isComposing()&&(r.anchor.offset-=f,r._cachedNodes=null,r._cachedIsBackward=null),S&&t.isComposing()&&(n.lastKeyDownTimeStamp=0,Ka(null))}}return o||(lo(!1,t,i===null?void 0:i),n.compositionPhase===`ending-firefox`&&(Ln(t,i||void 0),Oo(`composition-end`),n.compositionPhase=`idle`)),ro(),!0}function Pn(e){let t=ji(),n=t._inputState,r=K();if(G(r)&&!t.isComposing()){n.compositionPhase=`composing`,n.hadOrphanedCompositionEvents=!1;let i=r.anchor,a=r.anchor.getNode();if(Ka(i.key),Oo(`composition-start`),e.timeStamp<n.lastKeyDownTimeStamp+30||i.type===`element`||!r.isCollapsed()||!S&&(a.getFormat()!==r.format||W(a)&&a.getStyle()!==r.style)||W(a)&&(Ra(a)||i.offset===0&&!a.canInsertTextBefore()||i.offset===a.getTextContentSize()&&!a.canInsertTextAfter())){J(t,Nt,T);let e=K();G(e)&&Ka(e.anchor.key)}}return!0}function Fn(e){let t=ji();return t._inputState.compositionPhase=`idle`,Ln(t,e.data),Oo($n),!0}function In(e){if(e===null)return;let t=Ja(e);if(!W(t)||t.getType()===`text`||Ra(t)||!t.isAttached())return;let n=K(),r=G(n)&&n.anchor.key===e?n.anchor.offset:null,i=yr(t.getTextContent());if(i.setFormat(t.getFormat()),i.setStyle(t.getStyle()),t.replace(i),r!==null){let e=Math.min(r,i.getTextContentSize());i.select(e,e)}}function Ln(e,t){let n=e._compositionKey;if(Ka(null),n!==null&&t!=null){if(t===``){let t=Ja(n),r=e.getElementByKey(n),i=r!==null&&W(t)?vs(t,r,e):null;if(i!==null&&i.nodeValue!==null&&W(t)){let n=Uo(Mo(e)),r=n&&$o(n,e._rootElement),a=null,o=null;r!==null&&r.anchorNode===i&&(a=r.anchorOffset,o=r.focusOffset),uo(t,i.nodeValue,a,o,!0)}return In(n),!1}if(t[t.length-1]===`
`){let t=K();if(G(t)||Nr(t)){if(G(t)){let e=t.focus;t.anchor.set(e.key,e.offset,e.type)}return J(e,Jt,null),In(n),!1}}let r=Ja(n);if(r!==null&&W(r)&&Ra(r)){r.markDirty();let e=K(),i=r.getTextContentSize(),a=G(e)&&e.anchor.key===n?e.anchor.offset:i;return r.select(a,a).insertText(t),!0}}return lo(!0,e,t),In(n),!1}function Rn(e){let t=ji(),n=t._inputState;if(e.key==null)return!0;if(n.compositionPhase===`ending-safari`){let r=vo(e);if(r&&Ki(t,()=>{Ln(t,n.compositionEndData)}),n.compositionPhase=`idle`,n.compositionEndData=``,r)return!0}if(function(e){return ho(e,`ArrowRight`,{shiftKey:`any`})}(e))J(t,Ht,e);else if(function(e){return ho(e,`ArrowRight`,{...go,shiftKey:`any`})}(e))J(t,Ut,e);else if(function(e){return ho(e,`ArrowLeft`,{shiftKey:`any`})}(e))J(t,Wt,e);else if(function(e){return ho(e,`ArrowLeft`,{...go,shiftKey:`any`})}(e))J(t,Gt,e);else if(function(e){return ho(e,`ArrowUp`,{altKey:`any`,shiftKey:`any`})}(e))J(t,Kt,e);else if(function(e){return ho(e,`ArrowDown`,{altKey:`any`,shiftKey:`any`})}(e))J(t,qt,e);else if(function(e){return ho(e,`Enter`,{altKey:`any`,ctrlKey:`any`,metaKey:`any`,shiftKey:!0})}(e))n.isInsertLineBreak=!0,J(t,Jt,e);else if(function(e){return e.key===` `}(e))J(t,Yt,e);else if(function(e){return h&&ho(e,`o`,{ctrlKey:!0})}(e))e.preventDefault(),n.isInsertLineBreak=!0,J(t,jt,!0);else if(function(e){return ho(e,`Enter`,{altKey:`any`,ctrlKey:`any`,metaKey:`any`})}(e))n.isInsertLineBreak=!1,J(t,Jt,e);else if(function(e){return ho(e,`Backspace`,{shiftKey:`any`})||h&&ho(e,`h`,{ctrlKey:!0})}(e))vo(e)?J(t,Xt,e)&&An(n):(e.preventDefault(),J(t,At,!0));else if(function(e){return e.key===`Escape`}(e))J(t,Zt,e);else if(function(e){return ho(e,`Delete`,{})||h&&ho(e,`d`,{ctrlKey:!0})}(e))(function(e){return e.key===`Delete`})(e)?J(t,Qt,e):(e.preventDefault(),J(t,At,!1));else if(function(e){return ho(e,`Backspace`,_o)}(e))e.preventDefault(),J(t,It,!0);else if(function(e){return ho(e,`Delete`,_o)}(e))e.preventDefault(),J(t,It,!1);else if(function(e){return h&&ho(e,`Backspace`,{metaKey:!0})}(e))e.preventDefault(),J(t,Lt,!0);else if(function(e){return h&&(ho(e,`Delete`,{metaKey:!0})||ho(e,`k`,{ctrlKey:!0}))}(e))e.preventDefault(),J(t,Lt,!1);else if(function(e){return ho(e,`b`,go)}(e))e.preventDefault(),J(t,Rt,`bold`);else if(function(e){return ho(e,`u`,go)}(e))e.preventDefault(),J(t,Rt,`underline`);else if(function(e){return ho(e,`i`,go)}(e))e.preventDefault(),J(t,Rt,`italic`);else if(function(e){return ho(e,`Tab`,{shiftKey:`any`})}(e))J(t,$t,e);else if(function(e){return ho(e,`z`,go)}(e))e.preventDefault(),J(t,zt);else if(function(e){return h?ho(e,`z`,{metaKey:!0,shiftKey:!0}):ho(e,`y`,{ctrlKey:!0})||ho(e,`z`,{ctrlKey:!0,shiftKey:!0})}(e))e.preventDefault(),J(t,Bt);else{let r=t._editorState._selection;(function(e){return ho(e,`a`,go)})(e)?(e.preventDefault(),J(t,sn,e)&&An(n)):r===null||G(r)||(function(e){return ho(e,`c`,go)}(e)?(e.preventDefault(),J(t,an,e)):function(e){return ho(e,`x`,go)}(e)&&(e.preventDefault(),J(t,on,e)))}return function(e){return e.ctrlKey||e.shiftKey||e.altKey||e.metaKey}(e)&&t.dispatchCommand(mn,e),!0}function zn(e){let t=e.__lexicalEventHandles;return t===void 0&&(t=[],e.__lexicalEventHandles=t),t}const Bn=new Map;function Vn(e){let t=Wo(e.target);if(t===null)return;let n=Do(e.target),r=null,i=null,a=n===null?void 0:bn.get(n);if(n!==null){if(a!==void 0){let e=a.editors,n=a.hasShadowEditor;if(n===void 0){n=!1;for(let t of e)if(t._rootElement!==null&&Go(t._rootElement.getRootNode())){n=!0;break}a.hasShadowEditor=n}if(n){let n=null,a=null;for(let o of e){let e=o._rootElement;if(e===null)continue;let s=$o(t,e).anchorNode;if(s!==null&&Fa(s)===o){if(Go(e.getRootNode())){r=o,i=s;break}n===null&&(n=o,a=s)}}r===null&&n!==null&&(r=n,i=a)}else{let e=t.anchorNode;e===null||os(e)&&e.shadowRoot!==null||(r=Fa(e),r!==null&&(i=e))}}if(r===null){let e=is(n);r=e===null?null:Fa(e)}}if(r===null)return;if(r._inputState.isSelectionChangeFromMouseDown){if(a!==void 0)for(let e of a.editors)e._inputState.isSelectionChangeFromMouseDown=!1;Ki(r,()=>{let n=ni(),a=i??$o(t,r._rootElement).anchorNode;(os(a)||za(a))&&no(ti(n,t,r,e))})}let o=oo(r),s=o[o.length-1],c=s._key,l=Bn.get(c),u=l||s;u!==r&&wn(t,u,!1),wn(t,r,!0),r===s?l&&Bn.delete(c):Bn.set(c,r)}function Hn(e){e._lexicalHandled=!0}function Un(e){return!0===e._lexicalHandled}function Wn(e){let t=yn.get(e);if(t===void 0)return;let n=bn.get(t);if(n===void 0)return;yn.delete(e);let r=Ia(e);Pa(r)?(function(e){if(e._parentEditor!==null){let t=oo(e),n=t[t.length-1]._key;Bn.get(n)===e&&Bn.delete(n)}else Bn.delete(e._key)}(r),n.editors.delete(r),n.hasShadowEditor=void 0,e.__lexicalEditor=null):r&&d(198);let i=zn(e);for(let e=0;e<i.length;e++)i[e]();e.__lexicalEventHandles=[]}function Gn(e,t,n){Di();let r=e.__key,i=e.getParent();if(i===null)return void(Us(e)!==null&&d(367,r,String(Us(e))));let a=function(e){let t=K();if(!G(t)||!q(e))return t;let{anchor:n,focus:r}=t,i=n.getNode(),a=r.getNode();return Ao(i,e)&&n.set(e.__key,0,`element`),Ao(a,e)&&r.set(e.__key,0,`element`),t}(e),o=!1;if(G(a)&&t){let t=a.anchor,n=a.focus;t.key===r&&(ai(t,e,i,e.getPreviousSibling(),e.getNextSibling()),o=!0),n.key===r&&(ai(n,e,i,e.getPreviousSibling(),e.getNextSibling()),o=!0)}else Nr(a)&&t&&e.isSelected()&&e.selectPrevious();if(G(a)&&t&&!o){let t=e.getIndexWithinParent();Wa(e),ri(a,i,t,-1)}else Wa(e);n||Io(i)||i.canBeEmpty()||!i.isEmpty()||Gn(i,t),t&&a&&$i(i)&&i.isEmpty()&&i.selectEnd()}const Kn=Symbol.for(`ephemeral`);function qn(e){return e[Kn]||!1}const Jn={configurable:!0,enumerable:!1,value:void 0,writable:!0};var Yn=class{__type;__key;__parent;__prev;__next;__state;[Ne];static getType(){let{ownNodeType:e}=Ps(this);return e===void 0&&d(64,this.name),e}static clone(e){d(65,this.name)}$config(){return{}}config(e,t){let n=t.extends||zs(this.constructor);return Object.assign(t,{extends:n}),typeof e==`string`&&Object.assign(t,{type:e}),{[e]:t}}afterCloneFrom(e){this.__key===e.__key?(this.__parent=e.__parent,this.__next=e.__next,this.__prev=e.__prev,this.__state=e.__state):e.__state&&(this.__state=e.__state.getWritable(this))}resetOnCopyNodeFrom(e){this.__state&&=this.__state.getWritable(this).resetOnCopyNode()}static importDOM;constructor(e){this.__type=this.constructor.getType(),this.__parent=null,this.__prev=null,this.__next=null,Object.defineProperty(this,"__state",Jn),Object.defineProperty(this,Ne,Jn),Ua(this,e)}getType(){return this.__type}isInline(){d(137,this.constructor.name)}isAttached(){let e=this.__key;for(;e!==null;){if(e===`root`)return!0;let t=Ja(e);if(t===null)break;e=t.__parent===null?Us(t):t.__parent}return!1}isSelected(e){let t=e||K();if(t==null)return!1;let n=t.getNodes().some(e=>e.__key===this.__key);if(W(this))return n;if(G(t)&&t.anchor.type===`element`&&t.focus.type===`element`){if(t.isCollapsed())return!1;let e=this.getParent();if(Zi(this)&&this.isInline()&&e){let n=t.isBackward()?t.focus:t.anchor;if(e.is(n.getNode())&&n.offset===e.getChildrenSize()&&this.is(e.getLastChild()))return!1}}return n}getKey(){return this.__key}getIndexWithinParent(){let e=this.getParent();if(e===null)return-1;let t=e.getFirstChild(),n=0;for(;t!==null;){if(this.is(t))return n;n++,t=t.getNextSibling()}return-1}getParent(){let e=this.getLatest().__parent;return e===null?null:Ja(e)}getParentOrThrow(){let e=this.getParent();return e===null&&d(66,this.__key),e}getTopLevelElement(){let e=this;for(;e!==null;){let t=e.getParent();if(Io(t)||Us(e)!==null)return q(e)||e===this&&Zi(e)||d(194),e;e=t}return null}getTopLevelElementOrThrow(){let e=this.getTopLevelElement();return e===null&&d(67,this.__key),e}getParents(){let e=[],t=this.getParent();for(;t!==null;)e.push(t),t=t.getParent();return e}getParentKeys(){let e=[],t=this.getParent();for(;t!==null;)e.push(t.__key),t=t.getParent();return e}getPreviousSibling(){let e=this.getLatest().__prev;return e===null?null:Ja(e)}getPreviousSiblings(){let e=[],t=this.getParent();if(t===null)return e;let n=t.getFirstChild();for(;n!==null&&!n.is(this);)e.push(n),n=n.getNextSibling();return e}getNextSibling(){let e=this.getLatest().__next;return e===null?null:Ja(e)}getNextSiblings(){let e=[],t=this.getNextSibling();for(;t!==null;)e.push(t),t=t.getNextSibling();return e}getCommonAncestor(e){let t=q(this)?this:this.getParent(),n=q(e)?e:e.getParent(),r=t&&n?zc(t,n):null;return r?r.commonAncestor:null}is(e){return e!=null&&this.__key===e.__key}isBefore(e){let t=zc(this,e);return t!==null&&(t.type===`descendant`||(t.type===`branch`?Ic(t)===-1:(t.type!==`same`&&t.type!==`ancestor`&&d(279),!1)))}isParentOf(e){return Ao(e,this)}getNodesBetween(e){let t=this.isBefore(e),n=[],r=new Set,i=this;for(;i!==null;){let a=i.__key;if(r.has(a)||(r.add(a),n.push(i)),i===e)break;let o=q(i)?t?i.getFirstChild():i.getLastChild():null;if(o!==null){i=o;continue}let s=t?i.getNextSibling():i.getPreviousSibling();if(s!==null){i=s;continue}let c=i.getParentOrThrow();if(r.has(c.__key)||n.push(c),c===e)break;let l=null,u=c;do{if(u===null&&d(68),l=t?u.getNextSibling():u.getPreviousSibling(),u=u.getParent(),u===null)break;l!==null||r.has(u.__key)||n.push(u)}while(l===null);i=l}return t||n.reverse(),n}isDirty(){let e=ji()._dirtyLeaves;return e!==null&&e.has(this.__key)}getLatest(){if(qn(this))return this;let e=Ja(this.__key);return e===null&&d(113),e}getWritable(){if(qn(this))return this;Di();let e=ki(),t=ji(),n=e._nodeMap,r=this.__key,i=this.getLatest(),a=t._cloneNotNeeded,o=K();if(o!==null&&o.setCachedNodes(null),a.has(r))return Ga(i),i;let s=Ss(i);return a.add(r),Ga(s),n.set(r,s),s}getTextContent(){return nc(this)}getTextContentSize(){return this.getTextContent().length}createDOM(e,t){d(70)}updateDOM(e,t,n){d(71)}getDOMSlot(e){return new ee(e)}exportDOM(e){return{element:this.createDOM(e._config,e)}}exportJSON(){let e=this.__state?this.__state.toJSON():void 0;return{type:this.__type,version:1,...e}}static importJSON(e){d(18,this.name)}updateFromJSON(e){return function(e,t){let n=e.getWritable(),r=t.$,i=r;for(let e of Ce(n).flatKeys)e in t&&(i!==void 0&&i!==r||(i={...r}),i[e]=t[e]);return(n.__state||i)&&Se(e).updateFromJSON(i),n}(this,e)}static transform(){return null}remove(e){Gn(this,!0,e)}replace(e,t){Di();let n=K();n!==null&&(n=n.clone()),zo(this,e);let r=this.getLatest(),i=this.__key,a=e.__key,o=e.getWritable(),s=this.getParentOrThrow().getWritable(),c=s.__size,l=o.getParent(),u=l===null?-1:o.getIndexWithinParent();Wa(o),l!==null&&G(n)&&ri(n,l,u,-1);let f=r.getPreviousSibling(),p=r.getNextSibling(),m=r.__prev,h=r.__next,g=r.__parent;Gn(r,!1,!0),f===null?s.__first=a:f.getWritable().__next=a,o.__prev=m,p===null?s.__last=a:p.getWritable().__prev=a,o.__next=h,o.__parent=g,s.__size=c;let _=0;t&&(q(this)&&q(o)||d(139),_=o.getChildrenSize(),o.splice(_,0,this.getChildren()));let v=Js(this);if(v.length>0){Vs(this)&&Vs(o)||d(368,this.__key,o.__key);for(let e of v){let t=Ys(this,e);t!==null&&(oc(this,e),ac(o,e,t))}}if(G(n)){no(n);let e=n.anchor,r=n.focus;e.key===i&&(t&&e.type===`element`?e.set(o.__key,_+e.offset,`element`):Dr(e,o)),r.key===i&&(t&&r.type===`element`?r.set(o.__key,_+r.offset,`element`):Dr(r,o))}return qa()===i&&Ka(a),o}insertAfter(e,t=!0){Di(),zo(this,e);let n=this.getWritable(),r=e.getWritable();this.getParentOrThrow();let i=r.getParent(),a=K(),o=!1,s=!1;if(i!==null){let n=e.getIndexWithinParent();if(G(a)){let e=i.__key,t=a.anchor,r=a.focus;o=t.type===`element`&&t.key===e&&t.offset===n+1,s=r.type===`element`&&r.key===e&&r.offset===n+1}Wa(r),t&&G(a)&&ri(a,i,n,-1)}else Wa(r);let c=this.getNextSibling(),l=this.getParentOrThrow().getWritable(),u=r.__key,d=n.__next;if(c===null?l.__last=u:c.getWritable().__prev=u,l.__size++,n.__next=u,r.__next=d,r.__prev=n.__key,r.__parent=n.__parent,t&&G(a)){let e=this.getIndexWithinParent();ri(a,l,e+1);let t=l.__key;o&&a.anchor.set(t,e+2,`element`),s&&a.focus.set(t,e+2,`element`)}return e}insertBefore(e,t=!0){Di(),zo(this,e);let n=this.getWritable(),r=e.getWritable();this.getParentOrThrow();let i=r.__key,a=K(),o=r.getParent(),s=o===null?-1:r.getIndexWithinParent();Wa(r),o!==null&&t&&G(a)&&ri(a,o,s,-1);let c=this.getPreviousSibling(),l=this.getParentOrThrow().getWritable(),u=n.__prev,d=this.getIndexWithinParent();return c===null?l.__first=i:c.getWritable().__next=i,l.__size++,n.__prev=i,r.__prev=u,r.__next=n.__key,r.__parent=n.__parent,t&&G(a)&&ri(a,this.getParentOrThrow(),d),e}isParentRequired(){return!1}createParentElementNode(){return ha()}selectStart(){return this.selectPrevious()}selectEnd(){return this.selectNext(0,0)}selectPrevious(e,t){Di();let n=Ws(this);if(n!==null)return n.selectPrevious(e,t);let r=this.getPreviousSibling(),i=this.getParentOrThrow();if(r===null)return i.select(0,0);if(q(r))return r.select();if(!W(r)){let e=r.getIndexWithinParent()+1;return i.select(e,e)}return r.select(e,t)}selectNext(e,t){Di();let n=Ws(this);if(n!==null)return n.selectNext(e,t);let r=this.getNextSibling(),i=this.getParentOrThrow();if(r===null)return i.select();if(q(r))return r.select(0,0);if(!W(r)){let e=r.getIndexWithinParent();return i.select(e,e)}return r.select(e,t)}markDirty(){this.getWritable()}reconcileObservedMutation(e,t){this.markDirty()}};function Xn(e){return e instanceof Yn}const Zn=`history-merge`,Qn=`skip-selection-focus`,$n=`composition-end`;function er(e){let t={};if(!e)return t;let n=``,r=``,i=null,a=!1,o=!1,s=!1,c=0,l=e.length,u=-1;for(let d=0;d<l;d++){let l=e[d];if(a)l===`*`&&e[d+1]===`/`&&(a=!1,d++);else if(o)u===-1&&(u=d),o=!1;else if(i===null)if(l!==`/`||e[d+1]!==`*`)if(l!==`"`&&l!==`'`)if(l!==`(`)if(l!==`)`)if(s||l!==`:`||c!==0){if(l===`;`&&c===0){u!==-1&&(s?r+=e.slice(u,d):n+=e.slice(u,d),u=-1);let i=n.trim(),a=r.trim();i!==``&&a!==``&&(t[i]=a),n=``,r=``,s=!1;continue}u===-1&&(u=d)}else u!==-1&&(n+=e.slice(u,d),u=-1),s=!0;else u===-1&&(u=d),c=Math.max(0,c-1);else u===-1&&(u=d),c++;else u===-1&&(u=d),i=l;else u!==-1&&(s?r+=e.slice(u,d):n+=e.slice(u,d),u=-1),a=!0,d++;else u===-1&&(u=d),l===`\\`?o=!0:l===i&&(i=null)}u!==-1&&(s?r+=e.slice(u,l):n+=e.slice(u,l));let d=n.trim(),f=r.trim();return d!==``&&f!==``&&(t[d]=f),t}function tr(e,t,n){let r=n.trimEnd(),i=r.length-10;i>=0&&r.slice(i).toLowerCase()===`!important`?e.setProperty(t,r.slice(0,i).trim(),`important`):e.setProperty(t,n,``)}function nr(e,t,n=``){if(t===n)return;let r=er(n),i=er(t);for(let t in i)delete r[t],tr(e,t,i[t]);for(let t in r)e.removeProperty(t)}function rr(e,t){return 16&t?`code`:t&128?`mark`:32&t?`sub`:64&t?`sup`:null}function ir(e,t){return 1&t?`strong`:2&t?`em`:`span`}function ar(e,t,n,r,i){let a=r.classList,o=bo(i,`base`);o!==void 0&&a.add(...o),o=bo(i,`underlineStrikethrough`);let s=!1,c=8&t&&4&t;o!==void 0&&(8&n&&4&n?(s=!0,c||a.add(...o)):c&&a.remove(...o));for(let e in E){let r=E[e];if(o=bo(i,e),o!==void 0)if(n&r){if(s&&(e===`underline`||e===`strikethrough`)){t&r&&a.remove(...o);continue}((t&r)===0||c&&e===`underline`||e===`strikethrough`)&&a.add(...o)}else t&r&&a.remove(...o)}}function or(e,t,n){let r=n.isComposing(),i=e+(r?w:``),a=ms(),o=hs(a).$getDOMSlot(n,t,a),s=o.getFirstChild();if(s===null||s.nodeType!==Node.TEXT_NODE)return void o.insertChild(Xo().createTextNode(i));let c=s,l=c.nodeValue;if(l!==i)if(r||g){let[e,t,n]=function(e,t){let n=e.length,r=t.length,i=0,a=0;for(;i<n&&i<r&&e[i]===t[i];)i++;for(;a+i<n&&a+i<r&&e[n-a-1]===t[r-a-1];)a++;return[i,n-i-a,t.slice(i,r-a)]}(l,i);t!==0&&c.deleteData(e,t),c.insertData(e,n)}else c.nodeValue=i}function sr(e,t,n,r,i,a){or(i,e,t);let o=a.theme.text;o!==void 0&&ar(0,0,r,e,o)}function cr(e,t){let n=Xo().createElement(t);return n.appendChild(e),n}function lr(e){return e!=null&&!0===e.__isInlineFormattable}var ur=class extends Yn{__text;__format;__style;__mode;__detail;get __isInlineFormattable(){return!0}$config(){return this.config(`text`,{importDOM:{"#text":()=>({conversion:hr,priority:0}),b:()=>({conversion:fr,priority:0}),code:()=>({conversion:vr,priority:0}),em:()=>({conversion:vr,priority:0}),i:()=>({conversion:vr,priority:0}),mark:()=>({conversion:vr,priority:0}),s:()=>({conversion:vr,priority:0}),span:()=>({conversion:dr,priority:0}),strong:()=>({conversion:vr,priority:0}),sub:()=>({conversion:vr,priority:0}),sup:()=>({conversion:vr,priority:0}),u:()=>({conversion:vr,priority:0})}})}afterCloneFrom(e){super.afterCloneFrom(e),this.__text=e.__text,this.__format=e.__format,this.__style=e.__style,this.__mode=e.__mode,this.__detail=e.__detail}constructor(e=``,t){super(t),this.__text=e,this.__format=0,this.__style=``,this.__mode=0,this.__detail=0}getFormat(){return this.getLatest().__format}getDetail(){return this.getLatest().__detail}getMode(){return j[this.getLatest().__mode]}getStyle(){return this.getLatest().__style}isToken(){return this.getLatest().__mode===1}isComposing(){return this.__key===qa()}isSegmented(){return this.getLatest().__mode===2}isDirectionless(){return!!(1&this.getLatest().__detail)}isUnmergeable(){return!!(2&this.getLatest().__detail)}hasFormat(e){let t=E[e];return(this.getFormat()&t)!==0}isSimpleText(){return this.__type===`text`&&this.__mode===0}getTextContent(){return this.getLatest().__text}getFormatFlags(e,t){return Ha(this.getLatest().__format,e,t)}canHaveFormat(){return!0}isInline(){return!0}createDOM(e,t){let n=this.__format,r=rr(0,n),i=ir(0,n),a=r===null?i:r,o=Xo().createElement(a),s=o;this.hasFormat(`code`)&&o.setAttribute(`spellcheck`,`false`),r!==null&&(s=Xo().createElement(i),o.appendChild(s)),sr(s,this,0,n,this.__text,e);let c=this.__style;return c!==``&&nr(o.style,c),o}updateDOM(e,t,n){let r=this.__text,i=e.__format,a=this.__format,o=rr(0,i),s=rr(0,a),c=ir(0,i),l=ir(0,a);if((o===null?c:o)!==(s===null?l:s))return!0;if(o===s&&c!==l){let e=t.firstChild;e??d(48);let i=Xo().createElement(l);return sr(i,this,0,a,r,n),t.replaceChild(i,e),!1}let u=t;s!==null&&o!==null&&(u=t.firstChild,u??d(49)),or(r,u,this);let f=n.theme.text;f!==void 0&&i!==a&&ar(0,i,a,u,f);let p=e.__style,m=this.__style;return p!==m&&nr(t.style,m,p),!1}updateFromJSON(e){return super.updateFromJSON(e).setTextContent(e.text).setFormat(e.format).setDetail(e.detail).setMode(e.mode).setStyle(e.style)}exportDOM(e){let{element:t}=super.exportDOM(e);return os(t)||d(132),t.style.whiteSpace=`pre-wrap`,this.hasFormat(`lowercase`)?t.style.textTransform=`lowercase`:this.hasFormat(`uppercase`)?t.style.textTransform=`uppercase`:this.hasFormat(`capitalize`)&&(t.style.textTransform=`capitalize`),this.hasFormat(`bold`)&&(t=cr(t,`b`)),this.hasFormat(`italic`)&&(t=cr(t,`i`)),this.hasFormat(`strikethrough`)&&(t=cr(t,`s`)),this.hasFormat(`underline`)&&(t=cr(t,`u`)),{element:t}}exportJSON(){return{detail:this.getDetail(),format:this.getFormat(),mode:this.getMode(),style:this.getStyle(),text:this.getTextContent(),...super.exportJSON()}}selectionTransform(e,t){}setFormat(e){let t=this.getWritable();return t.__format=typeof e==`string`?E[e]:e,t}setDetail(e){let t=this.getWritable();return t.__detail=typeof e==`string`?D[e]:e,t}setStyle(e){let t=this.getWritable();return t.__style=e,t}toggleFormat(e){let t=Ha(this.getFormat(),e,null);return this.setFormat(t)}toggleDirectionless(){let e=this.getWritable();return e.__detail^=1,e}toggleUnmergeable(){let e=this.getWritable();return e.__detail^=2,e}setMode(e){let t=A[e];if(this.__mode===t)return this;let n=this.getWritable();return n.__mode=t,n}setTextContent(e){if(this.__text===e)return this;let t=this.getWritable();return t.__text=e,t}select(e,t){Di();let n=e,r=t,i=K(),a=this.getTextContent(),o=this.__key;if(typeof a==`string`){let e=a.length;n===void 0&&(n=e),r===void 0&&(r=e)}else n=0,r=0;if(!G(i))return Qr(o,n,o,r,`text`,`text`);{let e=qa();e!==i.anchor.key&&e!==i.focus.key||Ka(o),i.setTextNodeRange(this,n,this,r)}return i}selectStart(){return this.select(0,0)}selectEnd(){let e=this.getTextContentSize();return this.select(e,e)}spliceText(e,t,n,r){let i=this.getWritable(),a=i.__text,o=n.length,s=e;s<0&&(s=o+s,s<0&&(s=0));let c=K();if(r&&G(c)){let t=e+o;c.setTextNodeRange(i,t,i,t)}return i.__text=a.slice(0,s)+n+a.slice(s+t),i}canInsertTextBefore(){return!0}canInsertTextAfter(){return!0}splitText(...e){Di();let t=this.getLatest(),n=t.getTextContent();if(n===``)return[];let r=t.__key,i=qa(),a=n.length;e.sort((e,t)=>e-t),e.push(a);let o=[],s=e.length;for(let t=0,r=0;t<a&&r<=s;r++){let i=e[r];i>t&&(o.push(n.slice(t,i)),t=i)}let c=o.length;if(c===1)return[t];let l=o[0],u=t.getParent(),d,f=t.getFormat(),p=t.getStyle(),m=t.__detail,h=!1,g=null,_=null,v=K();if(G(v)){let[e,t]=v.isBackward()?[v.focus,v.anchor]:[v.anchor,v.focus];e.type===`text`&&e.key===r&&(g=e),t.type===`text`&&t.key===r&&(_=t)}t.isSegmented()?(d=yr(l),d.__format=f,d.__style=p,d.__detail=m,d.__state=De(t,d),h=!0):d=t.setTextContent(l);let y=[d];for(let e=1;e<c;e++){let n=yr(o[e]);n.__format=f,n.__style=p,n.__detail=m,n.__state=De(t,n);let a=n.__key;i===r&&Ka(a),y.push(n)}let b=g?g.offset:null,x=_?_.offset:null,S=0;for(let e of y){if(!g&&!_)break;let t=S+e.getTextContentSize();if(g!==null&&b!==null&&b<=t&&b>=S&&(g.set(e.getKey(),b-S,`text`),b<t&&(g=null)),_!==null&&x!==null&&x<=t&&x>=S){_.set(e.getKey(),x-S,`text`);break}S=t}if(u!==null){(function(e){let t=e.getPreviousSibling(),n=e.getNextSibling();t!==null&&Ga(t),n!==null&&Ga(n)})(this);let e=u.getWritable(),t=this.getIndexWithinParent();h?(e.splice(t,0,y),this.remove()):e.splice(t,1,y),G(v)&&ri(v,u,t,c-1)}return y}mergeWithSibling(e){let t=e===this.getPreviousSibling();t||e===this.getNextSibling()||d(50);let n=this.__key,r=e.__key,i=this.__text,a=i.length;qa()===r&&Ka(n);let o=K();if(G(o)){let i=o.anchor,s=o.focus;i!==null&&i.key===r&&oi(i,t,n,e,a),s!==null&&s.key===r&&oi(s,t,n,e,a)}let s=e.__text,c=t?s+i:i+s;this.setTextContent(c);let l=this.getWritable();return e.remove(),l}isTextEntity(){return!1}};function dr(e){return{forChild:br(e.style),node:null}}function fr(e){let t=e,n=t.style.fontWeight===`normal`;return{forChild:br(t.style,n?void 0:`bold`),node:null}}const pr=new WeakMap;function mr(e){if(!os(e))return!1;if(e.nodeName===`PRE`)return!0;let t=e.style.whiteSpace;return typeof t==`string`&&t.startsWith(`pre`)}function hr(e){let t=e;e.parentElement===null&&d(129);let n=t.textContent||``;if(function(e){let t,n=e.parentNode,r=[e];for(;n!==null&&(t=pr.get(n))===void 0&&!mr(n);)r.push(n),n=n.parentNode;let i=t===void 0?n:t;for(let e=0;e<r.length;e++)pr.set(r[e],i);return i}(t)!==null)return{node:di(n)};if(n=n.replace(/\r/g,``).replace(/[ \t\n]+/g,` `),n===``)return{node:null};if(n[0]===` `){let e=t,r=!0;for(;e!==null&&(e=gr(e,!1))!==null;){let t=e.textContent||``;if(t.length>0){/[ \t\n]$/.test(t)&&(n=n.slice(1)),r=!1;break}}r&&(n=n.slice(1))}if(n[n.length-1]===` `){let e=t,r=!0;for(;e!==null&&(e=gr(e,!0))!==null;)if((e.textContent||``).replace(/^( |\t|\r?\n)+/,``).length>0){r=!1;break}r&&(n=n.slice(0,n.length-1))}return n===``?{node:null}:{node:yr(n)}}function gr(e,t){let n=e;for(;;){let e;for(;(e=t?n.nextSibling:n.previousSibling)===null;){let e=n.parentElement;if(e===null)return null;n=e}if(n=e,os(n)){let e=n.style.display;if(e===``&&!us(n)||e!==``&&!e.startsWith(`inline`))return null}let r=n;for(;(r=t?n.firstChild:n.lastChild)!==null;)n=r;if(za(n))return n;if(n.nodeName===`BR`)return null}}const _r={code:`code`,em:`italic`,i:`italic`,mark:`highlight`,s:`strikethrough`,strong:`bold`,sub:`subscript`,sup:`superscript`,u:`underline`};function vr(e){let t=_r[e.nodeName.toLowerCase()];return t===void 0?{node:null}:{forChild:br(e.style,t),node:null}}function yr(e=``){return Ro(new ur(e))}function W(e){return e instanceof ur}function br(e,t){let n=e.fontWeight,r=e.textDecoration.split(` `),i=n===`700`||n===`bold`,a=r.includes(`line-through`),o=e.fontStyle===`italic`,s=r.includes(`underline`),c=e.verticalAlign;return e=>W(e)||lr(e)?(i&&!e.hasFormat(`bold`)&&e.toggleFormat(`bold`),a&&!e.hasFormat(`strikethrough`)&&e.toggleFormat(`strikethrough`),o&&!e.hasFormat(`italic`)&&e.toggleFormat(`italic`),s&&!e.hasFormat(`underline`)&&e.toggleFormat(`underline`),c!==`sub`||e.hasFormat(`subscript`)||e.toggleFormat(`subscript`),c!==`super`||e.hasFormat(`superscript`)||e.toggleFormat(`superscript`),t&&!e.hasFormat(t)&&e.toggleFormat(t),e):e}var xr=class extends ur{$config(){return this.config(`tab`,{extends:ur})}constructor(e=void 0){super(`	`,e),this.__detail=2}createDOM(e){let t=super.createDOM(e),n=bo(e.theme,`tab`);return n!==void 0&&t.classList.add(...n),t}setTextContent(e){return super.setTextContent(`	`)}spliceText(e,t,n,r){return n===``&&t===0||n===`	`&&t===1||d(286),this}setDetail(e){return e!==2&&d(127),this}setMode(e){return e!==`normal`&&d(128),this}canInsertTextBefore(){return!1}canInsertTextAfter(){return!1}};function Sr(){return Ro(new xr)}function Cr(e){return e instanceof xr}var wr=class{key;offset;type;_selection;constructor(e,t,n){this._selection=null,this.key=e,this.offset=t,this.type=n}is(e){return this.key===e.key&&this.offset===e.offset&&this.type===e.type}isBefore(e){return this.key===e.key?this.offset<e.offset:Fc(Yc(Bc(this,`next`)),Yc(Bc(e,`next`)))<0}getNode(){let e=Ja(this.key);return e===null&&d(20),e}set(e,t,n,r){let i=this._selection,a=this.key;r&&this.key===e&&this.offset===t&&this.type===n||(this.key=e,this.offset=t,this.type=n,Ei()||(qa()===a&&Ka(e),i!==null&&(i.setCachedNodes(null),G(i)&&(i._cachedIsBackward=null),i.dirty=!0)))}};function Tr(e,t,n){return new wr(e,t,n)}function Er(e,t){let n=t.__key,r=e.offset,i=`element`;if(W(t)){i=`text`;let e=t.getTextContentSize();r>e&&(r=e)}else if(!q(t)){let e=t.getNextSibling();if(W(e))n=e.__key,r=0,i=`text`;else{let e=t.getParent();e&&(n=e.__key,r=t.getIndexWithinParent()+1)}}e.set(n,r,i)}function Dr(e,t){if(q(t)){let n=t.getLastDescendant();q(n)||W(n)?Er(e,n):Er(e,t)}else Er(e,t)}function Or(e,t,n,r){let i=e.getNode(),a=i.getChildAtIndex(e.offset),o=yr();if(o.setFormat(n),o.setStyle(r),ga(a))a.splice(0,0,[o]);else if(a!==null){let e=Io(i)?ha().append(o):o;a.insertBefore(e)}else if(Io(i)){let e=i.getLastChild();q(e)&&!e.isInline()&&e.isEmpty()?e.append(o):i.append(ha().append(o))}else i.append(o);e.is(t)&&t.set(o.__key,0,`text`),e.set(o.__key,0,`text`)}function kr(e,t,n,r){let i=e.anchor.getNode();W(i)||d(398);let a=e.anchor.offset,o=yr(t);o.setFormat(n),o.setStyle(r);let s=i.getParentOrThrow();if(a===0)s.isInline()&&!i.__prev?s.insertBefore(o):i.insertBefore(o,!1);else if(a===i.getTextContentSize())s.isInline()&&!i.__next?s.insertAfter(o):i.insertAfter(o,!1);else{let[e]=i.splitText(a);e.insertAfter(o,!1)}i.getTextContent()===``&&i.isAttached()&&i.remove(),o.selectEnd(),o.isComposing()&&e.anchor.type===`text`&&e.anchor.set(e.anchor.key,e.anchor.offset-t.length,e.anchor.type)}var Ar=class e{_nodes;_cachedNodes;dirty;constructor(e){this._cachedNodes=null,this._nodes=e,this.dirty=!1}getCachedNodes(){return this._cachedNodes}setCachedNodes(e){this._cachedNodes=e}is(e){if(!Nr(e))return!1;let t=this._nodes,n=e._nodes;return t.size===n.size&&Array.from(t).every(e=>n.has(e))}isCollapsed(){return!1}isBackward(){return!1}getStartEndPoints(){return null}add(e){this.dirty=!0,this._nodes.add(e),this._cachedNodes=null}delete(e){this.dirty=!0,this._nodes.delete(e),this._cachedNodes=null}clear(){this.dirty=!0,this._nodes.clear(),this._cachedNodes=null}has(e){return this._nodes.has(e)}clone(){return new e(new Set(this._nodes))}extract(){return this.getNodes()}insertRawText(e){}insertText(){}insertNodes(e){let t=this.getNodes().filter(e=>Us(e)===null),n=t.length;if(n===0)return;let r=t[n-1],i;if(W(r))i=r.select();else{let e=r.getIndexWithinParent()+1;i=r.getParentOrThrow().select(e,e)}i.insertNodes(e);for(let e=0;e<n;e++)t[e].remove()}getNodes(){let e=this._cachedNodes;if(e!==null)return e;let t=this._nodes,n=[];for(let e of t){let t=Ja(e);t!==null&&n.push(t)}return Ei()||(this._cachedNodes=n),n}getTextContent(){let e=this.getNodes(),t=``;for(let n=0;n<e.length;n++)t+=e[n].getTextContent();return t}deleteNodes(){let e=this.getNodes().filter(e=>Us(e)===null);if((K()||ni())===this&&e[0]){let t=Sc(e[0],`next`);Hc(Nc(t,t))}for(let t of e)t.remove();jr()}};function jr(){let e=to();if(e.isEmpty()){let t=ha();e.append(t),t.select()}}function G(e){return e instanceof Mr}var Mr=class e{format;style;anchor;focus;_cachedNodes;_cachedIsBackward;dirty;constructor(e,t,n,r){this.anchor=e,this.focus=t,e._selection=this,t._selection=this,this._cachedNodes=null,this._cachedIsBackward=null,this.format=n,this.style=r,this.dirty=!1}getCachedNodes(){return this._cachedNodes}setCachedNodes(e){this._cachedNodes=e}is(e){return!!G(e)&&this.anchor.is(e.anchor)&&this.focus.is(e.focus)&&this.format===e.format&&this.style===e.style}isCollapsed(){return this.anchor.is(this.focus)}getNodes(){let e=this._cachedNodes;if(e!==null)return e;let t=function(e){let t=[],[n,r]=e.getTextSlices();n&&t.push(n.caret.origin);let i=new Set,a=new Set;for(let n of e)if(vc(n)){let{origin:e}=n;t.length===0?i.add(e):(a.add(e),t.push(e))}else{let{origin:e}=n;q(e)&&a.has(e)||t.push(e)}if(r&&t.push(r.caret.origin),_c(e.focus)&&q(e.focus.origin)&&e.focus.getNodeAtCaret()===null)for(let n=Ec(e.focus.origin,`previous`);vc(n)&&i.has(n.origin)&&!n.origin.isEmpty()&&n.origin.is(t[t.length-1]);n=Oc(n))i.delete(n.origin),t.pop();for(;t.length>1;){let e=t[t.length-1];if(!q(e)||a.has(e)||e.isEmpty()||i.has(e))break;t.pop()}if(t.length===0&&e.isCollapsed()){let n=Yc(e.anchor),r=Yc(e.anchor.getFlipped()),i=e=>gc(e)?e.origin:e.getNodeAtCaret(),a=i(n)||i(r)||(e.anchor.getNodeAtCaret()?n.origin:r.origin);t.push(a)}return t}(Qc(Wc(this),`next`));return Ei()||(this._cachedNodes=t),t}setTextNodeRange(e,t,n,r){return this.anchor.set(e.__key,t,`text`),this.focus.set(n.__key,r,`text`),this}getTextContent(){let e=this.getNodes();if(e.length===0)return``;let t=e[0],n=e[e.length-1],r=this.anchor,i=this.focus,a=r.isBefore(i),[o,s]=Lr(this),c=``,l=!0;for(let u=0;u<e.length;u++){let d=e[u];if(q(d)&&!d.isInline()){l||(c+=`
`);let e=``;for(let t of Js(d)){let n=Ys(d,t);n!==null&&(e+=n.getTextContent())}e===``?l=!d.isEmpty():(c+=e,l=!1)}else if(l=!1,W(d)){let e=d.getTextContent();d===t?d===n?r.type===`element`&&i.type===`element`&&i.offset!==r.offset||(e=o<s?e.slice(o,s):e.slice(s,o)):e=a?e.slice(o):e.slice(s):d===n&&(e=a?e.slice(0,s):e.slice(0,o)),c+=e}else!Zi(d)&&!la(d)||d===n&&this.isCollapsed()||(c+=d.getTextContent())}return c}applyDOMRange(e){let t=ji(),n=t.getEditorState()._selection,r=Xr(e.startContainer,e.startOffset,e.endContainer,e.endOffset,t,n);if(r===null)return;let[i,a,o]=r;this.anchor.set(i.key,i.offset,i.type,!0),this.focus.set(a.key,a.offset,a.type,!0),o&&(this.dirty=!0),je(this)}clone(){let t=this.anchor,n=this.focus;return new e(Tr(t.key,t.offset,t.type),Tr(n.key,n.offset,n.type),this.format,this.style)}toggleFormat(e){this.format=Ha(this.format,e,null),this.dirty=!0}setFormat(e){this.format=e,this.dirty=!0}setStyle(e){this.style=e,this.dirty=!0}hasFormat(e){let t=E[e];return(this.format&t)!==0}insertRawText(e){this.insertNodes(di(e))}insertText(e){let t=this.format,n=this.style;if(!this.isCollapsed()){let r=(this.focus.isBefore(this.anchor)?this.focus:this.anchor).getNode();if(W(r)&&(t=r.getFormat(),n=r.getStyle()),this.removeText(),this.format=t,this.style=n,e===``)return;if(qa()===null)return this.anchor.type===`element`&&Or(this.anchor,this.focus,t,n),void kr(this,e,t,n)}this.anchor.type===`element`&&Or(this.anchor,this.focus,t,n);let r=this.anchor.getNode();W(r)||d(398);let i=this.anchor.offset,a=r.getParentOrThrow(),o=r.getTextContentSize();if(Ra(r)||i===0&&(!r.canInsertTextBefore()||!a.canInsertTextBefore()&&!r.__prev)||i===o&&(!r.canInsertTextAfter()||!a.canInsertTextAfter()&&!r.__next)){if(r.isSegmented()&&i!==0&&i!==o){if(qa()!==null)r.setMode(`normal`).setFormat(t).setStyle(n);else{let e=yr(r.getTextContent());e.setFormat(t),e.setStyle(n),r.replace(e),e.select(i,i)}e!==``&&this.insertText(e);return}if(e===``)return;if(i===0){let i=r.getPreviousSibling();if(W(i)&&i.canInsertTextAfter()&&!Ra(i))i.select();else{let e=yr();e.setFormat(t),e.setStyle(n),a.canInsertTextBefore()?r.insertBefore(e):a.insertBefore(e),e.select()}this.insertText(e);return}if(i===o){let i=r.getNextSibling();if(W(i)&&i.canInsertTextBefore()&&!Ra(i))i.select(0,0);else{let e=yr();e.setFormat(t),e.setStyle(n),a.canInsertTextAfter()?r.insertAfter(e):a.insertAfter(e),e.select(0,0)}this.insertText(e);return}let s=yr(e);s.setFormat(t),s.setStyle(n),r.replace(s),s.select();return}if(e===``)return;let s=a.isInline()&&i===0&&!r.__prev,c=a.isInline()&&i===o&&!r.__next,l=r.getFormat()!==t||r.getStyle()!==n;if(s||c||l){if(r.getTextContent()!==``||s||c)return void kr(this,e,t,n);r.setFormat(t),r.setStyle(n)}r.spliceText(i,0,e,!0),r.isComposing()&&this.anchor.type===`text`&&this.anchor.set(this.anchor.key,this.anchor.offset-e.length,this.anchor.type)}removeText(){let e=K()===this;Uc(this,Jc(Wc(this))),e&&K()!==this&&no(this)}formatText(e,t=null){Fr(this,e,t)}insertNodes(e){if(e.length===0)return;this.isCollapsed()||this.removeText();let t=this.anchor.getNode();if(this.anchor.type===`element`&&q(t)&&Us(t)!==null){let n=t.isShadowRoot()?t.getFirstChild()??t.append(ha()).getFirstChild():t.getFirstChild();if(t.isShadowRoot()&&n!==null&&!q(n)){let e=ha();n.insertBefore(e),n=e}if(n!==null){n.selectStart();let t=K();return G(t)||d(369),t.insertNodes(e)}}if(this.anchor.type===`element`&&Io(t)){let n=gi(e),r=n.getLastDescendant();t.splice(this.anchor.offset,0,n.getChildren()),r!==null&&r.selectEnd();return}let n=(this.isBackward()?this.focus:this.anchor).getNode(),r=Ls(n,ps),i=e[e.length-1];if(q(r)&&`__language`in r){if(`__language`in e[0])this.insertText(e[0].getTextContent());else{let t=pi(this);r.splice(t,0,e),i.selectEnd()}return}if(!e.some(e=>(q(e)||Zi(e))&&!e.isInline())){q(r)||d(211,n.constructor.name,n.getType());let t=pi(this);r.splice(t,0,e),i.selectEnd();return}if(q(r)&&Us(r)!==null){let t=pi(this),n=fi(e);r.splice(t,0,n);let i=n[n.length-1];i===void 0?r.select(t,t):i.selectEnd();return}if(r===null){let t=gi(e),n=t.getLastDescendant(),r=Bc(this.anchor,`next`);for(let e of t.getChildren())r=rl(e,r);n!==null&&n.selectEnd();return}if(q(r)&&!r.isParentRequired()&&!Io(r.getParentOrThrow())){let t=pi(this),n=fi(e);r.splice(t,0,n);let i=n[n.length-1];i===void 0?r.select(t,t):i.selectEnd();return}let a=gi(e),o=a.getLastDescendant(),s=a.getChildren(),c=!q(r)||!r.isEmpty()?this.insertParagraph():null;c&&!r.isAttached()&&(n=this.anchor.getNode(),r=Ls(n,ps));let l=s[s.length-1],u=s[0];var f;q(f=u)&&ps(f)&&!f.isEmpty()&&q(r)&&(!r.isEmpty()||r.canMergeWhenEmpty())&&(q(r)||d(211,n.constructor.name,n.getType()),r.append(...u.getChildren()),u=s[1]),u&&(r===null&&d(212,n.constructor.name,n.getType()),function(e,t){let n=t.getParentOrThrow().getLastChild(),r=t,i=[t];for(;r!==n;)r.getNextSibling()||d(140),r=r.getNextSibling(),i.push(r);let a=e;for(let e of i)a=a.insertAfter(e)}(r,u));let p=Ls(o,ps);c&&q(p)&&(c.canMergeWhenEmpty()||ps(l))&&(p.append(...c.getChildren()),c.remove()),q(r)&&r.isEmpty()&&r.remove(),o.selectEnd();let m=q(r)?r.getLastChild():null;la(m)&&p!==r&&m.remove()}insertParagraph(){let e=this.anchor.getNode();if(this.anchor.type===`element`&&Io(e)){let t=ha();return e.splice(this.anchor.offset,0,[t]),t.select(),t}let t=pi(this),n=Ls(this.anchor.getNode(),ps);if(n!==null&&Us(n)!==null)return null;q(n)||d(213);let r=n.getChildAtIndex(t),i=r?[r,...r.getNextSiblings()]:[],a=n.insertNewAfter(this,!1);return a?(a.append(...i),a.selectStart(),a):null}insertLineBreak(e){let t=ca();if(this.insertNodes([t]),e){let e=t.getParentOrThrow(),n=t.getIndexWithinParent();e.select(n,n)}}extract(){let e=[...this.getNodes()],t=e.length,n=e[0],r=e[t-1],[i,a]=Lr(this),o=this.isBackward(),[s,c]=o?[this.focus,this.anchor]:[this.anchor,this.focus],[l,u]=o?[a,i]:[i,a];if(t===0)return[];if(t===1){if(W(n)&&!this.isCollapsed()){let e=n.splitText(l,u),t=l===0?e[0]:e[1];return t?(s.set(t.getKey(),0,`text`),c.set(t.getKey(),t.getTextContentSize(),`text`),[t]):[]}return[n]}if(W(n)&&(l===n.getTextContentSize()?e.shift():l!==0&&([,n]=n.splitText(l),e[0]=n,s.set(n.getKey(),0,`text`))),W(r)){let t=r.getTextContent().length;u===0?e.pop():u!==t&&([r]=r.splitText(u),e[e.length-1]=r,c.set(r.getKey(),r.getTextContentSize(),`text`))}return e}modify(e,t,n){if(_i(this,e,t,n))return;let r=e===`move`,i=ji(),a=Uo(Mo(i));if(!a)return;let o=i._blockCursorElement,s=i._rootElement,c=this.focus.getNode();s===null||o===null||!q(c)||c.isInline()||c.canBeEmpty()||Ho(o,i,s);let l=To(i,this.focus.key),u=l;if(this.focus.type===`text`&&(u=W(c)?vs(c,l,i):null),this.dirty){let e=To(i,this.anchor.key),t=e;if(this.anchor.type===`text`){let n=this.anchor.getNode();t=W(n)?vs(n,e,i):null}t&&u&&si(a,t,this.anchor.offset,u,this.focus.offset)}if(n===`character`&&W(c)&&c.isUnmergeable()&&(t?this.focus.offset===0:this.focus.offset===c.getTextContentSize())){let e=Sc(c,t?`previous`:`next`).getNodeAtCaret();if(W(e)){if(!r){let n=e.getTextContentSize();t?this.focus.set(e.__key,n-1,`text`):this.focus.set(e.__key,1,`text`),this.dirty=!0;return}{let n=i.getElementByKey(e.getKey()),r=n?vs(e,n,i):null;if(r){let e=t?r.length:0;si(a,r,e,r,e)}}}}if(Br(a,e,t?`backward`:`forward`,n),a.rangeCount>0){let e=Zo(a,i._rootElement),n=e||a.getRangeAt(0),o=this.anchor.getNode(),s=$i(o)?o:Po(o);this.applyDOMRange(n),this.dirty=!0,!r&&(Vr(this,t,s),(e?a.direction!==`backward`:a.anchorNode===n.startContainer&&a.anchorOffset===n.startOffset)||zr(this))}n===`lineboundary`&&_i(this,e,t,n,`decorators`)}forwardDeletion(e,t,n){if(!n&&(e.type===`element`&&q(t)&&e.offset===t.getChildrenSize()||e.type===`text`&&e.offset===t.getTextContentSize())){let e=t.getParent(),n=t.getNextSibling()||(e===null?null:e.getNextSibling());if(q(n)&&n.isShadowRoot())return!0}return!1}deleteCharacter(e){let t=this.isCollapsed();if(this.isCollapsed()){let t=this.anchor,n=t.getNode();if(this.forwardDeletion(t,n,e))return;let r=jc(Bc(t,e?`previous`:`next`));if(r.getTextSlices().every(e=>e===null||e.distance===0)){let e={type:`initial`};for(let t of r.iterNodeCarets(`shadowRoot`))if(vc(t)){if(!t.origin.isInline()){if(t.origin.isShadowRoot()){if(e.type===`merge-block`)break;if(q(r.anchor.origin)&&r.anchor.origin.isEmpty()){let e=Yc(t);Uc(this,Nc(e,e)),r.anchor.origin.remove()}return}e.type!==`merge-next-block`&&e.type!==`merge-block`||(e={block:e.block,caret:t,type:`merge-block`})}}else{if(e.type===`merge-block`)break;if(_c(t)){if(q(t.origin)){if(t.origin.isInline()){if(!t.origin.isParentOf(r.anchor.origin))break}else e={block:t.origin,type:`merge-next-block`};continue}if(Zi(t.origin)){if(!t.origin.isIsolated())if(Js(t.origin).length>0){if(q(r.anchor.origin)&&r.anchor.origin.isEmpty()){r.anchor.origin.remove();let e=ei();e.add(t.origin.getKey()),no(e)}}else if(e.type===`merge-next-block`&&(t.origin.isKeyboardSelectable()||!t.origin.isInline())&&q(r.anchor.origin)&&r.anchor.origin.isEmpty()){r.anchor.origin.remove();let e=ei();e.add(t.origin.getKey()),no(e)}else t.origin.remove();return}break}}if(e.type===`merge-block`){let{caret:t,block:n}=e;return Js(n).length>0?void 0:t.origin.isEmpty()&&!n.isEmpty()&&t.origin.getParent()===n.getParent()?void t.origin.remove(!0):(Uc(this,Nc(!t.origin.isEmpty()&&n.isEmpty()?Gc(Sc(n,t.direction)):r.anchor,t)),this.removeText())}for(let e=t.getNode();e!==null;){if(Us(e)!==null)return;if(q(e)&&e.isShadowRoot())break;e=e.getParent()}}let i=this.focus;if(Hr(this,e,`character`),this.isCollapsed()){if(e&&t.offset===0&&Rr(this,t.getNode()))return}else{let r=i.type===`text`?i.getNode():null;if(n=t.type===`text`?t.getNode():null,r!==null&&r.isSegmented()){let t=i.offset,a=r.getTextContentSize();if(r.is(n)||e&&t!==a||!e&&t!==0)return void Wr(r,e,t)}else if(n!==null&&n.isSegmented()){let i=t.offset,a=n.getTextContentSize();if(n.is(r)||e&&i!==0||!e&&i!==a)return void Wr(n,e,i)}(function(e,t){let n=e.anchor,r=e.focus,i=n.getNode();if(i===r.getNode()&&n.type===`text`&&r.type===`text`){let e=n.offset,a=r.offset,o=e<a,s=o?e:a,c=o?a:e,l=c-1;s!==l&&(function(e){return!(ao(e)||Ur(e))})(i.getTextContent().slice(s,c))&&(t?r.set(r.key,l,r.type):n.set(n.key,l,n.type))}})(this,e)}}if(this.removeText(),e&&!t&&this.isCollapsed()&&this.anchor.type===`element`&&this.anchor.offset===0){let e=this.anchor.getNode();e.isEmpty()&&$i(e.getParent())&&e.getPreviousSibling()===null&&Rr(this,e),jr()}}deleteLine(e){let t=qr(this.anchor);if(t!==null&&Zi(Ws(t)))return this.isCollapsed()||this.focus.set(this.anchor.key,this.anchor.offset,this.anchor.type),void this.deleteCharacter(e);this.isCollapsed()&&Hr(this,e,`lineboundary`),this.isCollapsed()?this.deleteCharacter(e):Ls(this.anchor.getNode(),ps)===Ls(this.focus.getNode(),ps)?this.removeText():(this.focus.set(this.anchor.key,this.anchor.offset,this.anchor.type),this.deleteCharacter(e))}deleteWord(e){if(this.isCollapsed()){let t=this.anchor,n=t.getNode();if(this.forwardDeletion(t,n,e))return;Hr(this,e,`word`)}this.isCollapsed()?this.deleteCharacter(e):this.removeText()}isBackward(){let e=this._cachedIsBackward;if(e!==null)return e;let t=this.focus.isBefore(this.anchor);return Ei()||(this._cachedIsBackward=t),t}getStartEndPoints(){return[this.anchor,this.focus]}};function Nr(e){return e instanceof Ar}function Pr(e,t){if(Nr(e)){for(let n of e.getNodes())lr(n)&&n.setFormat(t(n.getFormat()));return}if(e.isCollapsed())return e.setFormat(t(e.format)),void Ka(null);let n=[];for(let r of e.getNodes())W(r)?n.push(r):q(r)?r.setTextFormat(t(r.getTextFormat())):lr(r)&&r.setFormat(t(r.getFormat()));let r=n.length;if(r===0)return e.setFormat(t(e.format)),void Ka(null);let i=e.anchor,a=e.focus,o=e.isBackward(),s=o?a:i,c=o?i:a,l=0,u=n[0],d=s.type===`element`?0:s.offset;if(s.type===`text`&&d===u.getTextContentSize()&&(l=1,u=n[1],d=0),u==null)return;let f=r-1,p=n[f],m=c.type===`text`?c.offset:p.getTextContentSize();if(u.is(p)){if(d===m)return;let n=t(u.getFormat());if(Ra(u)||d===0&&m===u.getTextContentSize())u.setFormat(n);else{let e=u.splitText(d,m),t=d===0?e[0]:e[1];t.setFormat(n),s.type===`text`&&s.set(t.__key,0,`text`),c.type===`text`&&c.set(t.__key,m-d,`text`)}e.format=n;return}d===0||Ra(u)||([,u]=u.splitText(d),d=0);let h=t(u.getFormat());u.setFormat(h);let g=t(p.getFormat());m>0&&(m===p.getTextContentSize()||Ra(p)||([p]=p.splitText(m)),p.setFormat(g));for(let e=l+1;e<f;e++){let r=n[e];r.setFormat(t(r.getFormat()))}s.type===`text`&&s.set(u.__key,d,`text`),c.type===`text`&&c.set(p.__key,m,`text`),e.format=h|g}function Fr(e,t,n=null){let r=n===null&&G(e)?Ha(e.format,t,null):n;Pr(e,e=>Ha(e,t,r))}function Ir(e){let t=e.offset;if(e.type===`text`)return t;let n=e.getNode();return t===n.getChildrenSize()?n.getTextContent().length:0}function Lr(e){let t=e.getStartEndPoints();if(t===null)return[0,0];let[n,r]=t;return n.type===`element`&&r.type===`element`&&n.key===r.key&&n.offset===r.offset?[0,0]:[Ir(n),Ir(r)]}function Rr(e,t){for(let n=t;n;n=n.getParent()){if(q(n)){if(n.collapseAtStart(e))return!0;if(Io(n))break}if(n.getPreviousSibling())break}return!1}function zr(e){let t=e.focus,n=e.anchor,r=n.key,i=n.offset,a=n.type;n.set(t.key,t.offset,t.type,!0),t.set(r,i,a,!0)}function Br(e,t,n,r){e.modify(t,n,r)}function Vr(e,t,n){let r=e.getNodes(),i=r.filter(e=>Ao(e,n));if(i.length===0||i.length===r.length)return!1;let a=t?i[0]:i[i.length-1],o=q(a)?a:a.getParentOrThrow();return t?o.selectStart():o.selectEnd(),!0}function Hr(e,t,n){if(_i(e,`extend`,t,n))return;let r=ji(),i=Uo(Mo(r));if(!i||typeof i.modify!=`function`)return;let a=r._blockCursorElement,o=r._rootElement,s=e.anchor,c=e.focus.getNode();o===null||a===null||!q(c)||c.isInline()||c.canBeEmpty()||Ho(a,r,o);let l=e=>{let t=e.getNode(),n=r.getElementByKey(e.key);return n!==null&&e.type===`text`&&W(t)?vs(t,n,r):n},u=s.getNode(),d=l(s);if(d===null)return;let f=s.offset,p=e.isCollapsed(),m=e.focus,h=p?d:l(m);if(h===null)return;let g=m.offset;if(si(i,h,g,h,g),Br(i,`move`,t?`backward`:`forward`,n),i.rangeCount===0)return;let _=Zo(i,o)||i.getRangeAt(0),v=_.startContainer,y=_.startOffset;if(p&&n===`character`&&s.type===`text`&&W(u)&&u.isUnmergeable()&&f===(t?0:u.getTextContentSize())){let n=Sc(u,t?`previous`:`next`).getNodeAtCaret();if(W(n)){let r=t?n.getTextContentSize()-1:1;e.focus.set(n.__key,r,`text`),e.dirty=!0;return}}if(p&&n===`character`&&s.type===`text`){let n=t?0:u.getTextContentSize(),r=v===d?y:f===n?-1:n;if(r>=0)return void(r!==f&&(e.focus.set(s.key,r,`text`),e.dirty=!0))}let[b,x,S,C]=t?[v,y,d,f]:[d,f,v,y],w=$i(u)?u:Po(u);e.applyDOMRange({collapsed:!1,endContainer:S,endOffset:C,startContainer:b,startOffset:x}),e.dirty=!0,!Vr(e,t,w)&&t&&zr(e),n===`lineboundary`&&_i(e,`extend`,t,n,`decorators`)}const Ur=(()=>{try{let e=RegExp(`\\p{Emoji}`,`u`),t=e.test.bind(e);if(t(`❤️`)&&t(`#️⃣`)&&t(`👍`))return t}catch{}return()=>!1})();function Wr(e,t,n){let r=e,i=r.getTextContent().split(/(?=\s)/g),a=i.length,o=0,s=0;for(let e=0;e<a;e++){let r=e===a-1;if(s=o,o+=i[e].length,t&&o===n||o>n||r){i.splice(e,1),r&&(s=void 0);break}}let c=i.join(``).trim();c===``?r.remove():(r.setTextContent(c),r.select(s,s))}function Gr(e,t,n,r){let i,a=t,o=!1;if(os(e)){let s=!1,c=e.childNodes,l=c.length,u=r._blockCursorElement;a===l&&l>0&&(s=!0,a=l-1),Za(e,r)!==void 0||As(e,r)||(o=!0);let f=c[a],p=!1;if(f===u)f=c[a+1],p=!0;else if(u!==null){let n=u.parentNode;e===n&&t>Array.prototype.indexOf.call(n.children,u)&&a--}if(i=io(f),W(i))a=wc(i,s?`next`:`previous`);else{let c=io(e);if(c===null)return null;if(q(c)){let o=r.getElementByKey(c.getKey());o===null&&d(214);let l=gs(c,o,r);[c,a]=l.resolveChildIndex(c,o,e,t),q(c)||d(215),s&&a>=c.getChildrenSize()&&(a=Math.max(0,c.getChildrenSize()-1));let u=c.getChildAtIndex(a);if(q(u)&&function(e,t,n){let r=e.getParent();return n===null||r===null||!r.canBeEmpty()||r!==n.getNode()}(u,0,n)){let e=s?u.getLastDescendant():u.getFirstDescendant();e===null?c=u:(u=e,c=q(u)?u:u.getParentOrThrow()),a=0}W(u)?(i=u,c=null,a=wc(u,s?`next`:`previous`)):u!==c&&s&&!p&&(q(c)||d(216),a=Math.min(c.getChildrenSize(),a+1))}else{let n=Ws(c),i=n===null?c:n,o=i.getIndexWithinParent(),s=r.getElementByKey(c.getKey()),l=`after`;if(s!==null&&io(e)===c){let n=gs(c,s,r);n.element===s?t===0&&Zi(c)&&(l=`before`):l=n.resolveLeafPosition(s,e,t)}a=l===`before`?o:o+1,c=i.getParentOrThrow()}if(q(c))return[Tr(c.__key,a,`element`),o]}}else i=io(e);return W(i)?[Tr(i.__key,wc(i,a,`clamp`),`text`),o]:null}function Kr(e,t,n){let r=e.offset,i=e.getNode();if(r===0){let r=i.getPreviousSibling(),a=i.getParent();if(t){if((n||!t)&&r===null&&q(a)&&a.isInline()){let t=a.getPreviousSibling();W(t)&&e.set(t.__key,t.getTextContent().length,`text`)}}else q(r)&&!n&&r.isInline()?e.set(r.__key,r.getChildrenSize(),`element`):W(r)&&!i.isUnmergeable()&&e.set(r.__key,r.getTextContent().length,`text`)}else if(r===i.getTextContent().length){let r=i.getNextSibling(),a=i.getParent();if(t&&q(r)&&r.isInline())e.set(r.__key,0,`element`);else if((n||t)&&r===null&&q(a)&&a.isInline()&&!a.canInsertTextAfter()&&a.getTextContentSize()>1){let t=a.getNextSibling();W(t)&&e.set(t.__key,0,`text`)}}}function qr(e){let t=Ja(e.key);return t===null?null:Ks(t)}function Jr(e,t,n){let r=qr(e),i=qr(t);if(r===i||r!==null&&i!==null&&r.is(i))return!1;let a=n(r,i);if(r!==null)return q(r)?t.set(r.getKey(),a?r.getChildrenSize():0,`element`):t.set(r.getKey(),a?r.getTextContentSize():0,`text`),!0;let o=Ws(i);if(o===null)return!1;let s=o.getParent();if(s===null)return!1;let c=o.getIndexWithinParent();return t.set(s.getKey(),a?c+1:c,`element`),!0}function Yr(e){let t=Jr(e.anchor,e.focus,(t,n)=>function(e,t,n,r){if(n!==null&&r!==null){let e=Ws(n),t=Ws(r);if(e!==null&&e.is(t)){for(let t of qs(e).values()){if(t===n.getKey())return!0;if(t===r.getKey())return!1}return!0}return e===null||t===null||e.isBefore(t)}if(n!==null){let e=Ws(n),r=Ja(t.key);return e===null||r===null||!(!e.is(r)&&!e.isParentOf(r))||e.isBefore(r)}let i=Ws(r),a=Ja(e.key);return i!==null&&a!==null&&!i.is(a)&&!i.isParentOf(a)&&a.isBefore(i)}(e.anchor,e.focus,t,n));return t&&(e.dirty=!0),t}function Xr(e,t,n,r,i,a){if(e===null||n===null||!Na(i,e,n))return null;let o=Gr(e,t,G(a)?a.anchor:null,i);if(o===null)return null;let s=Gr(n,r,G(a)?a.focus:null,i);if(s===null)return null;let[c,l]=o,[u,d]=s;if(c.type===`element`&&u.type===`element`){let t=io(e),r=io(n);if(Zi(t)&&Zi(r))return null}let f=i._slotsUsed&&Jr(c,u,()=>(e.compareDocumentPosition(n)&Node.DOCUMENT_POSITION_FOLLOWING)!==0);return function(e,t){if(e.type===`text`&&t.type===`text`){let n=e.isBefore(t),r=e.is(t);Kr(e,n,r),Kr(t,!n,r),r&&t.set(e.key,e.offset,e.type)}}(c,u),[c,u,l||d||f]}function Zr(e){return q(e)&&!e.isInline()}function Qr(e,t,n,r,i,a){let o=ki(),s=new Mr(Tr(e,t,i),Tr(n,r,a),0,``);return s.dirty=!0,o._selection=s,s}function $r(){return new Mr(Tr(`root`,0,`element`),Tr(`root`,0,`element`),0,``)}function ei(){return new Ar(new Set)}function ti(e,t,n,r){let i=n._window;if(i===null)return null;let a=r||i.event,o=a?a.type:void 0,s=o===`selectionchange`,c=!ue&&(s||o===`beforeinput`||o===`compositionstart`||o===`compositionend`||o===`click`&&a&&a.detail===3||o===`drop`||o===void 0),l,u,d,f;if(G(e)&&!c)return e.clone();{if(t===null)return null;let r=$o(t,n._rootElement);if(l=r.anchorNode,u=r.focusNode,d=r.anchorOffset,f=r.focusOffset,(s||o===void 0)&&G(e)&&!Na(n,l,u))return e.clone()}let p=Xr(l,d,u,f,n,e);if(p===null)return null;let[m,h,g]=p,_=0,v=``;if(G(e)){let t=e.anchor;if(m.key===t.key)_=e.format,v=e.style;else{let e=m.getNode();W(e)?(_=e.getFormat(),v=e.getStyle()):q(e)&&(_=e.getTextFormat(),v=e.getTextStyle())}}let y=new Mr(m,h,_,v);return g&&(y.dirty=!0),y}function K(){return ki()._selection}function ni(){return ji()._editorState._selection}function ri(e,t,n,r=1){let i=e.anchor,a=e.focus,o=i.getNode(),s=a.getNode();if(!t.is(o)&&!t.is(s))return;let c=t.__key;if(e.isCollapsed()){let t=i.offset;if(n<=t&&r>0||n<t&&r<0){let n=Math.max(0,t+r);i.set(c,n,`element`),a.set(c,n,`element`),ii(e)}}else{let o=e.isBackward(),s=o?a:i,l=s.getNode(),u=o?i:a,d=u.getNode();if(t.is(l)){let e=s.offset;(n<=e&&r>0||n<e&&r<0)&&s.set(c,Math.max(0,e+r),`element`)}if(t.is(d)){let e=u.offset;(n<=e&&r>0||n<e&&r<0)&&u.set(c,Math.max(0,e+r),`element`)}}ii(e)}function ii(e){let t=e.anchor,n=t.offset,r=e.focus,i=r.offset,a=t.getNode(),o=r.getNode();if(e.isCollapsed()){if(!q(a))return;let e=a.getChildrenSize(),i=n>=e,o=i?a.getChildAtIndex(e-1):a.getChildAtIndex(n);if(W(o)){let e=0;i&&(e=o.getTextContentSize()),t.set(o.__key,e,`text`),r.set(o.__key,e,`text`)}return}if(q(a)){let e=a.getChildrenSize(),r=n>=e,i=r?a.getChildAtIndex(e-1):a.getChildAtIndex(n);if(W(i)){let e=0;r&&(e=i.getTextContentSize()),t.set(i.__key,e,`text`)}}if(q(o)){let e=o.getChildrenSize(),t=i>=e,n=t?o.getChildAtIndex(e-1):o.getChildAtIndex(i);if(W(n)){let e=0;t&&(e=n.getTextContentSize()),r.set(n.__key,e,`text`)}}}function ai(e,t,n,r,i){let a=null,o=0,s=null;r===null?i!==null&&(a=i.__key,W(i)?s=`text`:q(i)&&(s=`element`)):(a=r.__key,W(r)?(o=r.getTextContentSize(),s=`text`):q(r)&&(o=r.getChildrenSize(),s=`element`)),a!==null&&s!==null?e.set(a,o,s):(o=t.getIndexWithinParent(),o===-1&&(o=n.getChildrenSize()),e.set(n.__key,o,`element`))}function oi(e,t,n,r,i){e.type===`text`?e.set(n,e.offset+(t?0:i),`text`):e.offset>r.getIndexWithinParent()&&e.set(e.key,e.offset-1,`element`)}function si(e,t,n,r,i){try{e.setBaseAndExtent(t,n,r,i)}catch{}}function ci(e,t,n){let r=To(e,t.getKey());if(q(t)){let i=gs(t,r,e);return[i.element,n+i.getFirstChildOffset()]}return[r,n]}function li(e,t,n,r,i,a){let o=a.getRootNode(),s=Ba(o)||Go(o)?is(o):null;if(i.has(`collaboration`)&&s!==a||s!==null&&Ma(s,s))return;let c=$o(r,a),l;if(!G(t))return void(e!==null&&Na(n,c.anchorNode,c.focusNode)&&r.removeAllRanges());let u=t.anchor,d=t.focus,f=u.getNode(),p=d.getNode(),[m,h]=ci(n,f,u.offset),[_,v]=ci(n,p,d.offset),y=t.format,b=t.style,x=t.isCollapsed(),S=m,C=_,w=!1;if(u.type===`text`?(S=W(f)?vs(f,m,n):null,w=f.getFormat()!==y||f.getStyle()!==b):G(e)&&e.anchor.type===`text`&&(w=!0),d.type===`text`&&(C=W(p)?vs(p,_,n):null),S!==null&&C!==null){if(x&&(e===null||w||G(e)&&(e.format!==y||e.style!==b))&&function(e,t,n,r,i,a){e._inputState.collapsedSelectionFormat={format:t,key:i,offset:r,style:n,timeStamp:a}}(n,y,b,h,u.key,performance.now()),(r.type!==`Range`||!x)&&c.anchorOffset===h&&c.focusOffset===v&&c.anchorNode===S&&c.focusNode===C){if(s===null||!a.contains(s)){let e=s===null?null:Fa(s);e!==null&&e!==n||i.has(`skip-selection-focus`)||a.focus({preventScroll:!0})}if(u.type!==`element`)return}if(si(r,S,h,C,v),g&&t.isCollapsed()&&a!==null&&!i.has(`skip-selection-focus`)){let e=rs(a);if(e===null||!a.contains(e)){let e=is(a.ownerDocument),t=e===null?null:Fa(e);t!==null&&t!==n||a.focus({preventScroll:!0})}}if(!i.has(`skip-scroll-into-view`)&&t.isCollapsed()&&a!==null&&a===rs(a)){let e=G(t)&&t.anchor.type===`element`?S.childNodes[h]||null:(l===void 0&&(l=Qo(r,a)),l);if(e!==null){let t;if(za(e)){let n=e.ownerDocument.createRange();n.selectNode(e),t=n.getBoundingClientRect()}else t=e.getBoundingClientRect();(function(e,t,n){let r=Do(n),i=jo(r);if(r===null||i===null)return;let a=n.getBoundingClientRect();if(t.bottom<a.top)return;let{top:o,bottom:s}=t,c=0,l=0,u=n;for(;u!==null;){let t=u===r.body;if(t){let t=i.visualViewport;if(t){let e=t.offsetTop;c=e,l=e+t.height}else c=0,l=Mo(e).innerHeight;let n=i.getComputedStyle(r.documentElement),a=parseFloat(n.scrollPaddingTop),o=parseFloat(n.scrollPaddingBottom);isFinite(a)&&(c+=a),isFinite(o)&&(l-=o)}else{let e=u===n?a:u.getBoundingClientRect();c=e.top,l=e.bottom}let d=0;if(o<c?d=-(c-o):s>l&&(d=s-l),d!==0)if(t)i.scrollBy(0,d);else{let e=u.scrollTop;u.scrollTop+=d;let t=u.scrollTop-e;o-=t,s-=t}if(t)break;u=Eo(u)}})(n,t,a)}}(function(e){e._inputState.isSelectionChangeFromDOMUpdate=!0})(n)}}function ui(e,t){for(let n of e.split(/(\r?\n|\t)/))n===`
`||n===`\r
`?t.linebreak():n===`	`?t.tab():n!==``&&t.text(n)}function di(e){let t=[];return ui(e,{linebreak:()=>t.push(ca()),tab:()=>t.push(Sr()),text:e=>t.push(yr(e))}),t}function fi(e){let t=[];for(let n of e)la(n)||(!q(n)&&!Zi(n)||n.isInline()?t.push(n):q(n)&&t.push(...fi(n.getChildren())));return t}function pi(e){let t=e;e.isCollapsed()||t.removeText();let n=K();G(n)&&(t=n),G(t)||d(161);let r=t.anchor,i=r.getNode(),a=r.offset;for(;!ps(i)&&Us(i)===null;){let e=i;if([i,a]=mi(i,a),e.is(i))break}return a}function mi(e,t){let n=e.getParent();if(!n){let e=ha();return to().append(e),e.select(),[to(),0]}if(W(e)){let r=e.splitText(t);if(r.length===0)return[n,e.getIndexWithinParent()];let i=t===0?0:1;return[n,r[0].getIndexWithinParent()+i]}if(!q(e)||t===0)return[n,e.getIndexWithinParent()];let r=e.getChildAtIndex(t);if(r){let n=new Mr(Tr(e.__key,t,`element`),Tr(e.__key,t,`element`),0,``),i=e.insertNewAfter(n);i&&i.append(r,...r.getNextSiblings())}return[n,e.getIndexWithinParent()+1]}function hi(e){return la(e)||No(e)||W(e)||e.isParentRequired()}function gi(e){let t=ha(),n=null;for(let r=0;r<e.length;r++){let i=e[r];if(hi(i)){if(n===null){n=i.createParentElementNode(),t.append(n);let a=e[r+1];if(la(i)&&(a===void 0||!hi(a)))continue}n.append(i)}else t.append(i),n=null}return t}function _i(e,t,n,r,i=`decorators-and-blocks`){if(t===`move`&&r===`character`&&!e.isCollapsed()){let[t,r]=n===e.isBackward()?[e.focus,e.anchor]:[e.anchor,e.focus];return r.set(t.key,t.offset,t.type),!0}let a=Bc(e.focus,n?`previous`:`next`),o=r===`lineboundary`,s=t===`move`,c=a,l=i===`decorators-and-blocks`;if(!Xc(c)){for(let e of c){l=!1;let{origin:t}=e;if(!Zi(t)||t.isIsolated()||(c=e,!o||!t.isInline()))break}if(l)for(let e of jc(a).iterNodeCarets(t===`extend`?`shadowRoot`:`root`)){if(vc(e))e.origin.isInline()||(c=e);else{if(q(e.origin))continue;Zi(e.origin)&&!e.origin.isInline()&&(c=e)}break}}if(c===a)return!1;if(s&&!o&&Zi(c.origin)&&c.origin.isKeyboardSelectable()){let e=ei();return e.add(c.origin.getKey()),no(e),!0}return c=Yc(c),s&&Vc(e.anchor,c),Vc(e.focus,c),l||!o}let vi=null,yi=null,bi=!1,xi=!1,Si=!1;const Ci=new Set;let wi=0;const Ti={characterData:!0,childList:!0,subtree:!0};function Ei(){return bi||vi!==null&&vi._readOnly}function Di(){bi&&d(13)}function Oi(){wi>99&&d(14)}function ki(){return vi===null&&d(195,Ni()),vi}function Ai(e){ki()!==null&&yi===null&&(yi=e),yi!==e&&f(378)}function ji(){return yi===null&&d(337,Ni()),yi}function Mi(){ji()._dirtyType=2}function Ni(){let e=0,t=new Set,n=wa.version;if(typeof window<`u`)for(let r of Jo(document)){let i=Ia(r);if(Pa(i))e++;else if(i){let e=String(i.constructor.version||`<0.17.1`);e===n&&(e+=` (separately built, likely a bundler configuration issue)`),t.add(e)}}let r=` Detected on the page: ${e} compatible editor(s) with version ${n}`;return t.size&&(r+=` and incompatible editors with versions ${Array.from(t).join(`, `)}`),r}function Pi(){return yi}function Fi(e,t,n){let r=t.__type,i=ka(e,r),a=n.get(r);a===void 0&&(a=Array.from(i.transforms),n.set(r,a));let o=a.length;for(let e=0;e<o&&(a[e](t),t.isAttached());e++);}function Ii(e,t){return e!==void 0&&e.__key!==t&&e.isAttached()}function Li(e,t){if(!t)return;let n=e._updateTags,r=t;Array.isArray(t)||(r=[t]);for(let e of r)n.add(e)}function Ri(e,t){let n=e.type,r=t.get(n);r===void 0&&d(17,n);let i=r.klass;e.type!==i.getType()&&d(18,i.name);let a=i.importJSON(e),o=e.children;if(q(a)&&Array.isArray(o))for(let e=0;e<o.length;e++){let n=Ri(o[e],t);a.append(n)}let s=e.$slots;if(s){Vs(a)||d(379,i.name);for(let e in s)ac(a,e,Ri(s[e],t))}return a}function zi(e,t,n){let r=vi,i=bi,a=yi;vi=t,bi=!0,yi=e;try{return n()}finally{vi=r,bi=i,yi=a}}function Bi(e,t){let n=Si;Si=!0;try{(function(e,t){let n=e._pendingEditorState,r=e._rootElement,i=e._headless||r===null;if(n===null)return void(!e._updating&&e._deferred.length>0&&Ui(e,e._deferred));let a=e._editorState,o=a._selection,s=n._selection,c=e._dirtyType!==0,l=vi,u=bi,d=yi,f=e._updating,p=e._observer,m=null;if(e._pendingEditorState=null,e._editorState=n,!i&&c&&p!==null){yi=e,vi=n,bi=!1,e._updating=!0;try{let t=e._dirtyType,r=e._dirtyElements,i=e._dirtyLeaves;p.disconnect(),m=St(a,n,e,t,r,i)}catch(t){if(t instanceof Error&&e._onError(t),xi)throw t;va(e,null,r,n),ge(e),e._dirtyType=2,xi=!0,Bi(e,a),xi=!1;return}finally{p.observe(r,Ti),e._updating=f,vi=l,bi=u,yi=d}}n._readOnly||=!0;let h=e._dirtyLeaves,g=e._dirtyElements,_=e._normalizedNodes,v=e._updateTags;c&&(e._dirtyType=0,e._cloneNotNeeded.clear(),e._dirtyLeaves=new Set,e._dirtyElements=new Map,e._normalizedNodes=new Set),e._updateTags=new Set,function(e,t){let n=e._decorators,r=e._pendingDecorators||n,i=t._nodeMap,a;for(a in r)i.has(a)||(r===n&&(r=$a(e)),delete r[a])}(e,n);let y=i?null:Uo(Mo(e));if(e._editable&&y!==null&&(c||s===null||s.dirty||!s.is(o))&&r!==null&&!v.has(`skip-dom-selection`)){yi=e,vi=n;try{if(p!==null&&p.disconnect(),c||s===null||s.dirty){let t=e._blockCursorElement;t!==null&&Ho(t,e,r),li(o,s,e,y,v,r)}(function(e,t,n){let r=e._blockCursorElement;if(G(n)&&n.isCollapsed()&&n.anchor.type===`element`&&t.contains(rs(t))){let i=n.anchor,a=i.getNode(),o=i.offset,s=!1,c=null;if(o===a.getChildrenSize())Vo(a.getChildAtIndex(o-1))&&(s=!0);else{let t=a.getChildAtIndex(o);if(t!==null&&Vo(t)){let n=t.getPreviousSibling();(n===null||Vo(n))&&(s=!0,c=e.getElementByKey(t.__key))}}if(s){let n=gs(a,e.getElementByKey(a.__key),e).element;r===null&&(e._blockCursorElement=r=function(e){let t=e.theme,n=Xo().createElement(`div`);n.contentEditable=`false`,n.setAttribute(`data-lexical-cursor`,`true`);let r=t.blockCursor;return r!==void 0&&(typeof r==`string`&&(r=t.blockCursor=sl(r)),r!==void 0&&n.classList.add(...r)),n}(e._config)),t.style.caretColor=`transparent`,c===null?n.appendChild(r):n.insertBefore(r,c);return}}r!==null&&Ho(r,e,t)})(e,r,s)}finally{p!==null&&p.observe(r,Ti),yi=d,vi=l}}m!==null&&function(e,t,n,r,i){let a=Array.from(e._listeners.mutation),o=a.length;for(let e=0;e<o;e++){let[o,s]=a[e];for(let e of s){let a=t.get(e);a!==void 0&&o(a,{dirtyLeaves:r,prevEditorState:i,updateTags:n})}}}(e,m,v,h,a),G(s)||s===null||o!==null&&o.is(s)||e.dispatchCommand(wt);let b=e._pendingDecorators;b!==null&&(e._decorators=b,e._pendingDecorators=null,Vi(`decorator`,e,!0,b)),function(e,t,n){let r=eo(t),i=eo(n);r!==i&&Vi(`textcontent`,e,!0,i)}(e,t||a,n),Vi(`update`,e,!0,{dirtyElements:g,dirtyLeaves:h,editorState:n,mutatedNodes:m,normalizedNodes:_,prevEditorState:t||a,tags:v}),!f&&Ui(e,e._deferred),(function(e){let t=e._updates;if(t.length===0)return void(e._cascadeCount=0);if(function(e){Ci.has(e)||(Ci.add(e),setTimeout(()=>{Ci.delete(e),e._cascadeCount=0},0))}(e),e._cascadeCount++>99)return e._updates=[],e._cascadeCount=0,void e._onWarn(Error(`One or more update listeners are endlessly enqueueing more updates. May have encountered infinite recursion caused by update listeners that trigger additional updates without a stop condition. Editor namespace: ${e._config.namespace}`));let n=t.shift();if(n){let[t,r]=n;Gi(e,t,r)}})(e)})(e,t)}finally{Si=n}}function Vi(e,t,n,...r){let i=t._updating;t._updating=n;try{let n=t._listeners[e],i=Array.from(n);for(let[e,t]of i){t&&t();let i=e(...r);n.has(e)?n.set(e,i):i&&i()}}finally{t._updating=i}}function Hi(e,t,n,r){let i=oo(e),a;if(!Si)for(let e=0;e<i.length;e++)i[e]._updating||(i[e]._cascadeCount=0);for(let e=4;e>=0;e--)for(let o=0;o<i.length;o++){let s=i[o];if(o>0&&s._updating){a=s;break}let c=s._commands.get(t);if(c!==void 0){let t=c[e];if(t.size>0){let e=!1;if(Ki(s,()=>{for(let i of t)if(i(n,r))return void(e=!0)}),e)return e}}}return a&&a.update(()=>{Hi(a,t,n,r)}),!1}function Ui(e,t){if(e._deferred=[],t.length!==0){let n=e._updating;e._updating=!0;try{for(let e=0;e<t.length;e++)t[e]()}finally{e._updating=n}}}function Wi(e,t){let n=e._updates,r=t||!1;for(;n.length!==0;){let t=n.shift();if(t){let[n,i]=t,a=e._pendingEditorState,o;i!==void 0&&(o=i.onUpdate,i.skipTransforms&&(r=!0),i.discrete&&(a===null&&d(191),a._flushSync=!0),o&&e._deferred.push(o),Li(e,i.tag)),a==null?Gi(e,n,i):n()}}return r}function Gi(e,t,n){let r=e._updateTags,i,a=!1,o=!1;n!==void 0&&(i=n.onUpdate,Li(e,n.tag),a=n.skipTransforms||!1,o=n.discrete||!1),i&&e._deferred.push(i);let s=e._editorState,c=e._pendingEditorState,l=!1;(c===null||c._readOnly)&&(c=e._pendingEditorState=ea(c||s),l=!0),c._flushSync=o;let u=vi,f=bi,p=yi,m=e._updating;vi=c,bi=!1,e._updating=!0,yi=e;let h=e._headless||e.getRootElement()===null;Ea(null);try{l&&(h?s._selection!==null&&(c._selection=s._selection.clone()):c._selection=function(e,t){let n=e.getEditorState()._selection,r=Uo(Mo(e));return G(n)||n==null?ti(n,r,e,t):n.clone()}(e,n&&n.event||null));let r=e._compositionKey;t(),a=Wi(e,a),function(e,t){let n=t.getEditorState()._selection,r=e._selection;if(G(r)){let e=r.anchor,t=r.focus,i;if(e.type===`text`&&(i=e.getNode(),i.selectionTransform(n,r)),t.type===`text`){let e=t.getNode();i!==e&&e.selectionTransform(n,r)}}}(c,e),e._dirtyType!==0&&(a?function(e,t){let n=t._dirtyLeaves,r=e._nodeMap;for(let e of n){let t=r.get(e);W(t)&&t.isAttached()&&t.isSimpleText()&&!t.isUnmergeable()&&Ae(t)}}(c,e):function(e,t){let n=t._dirtyLeaves,r=t._dirtyElements,i=e._nodeMap,a=qa(),o=new Map,s=n,c=s.size,l=r,u=l.size;for(;c>0||u>0;){if(c>0){t._dirtyLeaves=new Set;for(let e of s){let r=i.get(e);W(r)&&r.isAttached()&&r.isSimpleText()&&!r.isUnmergeable()&&Ae(r),r!==void 0&&Ii(r,a)&&Fi(t,r,o),n.add(e)}if(s=t._dirtyLeaves,c=s.size,c>0){wi++;continue}}t._dirtyLeaves=new Set,t._dirtyElements=new Map,l.delete(`root`)&&l.set(`root`,!0);for(let e of l){let n=e[0],s=e[1];if(r.set(n,s),!s)continue;let c=i.get(n);c!==void 0&&Ii(c,a)&&Fi(t,c,o)}s=t._dirtyLeaves,c=s.size,l=t._dirtyElements,u=l.size,wi++}t._dirtyLeaves=n,t._dirtyElements=r}(c,e),Wi(e),function(e,t,n,r){let i=e._nodeMap,a=t._nodeMap,o=[];for(let[e]of r){let t=a.get(e);t!==void 0&&(t.isAttached()||(q(t)&&le(t,e,i,a,o,r),i.has(e)||r.delete(e),o.push(e)))}for(let e of n){let t=a.get(e);t===void 0||t.isAttached()||(Vs(t)&&t.__slots!==null&&le(t,e,i,a,o,n),i.has(e)||n.delete(e),o.push(e))}for(let e of o)a.delete(e);let s=ji(),c=s._compositionKey;c===null||a.has(c)||(s._compositionKey=null)}(s,c,e._dirtyLeaves,e._dirtyElements)),r!==e._compositionKey&&(c._flushSync=!0);let i=c._selection;if(G(i)){e._slotsUsed&&Yr(i);let t=c._nodeMap,n=i.anchor.key,r=i.focus.key;t.get(n)!==void 0&&t.get(r)!==void 0||d(19)}else Nr(i)&&i._nodes.size===0&&(c._selection=null)}catch(t){t instanceof Error&&e._onError(t),e._pendingEditorState=s,e._dirtyType=2,e._cloneNotNeeded.clear(),e._dirtyLeaves=new Set,e._dirtyElements.clear(),Bi(e);return}finally{vi=u,bi=f,yi=p,e._updating=m,wi=0}e._dirtyType!==0||e._deferred.length>0||function(e,t){let n=t.getEditorState()._selection,r=e._selection;if(r!==null){if(r.dirty||!r.is(n))return!0}else if(n!==null)return!0;return!1}(c,e)?c._flushSync?(c._flushSync=!1,Bi(e)):l&&ja(()=>{Bi(e)}):(c._flushSync=!1,l&&(r.clear(),e._deferred=[],e._pendingEditorState=null))}function Ki(e,t,n){yi===e&&n===void 0?Ei()?Gi(e,t,n):t():Gi(e,t,n)}function qi(e){if(Io(e)){let t=null;for(let n of e.getChildren())t=n.isInline()?(t||n.replace(n.createParentElementNode())).append(n):null}}var Ji=class extends Yn{__first;__last;__size;__format;__style;__indent;__dir;__textFormat;__textStyle;__slotHost;__slots;$config(){return this.config(Symbol.for(`ElementNode`),{$transform:qi,extends:Yn})}constructor(e){super(e),this.__first=null,this.__last=null,this.__size=0,this.__format=0,this.__style=``,this.__indent=0,this.__dir=null,this.__textFormat=0,this.__textStyle=``,this.__slotHost=null,this.__slots=null}afterCloneFrom(e){super.afterCloneFrom(e),this.__key===e.__key&&(this.__first=e.__first,this.__last=e.__last,this.__size=e.__size,this.__slotHost=e.__slotHost,this.__slotHost!==null&&this.__parent!==null&&d(384,this.__key,String(this.__slotHost),String(this.__parent)),this.__slots=e.__slots),this.__indent=e.__indent,this.__format=e.__format,this.__style=e.__style,this.__dir=e.__dir,this.__textFormat=e.__textFormat,this.__textStyle=e.__textStyle}getFormat(){return this.getLatest().__format}getFormatType(){return k[this.getFormat()]||``}getStyle(){return this.getLatest().__style}getIndent(){return this.getLatest().__indent}getChildren(){let e=[],t=this.getFirstChild();for(;t!==null;)e.push(t),t=t.getNextSibling();return e}getChildrenKeys(){let e=[],t=this.getFirstChild();for(;t!==null;)e.push(t.__key),t=t.getNextSibling();return e}getChildrenSize(){return this.getLatest().__size}isEmpty(){return this.getChildrenSize()===0&&Js(this).length===0}isDirty(){let e=ji()._dirtyElements;return e!==null&&e.has(this.__key)}isLastChild(){let e=this.getLatest(),t=this.getParentOrThrow().getLastChild();return t!==null&&t.is(e)}getAllTextNodes(){let e=[];for(let t of Js(this)){let n=Ys(this,t);q(n)&&e.push(...n.getAllTextNodes())}let t=this.getFirstChild();for(;t!==null;){if(W(t)&&e.push(t),q(t)){let n=t.getAllTextNodes();e.push(...n)}t=t.getNextSibling()}return e}getFirstDescendant(){let e=this.getFirstChild();for(;q(e);){let t=e.getFirstChild();if(t===null)break;e=t}return e}getLastDescendant(){let e=this.getLastChild();for(;q(e);){let t=e.getLastChild();if(t===null)break;e=t}return e}getDescendantByIndex(e){let t=this.getChildren(),n=t.length;if(e>=n){let e=t[n-1];return q(e)&&e.getLastDescendant()||e||null}let r=t[e];return q(r)&&r.getFirstDescendant()||r||null}getFirstChild(){let e=this.getLatest().__first;return e===null?null:Ja(e)}getFirstChildOrThrow(){let e=this.getFirstChild();return e===null&&d(45,this.__key),e}getLastChild(){let e=this.getLatest().__last;return e===null?null:Ja(e)}getLastChildOrThrow(){let e=this.getLastChild();return e===null&&d(96,this.__key),e}getChildAtIndex(e){let t=this.getChildrenSize(),n,r;if(e<t/2){for(n=this.getFirstChild(),r=0;n!==null&&r<=e;){if(r===e)return n;n=n.getNextSibling(),r++}return null}for(n=this.getLastChild(),r=t-1;n!==null&&r>=e;){if(r===e)return n;n=n.getPreviousSibling(),r--}return null}getTextContent(){let e=nc(this),t=this.getChildren(),n=t.length;for(let r=0;r<n;r++){let i=t[r];e+=i.getTextContent(),q(i)&&r!==n-1&&!i.isInline()&&(e+=`

`)}return e}getTextContentSize(){let e=function(e){let t=0;for(let n of Js(e)){let r=Ys(e,n);r!==null&&(t+=r.getTextContentSize())}return t}(this),t=this.getChildren(),n=t.length;for(let r=0;r<n;r++){let i=t[r];e+=i.getTextContentSize(),q(i)&&r!==n-1&&!i.isInline()&&(e+=2)}return e}getDirection(){return this.getLatest().__dir}getTextFormat(){return this.getLatest().__textFormat}hasFormat(e){if(e!==``){let t=O[e];return(this.getFormat()&t)!==0}return!1}hasTextFormat(e){let t=E[e];return(this.getTextFormat()&t)!==0}getFormatFlags(e,t){return Ha(this.getLatest().__textFormat,e,t)}getTextStyle(){return this.getLatest().__textStyle}select(e,t){Di();let n=K(),r=e,i=t,a=this.getChildrenSize();if(!this.canBeEmpty()){if(e===0&&t===0){let e=this.getFirstChild();if(W(e)||q(e))return e.select(0,0)}else if(!(e!==void 0&&e!==a||t!==void 0&&t!==a)){let e=this.getLastChild();if(W(e)||q(e))return e.select()}}r===void 0&&(r=a),i===void 0&&(i=a);let o=this.__key;return G(n)?(n.anchor.set(o,r,`element`),n.focus.set(o,i,`element`),n.dirty=!0,n):Qr(o,r,o,i,`element`,`element`)}selectStart(){let e=this.getFirstDescendant();return e?e.selectStart():this.select()}selectEnd(){let e=this.getLastDescendant();return e?e.selectEnd():this.select()}clear(){let e=this.getWritable();return this.getChildren().forEach(e=>e.remove()),e}append(...e){return this.splice(this.getChildrenSize(),0,e)}setDirection(e){let t=this.getWritable();return t.__dir=e,t}setFormat(e){return this.getWritable().__format=e!==``&&O[e]||0,this}setStyle(e){return this.getWritable().__style=e||``,this}setTextFormat(e){let t=this.getWritable();return t.__textFormat=e,t}setTextStyle(e){let t=this.getWritable();return t.__textStyle=e,t}setIndent(e){return this.getWritable().__indent=e,this}splice(e,t,n){qn(this)&&d(324,this.__key,this.__type);let r=this.getChildrenSize(),i=this.getWritable();e+t<=r||d(226,String(e),String(t),String(r));for(let e of n);let a=i.__key,o=[],s=[],c=this.getChildAtIndex(e+t),l=null,u=r-t+n.length;if(e!==0)if(e===r)l=this.getLastChild();else{let t=this.getChildAtIndex(e);t!==null&&(l=t.getPreviousSibling())}if(t>0){let e=l===null?this.getFirstChild():l.getNextSibling();for(let n=0;n<t;n++){e===null&&d(100);let t=e.getNextSibling(),n=e.__key;Wa(e.getWritable()),s.push(n),e=t}}let f=l;for(let e of n){f!==null&&e.is(f)&&(l=f=f.getPreviousSibling());let t=e.getWritable();t.__parent===a&&u--,Wa(t);let n=e.__key;if(f===null)i.__first=n,t.__prev=null;else{let e=f.getWritable();e.__next=n,t.__prev=e.__key}e.__key===a&&d(76),t.__parent=a,o.push(n),f=e}if(e+t===r)f!==null&&(f.getWritable().__next=null,i.__last=f.__key);else if(c!==null){let e=c.getWritable();if(f!==null){let t=f.getWritable();e.__prev=f.__key,t.__next=c.__key}else e.__prev=null}if(i.__size=u,s.length){let e=K();if(G(e)){let t=new Set(s),n=new Set(o),{anchor:r,focus:i}=e;Yi(r,t,n)&&ai(r,r.getNode(),this,l,c),Yi(i,t,n)&&ai(i,i.getNode(),this,l,c),u!==0||this.canBeEmpty()||Io(this)||this.remove()}}return i}getDOMSlot(e){return new ne(e)}exportDOM(e){let{element:t}=super.exportDOM(e);if(os(t)){let e=this.getIndent();e>0&&(t.style.paddingInlineStart=40*e+`px`,t.setAttribute(`data-lexical-indent`,String(e)));let n=this.getDirection();n&&(t.dir=n)}return{element:t}}exportJSON(){let e={children:[],direction:this.getDirection(),format:this.getFormatType(),indent:this.getIndent(),...super.exportJSON()},t=this.getTextFormat(),n=this.getTextStyle();return t===0&&n===``||Io(this)||this.getChildren().some(W)||(t!==0&&(e.textFormat=t),n!==``&&(e.textStyle=n)),e}updateFromJSON(e){return super.updateFromJSON(e).setFormat(e.format).setIndent(e.indent).setDirection(e.direction).setTextFormat(e.textFormat||0).setTextStyle(e.textStyle||``)}insertNewAfter(e,t){return null}canIndent(){return!0}collapseAtStart(e){return!1}excludeFromCopy(e){return!1}canReplaceWith(e){return!0}canInsertAfter(e){return!0}canBeEmpty(){return!0}canInsertTextBefore(){return!0}canInsertTextAfter(){return!0}isInline(){return!1}isShadowRoot(){return!1}canMergeWith(e){return!1}extractWithChild(e,t,n){return!1}canMergeWhenEmpty(){return!1}reconcileObservedMutation(e,t){let n=gs(this,e,t),r=n.getFirstChild();for(let e=this.getFirstChild();e;e=e.getNextSibling()){let i=t.getElementByKey(e.getKey());i!==null&&(r==null?(n.insertChild(i),r=i):r!==i&&n.replaceChild(i,r),r=r.nextSibling)}}};function q(e){return e instanceof Ji}function Yi(e,t,n){let r=e.getNode();for(;r;){let e=r.__key;if(t.has(e)&&!n.has(e))return!0;r=r.getParent()}return!1}var Xi=class extends Yn{__slotHost;__slots;constructor(e){super(e),this.__slotHost=null,this.__slots=null}afterCloneFrom(e){super.afterCloneFrom(e),this.__key===e.__key&&(this.__slotHost=e.__slotHost,this.__slotHost!==null&&this.__parent!==null&&d(383,this.__key,String(this.__slotHost),String(this.__parent)),this.__slots=e.__slots)}decorate(e,t){return null}isIsolated(){return!1}isInline(){return!0}isKeyboardSelectable(){return!0}};function Zi(e){return e instanceof Xi}var Qi=class extends Ji{__cachedText;$config(){return this.config(`root`,{extends:Ji})}constructor(){super(`root`),this.__cachedText=null}getTopLevelElementOrThrow(){d(51)}getTextContent(){let e=this.__cachedText;return e===null||!Ei()&&ji()._dirtyType!==0?super.getTextContent():e}remove(){d(52)}replace(e){d(53)}insertBefore(e){d(54)}insertAfter(e){d(55)}updateDOM(e,t){return!1}splice(e,t,n){for(let e of n)q(e)||Zi(e)||d(282);return super.splice(e,t,n)}static importJSON(e){return to().updateFromJSON(e)}collapseAtStart(){return!0}};function $i(e){return e instanceof Qi}function ea(e){return new ia(se(e._nodeMap),null,e._slotsUsed)}function ta(){return new ia(new Map([[`root`,new Qi]]),null,!1)}function na(e){let t=e.exportJSON(),n=e.constructor;if(t.type!==n.getType()&&d(130,n.name),q(e)){let r=t.children;Array.isArray(r)||d(59,n.name);let i=e.getChildren();for(let e=0;e<i.length;e++){let t=na(i[e]);r.push(t)}}let r=Js(e);if(r.length>0){let i={};for(let t of r){let r=Ys(e,t);r===null&&d(366,n.name,t),i[t]=na(r)}t.$slots=i}return t}function ra(e){return e instanceof ia}var ia=class e{_nodeMap;_selection;_flushSync;_readOnly;_parsed;_slotsUsed;constructor(e,t=null,n=!1){this._nodeMap=e,this._selection=t||null,this._flushSync=!1,this._readOnly=!1,this._parsed=!1,this._slotsUsed=n}isEmpty(){return this._nodeMap.size===1&&this._selection===null}read(e,t){return zi(t&&t.editor||null,this,e)}clone(t){let n=new e(this._nodeMap,t===void 0?this._selection:t,this._slotsUsed);return n._readOnly=!0,n}toJSON(){return zi(null,this,()=>({root:na(to())}))}},aa=class extends Ji{$config(){return this.config(`artificial`,{extends:Ji})}createDOM(e){return Xo().createElement(`div`)}},oa=class extends Yn{$config(){return this.config(`linebreak`,{importDOM:{br:e=>ua(e)||da(e)?null:{conversion:sa,priority:0}}})}getTextContent(){return`
`}createDOM(){return Xo().createElement(`br`)}updateDOM(){return!1}isInline(){return!0}};function sa(e){return{node:ca()}}function ca(){return Ro(new oa)}function la(e){return e instanceof oa}function ua(e){let t=e.parentElement;if(t!==null&&fs(t)){let n=t.firstChild;if(n===e||n.nextSibling===e&&fa(n)){let n=t.lastChild;if(n===e||n.previousSibling===e&&fa(n))return!0}}return!1}function da(e){let t=e.parentElement;if(t!==null&&fs(t)){let n=t.firstChild;if(n===e||n.nextSibling===e&&fa(n))return!1;let r=t.lastChild;if(r===e||r.previousSibling===e&&fa(r))return!0}return!1}function fa(e){return za(e)&&/^( |\t|\r?\n)+$/.test(e.textContent||``)}var pa=class extends Ji{$config(){return this.config(`paragraph`,{extends:Ji,importDOM:{p:()=>({conversion:ma,priority:0})}})}createDOM(e){let t=Xo().createElement(`p`),n=bo(e.theme,`paragraph`);return n!==void 0&&t.classList.add(...n),t}updateDOM(e,t,n){return!1}exportDOM(e){let{element:t}=super.exportDOM(e);if(os(t)){this.isEmpty()&&t.append(Xo().createElement(`br`));let e=this.getFormatType();e&&(t.style.textAlign=e)}return{element:t}}exportJSON(){let e=super.exportJSON();if(e.textFormat===void 0||e.textStyle===void 0){let t=this.getChildren().find(W);t?(e.textFormat=t.getFormat(),e.textStyle=t.getStyle()):(e.textFormat=this.getTextFormat(),e.textStyle=this.getTextStyle())}return e}insertNewAfter(e,t){let n=ha();n.setTextFormat(e.format),n.setTextStyle(e.style);let r=this.getDirection();return n.setDirection(r),n.setFormat(this.getFormatType()),n.setStyle(this.getStyle()),this.insertAfter(n,t),n}collapseAtStart(){let e=this.getChildren();if(e.length===0||W(e[0])&&e[0].getTextContent().trim()===``){if(this.getNextSibling()!==null)return this.selectNext(),this.remove(),!0;if(this.getPreviousSibling()!==null)return this.selectPrevious(),this.remove(),!0}return!1}};function ma(e){let t=ha();if(Es(t,e),ws(e,t),t.getFormatType()===``){let n=e.getAttribute(`align`);n&&n&&n in O&&t.setFormat(n)}return Ts(t,e),{node:t}}function ha(){return Ro(new pa)}function ga(e){return e instanceof pa}function _a(e){console.warn(e)}function va(e,t,n,r,i){let a=e._keyToDOMMap;a.clear(),e._editorState=ta(),e._pendingEditorState=r,e._compositionKey=null,e._dirtyType=0,e._cloneNotNeeded.clear(),e._dirtyLeaves=new Set,e._dirtyElements.clear(),e._normalizedNodes=new Set,i&&i.preserveUpdateQueue||(e._updateTags=new Set,e._updates=[],e._cascadeCount=0),e._blockCursorElement=null,e._inputState.handledSelectionCommandTimeoutId!==null&&clearTimeout(e._inputState.handledSelectionCommandTimeoutId),e._inputState={collapsedSelectionFormat:{format:0,key:`root`,offset:0,style:``,timeStamp:0},compositionEndData:``,compositionPhase:`idle`,hadOrphanedCompositionEvents:!1,handledSelectionCommandTimeoutId:null,isInsertLineBreak:!1,isInsertTextAfterHandledSelectionCommand:!1,isSelectionChangeFromDOMUpdate:!1,isSelectionChangeFromMouseDown:!1,lastBeforeInputInsertTextTimeStamp:0,lastKeyCode:null,lastKeyDownTimeStamp:0,postDeleteSelectionToRestore:null,unprocessedBeforeInputData:null};let o=e._observer;o!==null&&(o.disconnect(),e._observer=null),t!==null&&(t.textContent=``,function(e,t){let n=`__lexicalKey_${t._key}`;delete e[n]}(t,e)),n!==null&&(n.textContent=``,a.set(`root`,n),Xa(n,e,`root`))}function ya(e){let t=new Set,n=new Set;for(let{klass:r,ownNodeConfig:i}of Fs(e)){let e=r.transform;if(!n.has(e)){n.add(e);let i=r.transform();i&&t.add(i)}if(i){let e=i.$transform;e&&t.add(e)}}return t}const ba={$createDOM:(e,t)=>e.createDOM(t._config,t),$decorateDOM:(e,t,n,r)=>{},$exportDOM:(e,t)=>{let n=Aa(t,e.getType());return n&&n.exportDOM!==void 0?n.exportDOM(t,e):e.exportDOM(t)},$extractWithChild:(e,t,n,r,i)=>q(e)&&e.extractWithChild(t,n,r),$getDOMSlot:(e,t,n)=>e.getDOMSlot(t),$getSlotTargetElement:(e,t,n,r)=>null,$shouldExclude:(e,t,n)=>q(e)&&e.excludeFromCopy(`html`),$shouldInclude:(e,t,n)=>!t||e.isSelected(t),$updateDOM:(e,t,n,r)=>e.updateDOM(t,n,r._config)};function xa(e){let t=e||{},n=Pi(),r=t.theme||{},i=e===void 0?n:t.parentEditor||null,a=t.disableEvents||!1,o=ta(),s=t.namespace||(i===null?so():i._config.namespace),c=t.editorState,l=[Qi,ur,oa,xr,pa,aa,...t.nodes||[]],{onError:u,onWarn:f,html:p}=t,m=t.editable===void 0||t.editable,h;if(e===void 0&&n!==null)h=n._nodes;else{h=new Map;for(let e=0;e<l.length;e++){let n=l[e],r=null,i=null;if(n&&typeof n==`object`){let e=n;n=e.replace,r=e.with,i=e.withKlass||null}if(typeof n!=`function`||!n.prototype||!(n===Yn||n.prototype instanceof Yn)){let r=`<unknown>`;try{r=JSON.parse(ae)}catch{}d(365,String(e-l.length+(t.nodes?t.nodes.length:0)),typeof n==`function`?`${n.name}${typeof n.getType==`function`?` (type ${String(n.getType())})`:``}`:String(n),String(r))}Ps(n);let a=n.getType(),o=ya(n);h.set(a,{exportDOM:p&&p.export?p.export.get(n):void 0,klass:n,replace:r,replaceWithKlass:i,sharedNodeState:ye(l[e]),transforms:o})}}let g=new wa(o,i,h,{disableEvents:a,dom:{...ba,...e&&e.dom},namespace:s,theme:r},u||console.error,f||_a,function(e,t){let n=new Map,r=new Set,i=e=>{Object.keys(e).forEach(t=>{let r=n.get(t);r===void 0&&(r=[],n.set(t,r)),r.push(e[t])})};return e.forEach(e=>{let t=e.klass.importDOM;if(t==null||r.has(t))return;r.add(t);let n=t.call(e.klass);n!==null&&i(n)}),t&&i(t),n}(h,p?p.import:void 0),m,e);return c!==void 0&&(g._pendingEditorState=c,g._dirtyType=2),function(e){e.registerCommand(Et,Mn,0),e.registerCommand(Dt,Nn,0),e.registerCommand(Ot,Pn,0),e.registerCommand(kt,Fn,0),e.registerCommand(Vt,Rn,0)}(g),g}function Sa(e,t){let n=e.get(t);e.delete(t),n&&n()}function Ca(e,t,n){return e.set(t,n),Sa.bind(null,e,t)}var wa=class{static version;_headless;_parentEditor;_rootElement;_editorState;_pendingEditorState;_compositionKey;_deferred;_keyToDOMMap;_updates;_updating;_cascadeCount;_listeners;_commands;_nodes;_decorators;_pendingDecorators;_config;_dirtyType;_cloneNotNeeded;_dirtyLeaves;_dirtyElements;_normalizedNodes;_updateTags;_observer;_key;_onError;_onWarn;_htmlConversions;_window;_editable;_blockCursorElement;_slotsUsed;_inputState;_createEditorArgs;constructor(e,t,n,r,i,a,o,s,c){this._createEditorArgs=c,this._parentEditor=t,this._rootElement=null,this._editorState=e,this._pendingEditorState=null,this._compositionKey=null,this._deferred=[],this._keyToDOMMap=new ce,this._updates=[],this._updating=!1,this._cascadeCount=0,this._listeners={decorator:new Map,editable:new Map,mutation:new Map,root:new Map,textcontent:new Map,update:new Map},this._commands=new Map,this._config=r,this._nodes=n,this._decorators={},this._pendingDecorators=null,this._dirtyType=0,this._cloneNotNeeded=new Set,this._dirtyLeaves=new Set,this._dirtyElements=new Map,this._normalizedNodes=new Set,this._updateTags=new Set,this._observer=null,this._key=so(),this._onError=i,this._onWarn=a,this._htmlConversions=o,this._editable=s,this._headless=t!==null&&t._headless,this._window=null,this._blockCursorElement=null,this._slotsUsed=!1,this._inputState={collapsedSelectionFormat:{format:0,key:`root`,offset:0,style:``,timeStamp:0},compositionEndData:``,compositionPhase:`idle`,hadOrphanedCompositionEvents:!1,handledSelectionCommandTimeoutId:null,isInsertLineBreak:!1,isInsertTextAfterHandledSelectionCommand:!1,isSelectionChangeFromDOMUpdate:!1,isSelectionChangeFromMouseDown:!1,lastBeforeInputInsertTextTimeStamp:0,lastKeyCode:null,lastKeyDownTimeStamp:0,postDeleteSelectionToRestore:null,unprocessedBeforeInputData:null}}isComposing(){return this._compositionKey!=null}registerUpdateListener(e){return Ca(this._listeners.update,e)}registerEditableListener(e){return Ca(this._listeners.editable,e)}registerDecoratorListener(e){return Ca(this._listeners.decorator,e)}registerTextContentListener(e){return Ca(this._listeners.textcontent,e)}registerRootListener(e){let t=this._listeners.root;return ll(Ca(t,e,e(this._rootElement,null)||void 0),()=>function(e,t,n){let r=e.get(t);r&&r(),e.set(t,t(...n)||void 0)}(t,e,[null,this._rootElement]))}registerCommand(e,t,n){n===void 0&&d(35);let r=this._commands;r.has(e)||r.set(e,[new oe,new oe,new oe,new oe,new oe]);let i=r.get(e);i===void 0&&d(36,String(e));let a=function(e){return 7&e}(n),o=i[a];return a===n?o.addBack(t):o.addFront(t),()=>{o.delete(t),i.every(e=>e.size===0)&&r.delete(e)}}registerMutationListener(e,t,n){let r=this.resolveRegisteredNodeAfterReplacements(this.getRegisteredNode(e)).klass,i=this._listeners.mutation,a=i.get(t);a===void 0&&(a=new Set,i.set(t,a)),a.add(r);let o=n&&n.skipInitialization;return o!==void 0&&o||this.initializeMutationListener(t,r),()=>{a.delete(r),a.size===0&&i.delete(t)}}getRegisteredNode(e){let t=this._nodes.get(e.getType());return t===void 0&&d(37,e.name),t}resolveRegisteredNodeAfterReplacements(e){for(;e.replaceWithKlass;)e=this.getRegisteredNode(e.replaceWithKlass);return e}initializeMutationListener(e,t){let n=this._editorState,r=xs(n).get(t.getType());if(!r)return;let i=new Map;for(let e of r.keys())i.set(e,`created`);i.size>0&&e(i,{dirtyLeaves:new Set,prevEditorState:n,updateTags:new Set([`registerMutationListener`])})}registerNodeTransformToKlass(e,t){let n=this.getRegisteredNode(e);return n.transforms.add(t),n}registerNodeTransform(e,t){let n=this.registerNodeTransformToKlass(e,t),r=[n],i=n.replaceWithKlass;if(i!=null){let e=this.registerNodeTransformToKlass(i,t);r.push(e)}return function(e,t){let n=xs(e.getEditorState()),r=[];for(let e of t){let t=n.get(e);t&&r.push(t)}r.length!==0&&e.update(()=>{for(let e of r)for(let t of e.keys()){let e=Ja(t);e&&e.markDirty()}},e._pendingEditorState===null?{tag:Zn}:void 0)}(this,r.map(e=>e.klass.getType())),()=>{r.forEach(e=>e.transforms.delete(t))}}hasNode(e){return this._nodes.has(e.getType())}hasNodes(e){return e.every(this.hasNode.bind(this))}dispatchCommand(e,...t){return J(this,e,...t)}getDecorators(){return this._decorators}getRootElement(){return this._rootElement}getKey(){return this._key}setRootElement(e){let t=this._rootElement;if(e!==t){let n=bo(this._config.theme,`root`),r=this._pendingEditorState||this._editorState;if(this._rootElement=e,va(this,t,e,r,{preserveUpdateQueue:!0}),t!==null&&(this._config.disableEvents||Wn(t),n!=null&&t.classList.remove(...n)),e!==null){let t=jo(e),r=e.style;r.userSelect=`text`,r.whiteSpace=`pre-wrap`,r.wordBreak=`break-word`,e.setAttribute(`data-lexical-editor`,`true`),this._window=t,this._dirtyType=2,ge(this),this._updateTags.add(Zn),Bi(this),this._config.disableEvents||function(e,t){let n=e.ownerDocument;yn.set(e,n);let r=bn.get(n);r===void 0&&(r={editors:new Set,hasShadowEditor:void 0},bn.set(n,r)),r.editors.add(t),r.hasShadowEditor=void 0,e.__lexicalEditor=t;let i=zn(e);i.push(xn.register(n));for(let n=0;n<vn.length;n++){let[r,a]=vn[n],o=typeof a==`function`?e=>{Un(e)||(Hn(e),(t.isEditable()||r===`click`)&&a(e,t))}:e=>{if(Un(e))return;Hn(e);let n=t.isEditable();switch(r){case`cut`:return n&&J(t,on,e);case`copy`:return J(t,an,e);case`paste`:return n&&J(t,Pt,e);case`dragstart`:return n&&J(t,tn,e);case`dragover`:return n&&J(t,nn,e);case`dragend`:return n&&J(t,rn,e);case`focus`:return n&&J(t,fn,e);case`blur`:return n&&J(t,pn,e);case`drop`:return n&&J(t,en,e)}};i.push(gn(e,r,o))}}(e,this),n!=null&&e.classList.add(...n)}else this._window=null,this._updateTags.add(Zn),Bi(this);Vi(`root`,this,!1,e,t)}}getElementByKey(e){return this._keyToDOMMap.get(e)||null}getEditorState(){return this._editorState}setEditorState(e,t){e.isEmpty()&&d(38);let n=e;n._readOnly&&(n=ea(e),n._selection=e._selection?e._selection.clone():null),he(this);let r=this._pendingEditorState,i=t===void 0?null:t.tag;r===null||r.isEmpty()||(i!=null&&this._updateTags.add(i),Bi(this)),this._pendingEditorState=n,this._dirtyType=2,this._dirtyElements.set(`root`,!1),this._compositionKey=null,this._slotsUsed=this._slotsUsed||e._slotsUsed,Ki(this,()=>{if(i&&this._updateTags.add(i),e._parsed)for(let[e,t]of n._nodeMap.entries())q(t)?this._dirtyElements.set(e,!0):this._dirtyLeaves.add(e)},{discrete:!this._updating||void 0})}parseEditorState(e,t){return function(e,t,n){let r=ta(),i=vi,a=bi,o=yi,s=t._dirtyElements,c=t._dirtyLeaves,l=t._cloneNotNeeded,u=t._dirtyType;t._dirtyElements=new Map,t._dirtyLeaves=new Set,t._cloneNotNeeded=new Set,t._dirtyType=0,vi=r,bi=!1,yi=t,Ea(null);try{let i=t._nodes;Ri(e.root,i),n&&n(),r._readOnly=!0,r._parsed=!0}catch(e){e instanceof Error&&t._onError(e)}finally{t._dirtyElements=s,t._dirtyLeaves=c,t._cloneNotNeeded=l,t._dirtyType=u,vi=i,bi=a,yi=o}return r}(typeof e==`string`?JSON.parse(e):e,this,t)}read(...e){let[t,n]=e.length===1?[`force-commit`,e[0]]:e;return t===`force-commit`&&Bi(this),(t===`pending`?this._pendingEditorState||this._editorState:this.getEditorState()).read(n,{editor:this})}update(e,t){(function(e,t,n){e._updating?e._updates.push([t,n]):Gi(e,t,n)})(this,e,t)}focus(e,t={}){let n=this._rootElement;n!==null&&(n.setAttribute(`autocapitalize`,`off`),Ki(this,()=>{let r=K(),i=to();r===null?i.getChildrenSize()!==0&&(t.defaultSelection===`rootStart`?i.selectStart():i.selectEnd()):r.dirty||no(r.clone()),Oo(`focus`),ko(()=>{n.removeAttribute(`autocapitalize`),e&&e()})}),this._pendingEditorState===null&&n.removeAttribute(`autocapitalize`))}blur(){let e=this._rootElement;e!==null&&e.blur();let t=Uo(this._window);t!==null&&t.removeAllRanges()}isEditable(){return this._editable}setEditable(e){this._editable!==e&&(this._editable=e,Vi(`editable`,this,!0,e),this._slotsUsed&&this.update(()=>Mi()))}toJSON(){return{editorState:this._editorState.toJSON()}}};wa.version=ae;let Ta=null;function Ea(e){Ta=e}const Da=Symbol(`INTERNAL_SKIP_AFTER_CLONE_FROM`);let Oa=1;function ka(e,t){let n=Aa(e,t);return n===void 0&&d(30,t),n}function Aa(e,t){return e._nodes.get(t)}const ja=typeof queueMicrotask==`function`?queueMicrotask:e=>{Promise.resolve().then(e)};function Ma(e,t){let n=t===void 0?(()=>{let t=e.getRootNode();return Ba(t)||Go(t)?is(t):null})():t;if(!os(n)||n.hasAttribute(`data-lexical-slot`))return!1;let r=Qa(n),i=n.nodeName;return Xn(r)&&(i===`INPUT`||i===`TEXTAREA`||n.contentEditable===`true`&&Ia(n)==null)}function Na(e,t,n){let r=e.getRootElement();if(!r)return!1;try{if(!t||!r.contains(t)||!r.contains(n))return!1}catch{return!1}return Fa(t)===e&&e.read(`latest`,()=>!Ma(t))}function Pa(e){return e instanceof wa}function Fa(e){let t=e;for(;t!=null;){let e=Ia(t);if(Pa(e))return e;t=Eo(t)}return null}function Ia(e){return e?e.__lexicalEditor:null}function La(e){return Cr(e)||e.isToken()}function Ra(e){return La(e)||e.isSegmented()}function za(e){return ss(e)&&e.nodeType===3}function Ba(e){return ss(e)&&e.nodeType===9}function Va(e){let t=e;for(;t!=null;){if(za(t))return t;t=t.firstChild}return null}function Ha(e,t,n){let r=E[t];if(n!==null&&(e&r)===(n&r))return e;let i=e^r;return t===`subscript`?i&=~E.superscript:t===`superscript`?i&=~E.subscript:t===`lowercase`?(i&=~E.uppercase,i&=~E.capitalize):t===`uppercase`?(i&=~E.lowercase,i&=~E.capitalize):t===`capitalize`&&(i&=~E.lowercase,i&=~E.uppercase),i}function Ua(e,t){let n=function(){let e=Ta;return Ta=null,e}();if((t||=n&&n.__key)!=null)return void(e.__key=t);Di(),Oi();let r=ji(),i=ki(),a=``+Oa++;i._nodeMap.set(a,e),q(e)?r._dirtyElements.set(a,!0):r._dirtyLeaves.add(a),r._cloneNotNeeded.add(a),r._dirtyType===0&&(r._dirtyType=1),e.__key=a}function Wa(e){Us(e)!==null&&d(380,e.__key,String(Us(e)));let t=e.getParent();if(t!==null){let n=e.getWritable(),r=t.getWritable(),i=e.getPreviousSibling(),a=e.getNextSibling(),o=a===null?null:a.__key,s=i===null?null:i.__key,c=i===null?null:i.getWritable(),l=a===null?null:a.getWritable();i===null&&(r.__first=o),a===null&&(r.__last=s),c!==null&&(c.__next=o),l!==null&&(l.__prev=s),n.__prev=null,n.__next=null,n.__parent=null,r.__size--}}function Ga(e){Oi(),qn(e)&&d(323,e.__key,e.__type);let t=e.getLatest(),n=t.__parent===null?Hs(t)?t.__slotHost:null:t.__parent,r=ki(),i=ji(),a=r._nodeMap,o=i._dirtyElements;n!==null&&function(e,t,n){let r=e;for(;r!==null;){if(n.has(r))return;let e=t.get(r);if(e===void 0)break;n.set(r,!1),r=e.__parent===null?Hs(e)?e.__slotHost:null:e.__parent}}(n,a,o);let s=t.__key;i._dirtyType===0&&(i._dirtyType=1),q(e)?o.set(s,!0):i._dirtyLeaves.add(s)}function Ka(e){Di();let t=ji(),n=t._compositionKey;if(e!==n){if(t._compositionKey=e,n!==null){let e=Ja(n);e!==null&&e.getWritable()}if(e!==null){let t=Ja(e);t!==null&&t.getWritable()}}}function qa(){return Ei()?null:ji()._compositionKey}function Ja(e,t){let n=(t||ki())._nodeMap.get(e);return n===void 0?null:n}function Ya(e,t){let n=Za(e,ji());return n===void 0?null:Ja(n,t)}function Xa(e,t,n){e[`__lexicalKey_${t._key}`]=n}function Za(e,t){return e[`__lexicalKey_${t._key}`]}function Qa(e,t){let n=e;for(;n!=null;){let e=Ya(n,t);if(e!==null)return e;n=Eo(n)}return null}function $a(e){let t=e._decorators,n=Object.assign({},t);return e._pendingDecorators=n,n}function eo(e){return e.read(()=>to().getTextContent())}function to(){return ki()._nodeMap.get(`root`)}function no(e){Di();let t=ki();e!==null&&(e.dirty=!0,e.setCachedNodes(null),G(e)&&ji()._slotsUsed&&Yr(e)),t._selection=e}function ro(){Di(),he(ji())}function io(e){let t=function(e,t){let n=e;for(;n!=null;){let e=Za(n,t);if(e!==void 0)return e;n=Eo(n)}return null}(e,ji());return t===null?null:Ja(t)}function ao(e){return/[\uD800-\uDBFF][\uDC00-\uDFFF]/g.test(e)}function oo(e){let t=[];for(let n=e;n!==null;n=n._parentEditor)t.push(n);return t}function so(){return Math.random().toString(36).replace(/[^a-z]+/g,``).substring(0,5)}function co(e){return za(e)?e.nodeValue:null}function lo(e,t,n){let r=Uo(Mo(t));if(r===null)return;let i=$o(r,t._rootElement),a=i.anchorNode,{anchorOffset:o,focusOffset:s}=i;if(a!==null){let t=co(a),r=Qa(a);if(t!==null&&W(r)){if((t===w||t===T)&&n){let e=n.length;t=n,o=e,s=e}t!==null&&uo(r,t,o,s,e)}}}function uo(e,t,n,r,i){let a=e;if(a.isAttached()&&(i||!a.isDirty())){let o=a.isComposing();if(a.isToken()&&o)return;let s=t;if((o||i)&&(t.endsWith(w)&&(s=t.slice(0,-w.length)),i)){let e=T,t;for(;(t=s.indexOf(e))!==-1;)s=s.slice(0,t)+s.slice(t+e.length),n!==null&&n>t&&(n=Math.max(t,n-e.length)),r!==null&&r>t&&(r=Math.max(t,r-e.length))}let c=a.getTextContent();if(i||s!==c){let t=K();if(s===``){if(Ka(null),b||v||C)a.remove();else{let e=ji();fo(a,``,t),setTimeout(()=>{e.update(()=>{a.isAttached()&&a.getTextContent()===``&&a.remove()})},20)}return}let i=a.getParent(),c=ni(),l=a.getTextContentSize(),u=qa(),d=a.getKey();if(a.isToken()&&!o||u!==null&&d===u&&!o||G(c)&&(i!==null&&!i.canInsertTextBefore()&&c.anchor.offset===0||c.anchor.key===e.__key&&c.anchor.offset===0&&!a.canInsertTextBefore()&&!o||c.focus.key===e.__key&&c.focus.offset===l&&!a.canInsertTextAfter()&&!o))return void a.markDirty();if(!G(t)||n===null||r===null)return void fo(a,s,t);if(t.setTextNodeRange(a,n,a,r),a.isSegmented()){let e=yr(a.getTextContent());a.replace(e),a=e}fo(a,s,t)}}}function fo(e,t,n){if(e.setTextContent(t),G(n)){let t=e.getKey(),r=!1;for(let i of[`anchor`,`focus`]){let a=n[i];a.type===`text`&&a.key===t&&(a.offset=wc(e,a.offset,`clamp`),r=!0)}r&&(n._cachedNodes=null,n._cachedIsBackward=null)}}function po(e,t,n){let r=t[n]||!1;return r===`any`||r===e[n]}function mo(e,t){return po(e,t,`altKey`)&&po(e,t,`ctrlKey`)&&po(e,t,`shiftKey`)&&po(e,t,`metaKey`)}function ho(e,t,n){if(!mo(e,n))return!1;if(e.key.toLowerCase()===t.toLowerCase())return!0;if(t.length>1||e.key.length===1&&e.key.charCodeAt(0)<=127)return!1;if(e.code.startsWith(`Digit`)&&/^\d$/.test(t))return e.code===`Digit${t}`;let r=`Key`+t.toUpperCase();return e.code===r}const go={ctrlKey:!h,metaKey:h},_o={altKey:h,ctrlKey:!h};function vo(e){return e.key===`Backspace`}function yo(e){let t=to();if(G(e)){let t=e.anchor,n=e.focus,r=t.getNode();if($i(r))return t.set(r.getKey(),0,`element`),n.set(r.getKey(),r.getChildrenSize(),`element`),je(e),e;let i=r.getTopLevelElementOrThrow(),a=i.getParent();if(a===null)return q(i)&&(t.set(i.getKey(),0,`element`),n.set(i.getKey(),i.getChildrenSize(),`element`),je(e)),e;let o=a;return t.set(o.getKey(),0,`element`),n.set(o.getKey(),o.getChildrenSize(),`element`),je(e),e}{let e=t.select(0,t.getChildrenSize());return no(je(e)),e}}function bo(e,t){e.__lexicalClassNameCache===void 0&&(e.__lexicalClassNameCache={});let n=e.__lexicalClassNameCache,r=n[t];if(r!==void 0)return r;let i=e[t];if(typeof i==`string`){let e=sl(i);return n[t]=e,e}return i}function xo(e,t,n,r,i){if(n.size===0)return;let a=r.__type,o=r.__key,s=t.get(a);s===void 0&&d(33,a);let c=s.klass,l=e.get(c);l===void 0&&(l=new Map,e.set(c,l));let u=l.get(o),f=u===`destroyed`&&i===`created`;(u===void 0||f)&&l.set(o,f?`updated`:i)}function So(e,t,n){let r=e.getParent(),i=n,a=e;return r!==null&&(t&&n===0?(i=a.getIndexWithinParent(),a=r):t||n!==a.getChildrenSize()||(i=a.getIndexWithinParent()+1,a=r)),a.getChildAtIndex(t?i-1:i)}function Co(e,t){let n=e.offset;if(e.type===`element`)return So(e.getNode(),t,n);{let r=e.getNode();if(t&&n===0||!t&&n===r.getTextContentSize()){let e=t?r.getPreviousSibling():r.getNextSibling();return e===null?So(r.getParentOrThrow(),t,r.getIndexWithinParent()+ +!t):e}}return null}function wo(e){let t=Mo(e).event,n=t&&t.inputType;return n===`insertFromPaste`||n===`insertFromPasteAsQuotation`}function J(e,t,...n){return Hi(e,t,n[0],e)}function To(e,t){let n=e._keyToDOMMap.get(t);return n===void 0&&d(75,t),n}function Eo(e){let t=e.assignedSlot||e.parentElement;if(t!==null)return t;let n=e.parentNode;return Go(n)?n.host:null}function Do(e){return Ba(e)?e:os(e)?e.ownerDocument:null}function Oo(e){Di(),ji()._updateTags.add(e)}function ko(e){Di(),ji()._deferred.push(e)}function Ao(e,t){let n=e.getParent();for(;n!==null;){if(n.is(t))return!0;n=n.getParent()}return!1}function jo(e){let t=Do(e);return t?t.defaultView:null}function Mo(e){let t=e._window;return t===null&&d(78),t}function No(e){return q(e)&&e.isInline()||Zi(e)&&e.isInline()}function Po(e){let t=e.getLatest();for(;t!==null;){if(Us(t)!==null&&q(t))return t;let e=t.getParentOrThrow();if(Io(e))return e;t=e}return t}function Fo(e){return q(e)&&e.isShadowRoot()}function Io(e){return $i(e)||Fo(e)}function Lo(e,t=!1){let n=e.constructor.clone(e,Da);return Ua(n,null),n.afterCloneFrom(e),t||n.resetOnCopyNodeFrom(e),n}function Ro(e){let t=ji(),n=e.getType(),r=Aa(t,n);r===void 0&&d(200,e.constructor.name,n);let{replace:i,replaceWithKlass:a}=r;if(i!==null){let t=i(e),r=t.constructor;return a===null?t instanceof e.constructor&&r!==e.constructor||d(202,r.name,r.getType(),e.constructor.name,n):t instanceof a||d(201,a.name,a.getType(),r.name,r.getType(),e.constructor.name,n),t.__key===e.__key&&d(203,e.constructor.name,n,r.name,r.getType()),t}return e}function zo(e,t){!$i(e.getParent())||q(t)||Zi(t)||d(99)}function Bo(e){let t=Ja(e);return t===null&&d(63,e),t}function Vo(e){if(!e||e.isInline())return!1;if(Zi(e))return!0;if(q(e)){if(e.isShadowRoot()){let t=e.getParent();return!(q(t)&&t.isShadowRoot())}return!e.canBeEmpty()}return!1}function Ho(e,t,n){n.style.removeProperty(`caret-color`),t._blockCursorElement=null;let r=e.parentElement;r!==null&&r.removeChild(e)}function Uo(e){return p?(e||window).getSelection():null}function Wo(e){let t=jo(e);return t?t.getSelection():null}function Go(e){return cs(e)&&`host`in e}const Ko=[];function qo(e){let t=e.getRootNode();if(t===e||!Go(t))return Ko;let n=[t],r=t.host;for(;;){let e=r.getRootNode();if(e===r||!Go(e))break;n.push(e),r=e.host}return n}function*Jo(e){let t=[e],n;for(;n=t.pop();){yield*n.querySelectorAll(`[data-lexical-editor="true"]`);let e=(Ba(n)?n:n.ownerDocument).createTreeWalker(n,NodeFilter.SHOW_ELEMENT),r;for(;r=e.nextNode();)r.shadowRoot&&t.push(r.shadowRoot)}}function Yo(e){return e===null?document:e.ownerDocument}function Xo(){let e=Pi();return Yo(e===null?null:e._rootElement)}function Zo(e,t){if(t===null||typeof e.getComposedRanges!=`function`)return null;let n=qo(t);if(n.length===0)return null;let r=e.getComposedRanges;try{let t=r.call(e,{shadowRoots:n})[0];if(t!==void 0)return t}catch{}try{let t=r.apply(e,n)[0];if(t!==void 0)return t}catch{}return null}function Qo(e,t){let n=Zo(e,t);if(n!==null){let e=es(n);if(e!==null)return e}return e.rangeCount>0?e.getRangeAt(0):null}function $o(e,t){let n=Zo(e,t);return n===null?e:ts(n,ns(e))}function es(e){let t=e.startContainer.ownerDocument;if(t===null)return null;let n=t.createRange();try{return n.setStart(e.startContainer,e.startOffset),n.setEnd(e.endContainer,e.endOffset),n}catch{return null}}function ts(e,t){let{startContainer:n,startOffset:r,endContainer:i,endOffset:a}=e;return t===`backward`?{anchorNode:i,anchorOffset:a,direction:t,focusNode:n,focusOffset:r}:{anchorNode:n,anchorOffset:r,direction:t,focusNode:i,focusOffset:a}}function ns(e){return e.direction}function rs(e){let t=e.getRootNode();return Ba(t)||Go(t)?t.activeElement:null}function is(e){let t=e.activeElement;for(;t!==null&&t.shadowRoot!==null;){let e=t.shadowRoot.activeElement;if(e===null)break;t=e}return t}function as(e){let t=e.target;if(t!==null&&os(t)&&t.shadowRoot!==null&&typeof e.composedPath==`function`){let t=e.composedPath();if(t.length>0)return t[0]}return t}function os(e){return ss(e)&&e.nodeType===1}function ss(e){return typeof e==`object`&&!!e&&`nodeType`in e&&typeof e.nodeType==`number`}function cs(e){return ss(e)&&e.nodeType===11}const ls=/^(a|abbr|acronym|b|cite|code|del|em|i|ins|kbd|label|mark|output|q|ruby|s|samp|span|strong|sub|sup|time|u|tt|var|#text)$/i;function us(e){return!(!os(e)||!e.style.display.startsWith(`inline`))||ls.test(e.nodeName)}const ds=/^(address|article|aside|blockquote|canvas|dd|div|dl|dt|fieldset|figcaption|figure|footer|form|h1|h2|h3|h4|h5|h6|header|hr|li|main|nav|noscript|ol|p|pre|section|table|td|tfoot|ul|video)$/i;function fs(e){return(!os(e)||!e.style.display.startsWith(`inline`))&&ds.test(e.nodeName)}function ps(e){if(Zi(e)&&!e.isInline())return!0;if(!q(e)||Io(e))return!1;let t=e.getFirstChild(),n=t===null||la(t)||W(t)||t.isInline();return!e.isInline()&&!1!==e.canBeEmpty()&&n}function ms(){return ji()}function hs(e=ms()){return e._config.dom||ba}function gs(e,t,n=ms()){let r=hs(n).$getDOMSlot(e,t,n);return q(e)&&(_s(r)||d(344,e.getKey(),e.getType())),r}function _s(e){return e instanceof ne}function vs(e,t,n=ms()){return Va(gs(e,t,n).element)}const ys=new WeakMap,bs=new Map;function xs(e){if(!e._readOnly&&e.isEmpty())return bs;e._readOnly||d(192);let t=ys.get(e);return t||(t=function(e){let t=new Map;for(let[n,r]of e._nodeMap){let e=r.__type,i=t.get(e);i||(i=new Map,t.set(e,i)),i.set(n,r)}return t}(e),ys.set(e,t)),t}function Ss(e){let t=e.constructor.clone(e,Da);return t.afterCloneFrom(e),t}function Cs(e){return(t=Ss(e))[Kn]=!0,t;var t}function ws(e,t){let n=e.getAttribute(`data-lexical-indent`);if(n!==null){let e=parseInt(n,10);if(Number.isFinite(e)&&e>=0)return void t.setIndent(e)}let r=parseInt(e.style.paddingInlineStart,10)||0,i=Math.round(r/40);t.setIndent(i)}function Ts(e,t){let n=t.getAttribute(`dir`);return n===`ltr`||n===`rtl`?e.setDirection(n):e}function Es(e,t){let n=t.style.textAlign;return n&&n in O?e.setFormat(n):e}function Ds(e,t){e.__lexicalUnmanaged=!0,t&&t.captureSelection!==void 0&&(e.__lexicalCapturedSelection=t.captureSelection)}function Os(e){return!0===e.__lexicalUnmanaged}function ks(e,t=ms()){let n=t.isEditable();e.contentEditable=n?`true`:`false`,n?e.__lexicalEditor=t:delete e.__lexicalEditor}function As(e,t){let n=e;for(;n!=null;){if(!0===n.__lexicalCapturedSelection)return!0;if(os(n)&&n.hasAttribute(`data-lexical-slot`)||Za(n,t)!==void 0)return!1;n=Eo(n)}return!1}function js(e,t){return function(e,t){return Object.prototype.hasOwnProperty.call(e,t)}(e,t)&&e[t]!==Yn[t]}const Ms=new WeakMap,Ns=Symbol(`lexical.synthesizedGetType`);function Ps(e){let t=Ms.get(e);if(t)return t;let n=e.prototype!=null&&M in e.prototype?e.prototype[M]():void 0,r=function(e){if(!(e===Yn||e.prototype instanceof Yn)){let t=`<unknown>`,n=`<unknown>`;try{t=e.getType()}catch{}try{wa.version&&(n=JSON.parse(wa.version))}catch{}d(290,e.name,t,n)}return e===Xi||e===Ji||e===Yn}(e),i=!r&&js(e,`getType`)?e.getType:void 0,a=i&&!(Ns in i)?i.call(e):void 0,o,s=a;if(n)if(a)o=n[a];else{for(let[e,t]of Object.entries(n))s=e,o=t;if(!o)for(let e of Object.getOwnPropertySymbols(n)){let t=n[e];if(t){o=t;break}}}if(!r&&s){if(!js(e,`getType`)){let t=e,n=function(){return this===t?s:Yn.getType.call(this)};n[Ns]=!0,e.getType=n}if(js(e,`clone`)||(e.clone=(t,n)=>{Ea(t);let r=new e;return n!==Da&&r.afterCloneFrom(t),r}),js(e,`importJSON`)||(e.importJSON=o&&o.$importJSON||(t=>new e().updateFromJSON(t))),!js(e,`importDOM`)&&o){let{importDOM:t}=o;t&&(e.importDOM=()=>t)}}let c={klass:e,ownNodeConfig:o,ownNodeType:s};return Ms.set(e,c),c}function*Fs(e){for(let t=e;t&&(t===Yn||Xn(t.prototype));){let e=Ps(t);yield e,t=e.ownNodeConfig&&e.ownNodeConfig.extends||zs(t)}}function Is(e){let t=ms();return Di(),new(t.resolveRegisteredNodeAfterReplacements(t.getRegisteredNode(e))).klass}const Ls=(e,t)=>{let n=e;for(;n!=null&&!$i(n);){if(t(n))return n;n=n.getParent()}return null};function Rs(e,t){let n=[],r=e.__first;for(;r!==null;){let e=t===null?Ja(r):t.get(r);e??d(174),n.push(r),r=e.__next}return n}function zs(e){let t=Object.getPrototypeOf(e);if(typeof t==`function`&&t!==Function.prototype)return t;let n=e.prototype&&Object.getPrototypeOf(e.prototype);return n?n.constructor:null}const Bs=new Map;function Vs(e){return q(e)||Zi(e)}function Hs(e){return q(e)||Zi(e)}function Us(e){let t=e.getLatest();return Hs(t)?t.__slotHost:null}function Ws(e){let t=Us(e);if(t===null)return null;let n=Ja(t);return q(n)||Zi(n)||d(370),n}function Gs(e){let t=Ws(e);if(t===null)return null;let n=e.getLatest().__key;for(let[e,r]of qs(t))if(r===n)return e;return null}function Ks(e){let t=e.getLatest();for(;t!==null;){if(Us(t)!==null)return t;t=t.getParent()}return null}function qs(e){let t=e.getLatest();return Vs(t)&&t.__slots!==null?t.__slots:Bs}function Js(e){return Array.from(qs(e).keys())}function Ys(e,t){let n=qs(e).get(t);return n===void 0?null:Ja(n)}const Xs=[`__proto__`,`constructor`,`prototype`],Zs=Symbol(`slotMapOwner`);function Qs(e){let t=e.__slots;return t!==null&&t[Zs]===e||(t=new Map(t),t[Zs]=e,e.__slots=t),t}const $s=new WeakMap,ec=[];function tc(e){for(let{ownNodeConfig:t}of Fs(e)){let e=t&&t.slots;if(e)return e}return ec}function nc(e){let t=``;for(let n of Js(e)){let r=Ys(e,n);r!==null&&(t+=r.getTextContent())}return t}function rc(e,t,n){let r=n.get(e),i=n.get(t);return r===void 0?i===void 0?e<t?-1:+(e>t):1:i===void 0?-1:r-i}function ic(e){let t=e.__slots;if(t===null||t.size<2)return;let n=function(e){let t=$s.get(e);if(t===void 0){let n=tc(e),r=new Map;for(let t of n)Xs.includes(t)&&d(371,e.name,t),r.has(t)&&d(372,e.name,t),r.set(t,r.size);t=r,$s.set(e,t)}return t}(e.constructor),r=null,i=!0;for(let e of t.keys()){if(r!==null&&rc(r,e,n)>0){i=!1;break}r=e}if(i)return;let a=Array.from(t).sort(([e],[t])=>rc(e,t,n));t.clear();for(let[e,n]of a)t.set(e,n)}function ac(e,t,n){t!==`__proto__`&&t!==`constructor`&&t!==`prototype`||d(373,t);let r=e.getLatest();if(r.__slots!==null&&r.__slots.get(t)===n.getLatest().__key)return r;(!q(n)&&!Zi(n)||n.isInline())&&d(374,n.__key);let i=e.getWritable(),a=Qs(i),o=a.get(t);o!==void 0&&sc(o);let s=n.getWritable(),c=Ws(s);if(c!==null){let e=Gs(s);e!==null&&Qs(c.getWritable()).delete(e),s.__slotHost=null}return Wa(s),s.__slotHost=i.__key,a.set(t,s.__key),ic(i),function(){let e=ms();e._slotsUsed=!0,e._pendingEditorState&&(e._pendingEditorState._slotsUsed=!0)}(),i}function oc(e,t){let n=e.getWritable();if(n.__slots===null)return n;let r=n.__slots.get(t);return r!==void 0&&(sc(r),Qs(n).delete(t)),n}function sc(e){let t=Ja(e);if(t===null)return;let n=t.getWritable();Hs(n)||d(377,e),n.__slotHost=null,n.remove()}const cc={next:`previous`,previous:`next`};var lc=class{origin;constructor(e){this.origin=e}[Symbol.iterator](){return Pc({hasNext:_c,initial:this.getAdjacentCaret(),map:e=>e,step:e=>e.getAdjacentCaret()})}getAdjacentCaret(){return Sc(this.getNodeAtCaret(),this.direction)}getSiblingCaret(){return Sc(this.origin,this.direction)}remove(){let e=this.getNodeAtCaret();return e&&e.remove(),this}replaceOrInsert(e,t){let n=this.getNodeAtCaret();return e.is(this.origin)||e.is(n)||(n===null?this.insert(e):n.replace(e,t)),this}splice(e,t,n=`next`){let r=n===this.direction?t:Array.from(t).reverse(),i=this,a=this.getParentAtCaret(),o=new Map;for(let t=i.getAdjacentCaret();t!==null&&o.size<e;t=t.getAdjacentCaret()){let e=t.origin.getWritable();o.set(e.getKey(),e)}for(let e of r){if(o.size>0){let t=i.getNodeAtCaret();if(t){if(o.delete(t.getKey()),o.delete(e.getKey()),!(t.is(e)||i.origin.is(e))){let n=e.getParent();n&&n.is(a)&&e.remove(),t.replace(e)}}else t===null&&d(263,Array.from(o).join(` `))}else i.insert(e);i=Sc(e,this.direction)}for(let e of o.values())e.remove();return this}},uc=class e extends lc{type=`child`;getLatest(){let e=this.origin.getLatest();return e===this.origin?this:Ec(e,this.direction)}getParentCaret(e=`root`){return Sc(pc(this.getParentAtCaret(),e),this.direction)}getFlipped(){let e=fc(this.direction);return Sc(this.getNodeAtCaret(),e)||Ec(this.origin,e)}getParentAtCaret(){return this.origin}getChildCaret(){return this}isSameNodeCaret(t){return t instanceof e&&this.direction===t.direction&&this.origin.is(t.origin)}isSamePointCaret(e){return this.isSameNodeCaret(e)}};const dc={root:$i,shadowRoot:Io};function fc(e){return cc[e]}function pc(e,t=`root`){return e===null||dc[t](e)?null:Us(e)===null?e:null}var mc=class e extends lc{type=`sibling`;getLatest(){let e=this.origin.getLatest();return e===this.origin?this:Sc(e,this.direction)}getSiblingCaret(){return this}getParentAtCaret(){return this.origin.getParent()}getChildCaret(){return q(this.origin)?Ec(this.origin,this.direction):null}getParentCaret(e=`root`){return Sc(pc(this.getParentAtCaret(),e),this.direction)}getFlipped(){let e=fc(this.direction);return Sc(this.getNodeAtCaret(),e)||Ec(this.origin.getParentOrThrow(),e)}isSamePointCaret(t){return t instanceof e&&this.direction===t.direction&&this.origin.is(t.origin)}isSameNodeCaret(t){return(t instanceof e||t instanceof hc)&&this.direction===t.direction&&this.origin.is(t.origin)}},hc=class e extends lc{type=`text`;offset;constructor(e,t){super(e),this.offset=t}getLatest(){let e=this.origin.getLatest();return e===this.origin?this:Cc(e,this.direction,this.offset)}getParentAtCaret(){return this.origin.getParent()}getChildCaret(){return null}getParentCaret(e=`root`){return Sc(pc(this.getParentAtCaret(),e),this.direction)}getFlipped(){return Cc(this.origin,fc(this.direction),this.offset)}isSamePointCaret(t){return t instanceof e&&this.direction===t.direction&&this.origin.is(t.origin)&&this.offset===t.offset}isSameNodeCaret(t){return(t instanceof mc||t instanceof e)&&this.direction===t.direction&&this.origin.is(t.origin)}getSiblingCaret(){return Sc(this.origin,this.direction)}};function gc(e){return e instanceof hc}function _c(e){return e instanceof mc}function vc(e){return e instanceof uc}const yc={next:class extends hc{direction=`next`;getNodeAtCaret(){return this.origin.getNextSibling()}insert(e){return this.origin.insertAfter(e),this}},previous:class extends hc{direction=`previous`;getNodeAtCaret(){return this.origin.getPreviousSibling()}insert(e){return this.origin.insertBefore(e),this}}},bc={next:class extends mc{direction=`next`;getNodeAtCaret(){return this.origin.getNextSibling()}insert(e){return this.origin.insertAfter(e),this}},previous:class extends mc{direction=`previous`;getNodeAtCaret(){return this.origin.getPreviousSibling()}insert(e){return this.origin.insertBefore(e),this}}},xc={next:class extends uc{direction=`next`;getNodeAtCaret(){return this.origin.getFirstChild()}insert(e){return this.origin.splice(0,0,[e]),this}},previous:class extends uc{direction=`previous`;getNodeAtCaret(){return this.origin.getLastChild()}insert(e){return this.origin.splice(this.origin.getChildrenSize(),0,[e]),this}}};function Sc(e,t){return e?new bc[t](e):null}function Cc(e,t,n){return e?new yc[t](e,wc(e,n)):null}function wc(e,t,n=`error`){let r=e.getTextContentSize(),i=t===`next`?r:t===`previous`?0:t;return(i<0||i>r)&&(n!==`clamp`&&f(284,String(t),String(r),e.getKey()),i=i<0?0:r),i}function Tc(e,t){return new Ac(e,t)}function Ec(e,t){return q(e)?new xc[t](e):null}function Dc(e){return e&&e.getChildCaret()||e}function Oc(e){return e&&Dc(e.getAdjacentCaret())}var kc=class e{type=`node-caret-range`;direction;anchor;focus;constructor(e,t,n){this.anchor=e,this.focus=t,this.direction=n}getLatest(){let t=this.anchor.getLatest(),n=this.focus.getLatest();return t===this.anchor&&n===this.focus?this:new e(t,n,this.direction)}isCollapsed(){return this.anchor.isSamePointCaret(this.focus)}getTextSlices(){let e=e=>{let t=this[e].getLatest();return gc(t)?function(e,t){let{direction:n,origin:r}=e;return Tc(e,wc(r,t===`focus`?fc(n):n)-e.offset)}(t,e):null},t=e(`anchor`),n=e(`focus`);if(t&&n){let{caret:e}=t,{caret:r}=n;if(e.isSameNodeCaret(r))return[Tc(e,r.offset-e.offset),null]}return[t,n]}iterNodeCarets(e=`root`){let t=gc(this.anchor)?this.anchor.getSiblingCaret():this.anchor.getLatest(),n=this.focus.getLatest(),r=gc(n),i=t=>t.isSameNodeCaret(n)?null:Oc(t)||t.getParentCaret(e);return Pc({hasNext:e=>e!==null&&!(r&&n.isSameNodeCaret(e)),initial:t.isSameNodeCaret(n)?null:i(t),map:e=>e,step:i})}[Symbol.iterator](){return this.iterNodeCarets(`root`)}},Ac=class{type=`slice`;caret;distance;constructor(e,t){this.caret=e,this.distance=t}getSliceIndices(){let{distance:e,caret:{offset:t}}=this,n=t+e;return n<t?[n,t]:[t,n]}getTextContent(){let[e,t]=this.getSliceIndices();return this.caret.origin.getTextContent().slice(e,t)}getTextContentSize(){return Math.abs(this.distance)}removeTextSlice(){let{caret:{origin:e,direction:t}}=this,[n,r]=this.getSliceIndices(),i=e.getTextContent();return Cc(e.setTextContent(i.slice(0,n)+i.slice(r)),t,n)}};function jc(e){return Nc(e,Sc(to(),e.direction))}function Mc(e){return Nc(e,e)}function Nc(e,t){return e.direction!==t.direction&&d(265),new kc(e,t,e.direction)}function Pc(e){let{initial:t,hasNext:n,step:r,map:i}=e,a=t;return{[Symbol.iterator](){return this},next(){if(!n(a))return{done:!0,value:void 0};let e={done:!1,value:i(a)};return a=r(a),e}}}function Fc(e,t){let n=zc(e.origin,t.origin);switch(n===null&&d(275,e.origin.getKey(),t.origin.getKey()),n.type){case`same`:{let n=e.type===`text`,r=t.type===`text`;return n&&r?function(e,t){return Math.sign(e-t)}(e.offset,t.offset):e.type===t.type?0:n?-1:r?1:e.type===`child`?-1:1}case`ancestor`:return e.type===`child`?-1:1;case`descendant`:return t.type===`child`?1:-1;case`branch`:return Ic(n)}}function Ic(e){let{a:t,b:n}=e,r=t.__key,i=n.__key,a=t,o=n;for(;a&&o;a=a.getNextSibling(),o=o.getNextSibling()){if(a.__key===i)return-1;if(o.__key===r)return 1}return a===null?1:-1}function Lc(e,t){return t.is(e)}function Rc(e){return q(e)?[e.getLatest(),null]:[e.getParent(),e.getLatest()]}function zc(e,t){if(e.is(t))return{commonAncestor:e,type:`same`};let n=new Map;for(let[t,r]=Rc(e);t;r=t,t=t.getParent())n.set(t,r);for(let[r,i]=Rc(t);r;i=r,r=r.getParent()){let a=n.get(r);if(a!==void 0)return a===null?(Lc(e,r)||d(276),{commonAncestor:r,type:`ancestor`}):i===null?(Lc(t,r)||d(277),{commonAncestor:r,type:`descendant`}):((q(a)||Lc(e,a))&&(q(i)||Lc(t,i))&&r.is(a.getParent())&&r.is(i.getParent())||d(278),{a,b:i,commonAncestor:r,type:`branch`})}return null}function Bc(e,t){let{type:n,key:r,offset:i}=e,a=Bo(e.key);return n===`text`?(W(a)||d(266,a.getType(),r),Cc(a,t,i)):(q(a)||d(267,a.getType(),r),$c(a,e.offset,t))}function Vc(e,t){let{origin:n,direction:r}=t,i=r===`next`;gc(t)?e.set(n.getKey(),t.offset,`text`):_c(t)?W(n)?e.set(n.getKey(),wc(n,r),`text`):e.set(n.getParentOrThrow().getKey(),n.getIndexWithinParent()+ +!!i,`element`):(vc(t)&&q(n)||d(268),e.set(n.getKey(),i?0:n.getChildrenSize(),`element`))}function Hc(e){let t=K(),n=G(t)?t:$r();return Uc(n,e),no(n),n}function Uc(e,t){Vc(e.anchor,t.anchor),Vc(e.focus,t.focus)}function Wc(e){let{anchor:t,focus:n}=e,r=Bc(t,`next`),i=Bc(n,`next`),a=Fc(r,i)<=0?`next`:`previous`;return Nc(Zc(r,a),Zc(i,a))}function Gc(e){let{direction:t,origin:n}=e,r=Sc(n,fc(t)).getNodeAtCaret();return r?Sc(r,t):Ec(n.getParentOrThrow(),t)}function Kc(e,t=`root`){let n=[e];for(let r=vc(e)?e.getParentCaret(t):e.getSiblingCaret();r!==null;r=r.getParentCaret(t))n.push(Gc(r));return n}function qc(e){return!!e&&e.origin.isAttached()}function Jc(e,t=`removeEmptySlices`){if(e.isCollapsed())return e;let n=`root`,r=`next`,i=t,a=Qc(e,r),o=Kc(a.anchor,n),s=Kc(a.focus.getFlipped(),n),c=new Set,l=[];for(let e of a.iterNodeCarets(n))if(vc(e))c.add(e.origin.getKey());else if(_c(e)){let{origin:t}=e;q(t)&&!c.has(t.getKey())||l.push(t)}let u=new Set;for(let e of l){let t=e.getParent();t===null||c.has(t.getKey())||u.add(t),Wa(e)}for(let e of u)!e.canBeEmpty()&&!Io(e)&&e.isEmpty()&&e.isAttached()&&e.remove();for(let e of a.getTextSlices()){if(!e)continue;let{origin:t}=e.caret,n=t.getTextContentSize(),a=Gc(Sc(t,r)),c=t.getMode();if(Math.abs(e.distance)===n&&i===`removeEmptySlices`||c===`token`&&e.distance!==0)a.remove();else if(e.distance!==0){i=`removeEmptySlices`;let t=e.removeTextSlice(),n=e.caret.origin;if(c===`segmented`){let e=t.origin,n=yr(e.getTextContent()).setStyle(e.getStyle()).setFormat(e.getFormat());a.replaceOrInsert(n),t=Cc(n,r,t.offset)}n.is(o[0].origin)&&(o[0]=t),n.is(s[0].origin)&&(s[0]=t.getFlipped())}}let f,p;for(let e of o)if(qc(e)){f=Yc(e);break}for(let e of s)if(qc(e)){p=Yc(e);break}let m=function(e,t,n){if(!e||!t)return null;let r=e.getParentAtCaret(),i=t.getParentAtCaret();if(!r||!i)return null;let a=r.getParents().reverse();a.push(r);let o=i.getParents().reverse();o.push(i);let s=Math.min(a.length,o.length),c;for(c=0;c<s&&a[c]===o[c];c++);let l=(e,t)=>{let n;for(let r=c;r<e.length;r++){let i=e[r];if(Io(i))return;!n&&t(i)&&(n=i)}return n},u=l(a,ps),d=u&&l(o,e=>n.has(e.getKey())&&ps(e));return d&&Js(d).length>0?null:u&&d?[u,d]:null}(f,p,c);if(m){let[e,t]=m;Ec(e,`previous`).splice(0,t.getChildren());let n=t.getParent();for(t.remove(!0);n&&n.isEmpty();){let e=n;n=n.getParent(),e.remove(!0)}}else if(p){let e=function(e){if(vc(e)){let t=e.origin;if(ps(t))return t}else{let t=e.getParentAtCaret();if(t&&ps(t))return t}return null}(p),t=e&&e.getParent(),n=e&&e.getParents().findLast(Fo);if(e&&t&&!$i(t)&&e.isEmpty()&&c.has(e.getKey())&&Js(e).length===0&&(!n||c.has(n.getKey()))){e.remove(!0);let n=t;for(;n&&!$i(n)&&n.isEmpty();){let e=n.getParent();if(e&&$i(e)&&e.getChildrenSize()<=1)break;let t=n;n=e,t.remove(!0)}}}let h=[f,p,...o,...s].find(qc);if(h)return Mc(Zc(Yc(h),e.direction));d(269,JSON.stringify(o.map(e=>e.origin.__key)))}function Yc(e){let t=function(e){let t=e;for(;vc(t);){let e=Oc(t);if(!vc(e))break;t=e}return t}(e.getLatest()),{direction:n}=t;if(W(t.origin))return gc(t)?t:Cc(t.origin,n,n);let r=t.getAdjacentCaret();return _c(r)&&W(r.origin)?Cc(r.origin,n,fc(n)):t}function Xc(e){return gc(e)&&e.offset!==wc(e.origin,e.direction)}function Zc(e,t){return e.direction===t?e:e.getFlipped()}function Qc(e,t){return e.direction===t?e:Nc(Zc(e.focus,t),Zc(e.anchor,t))}function $c(e,t,n){let r=Ec(e,`next`);for(let e=0;e<t;e++){let e=r.getAdjacentCaret();if(e===null)break;r=e}return Zc(r,n)}function el(e){let{origin:t,offset:n,direction:r}=e;if(n===wc(t,r))return e.getSiblingCaret();if(n===wc(t,fc(r)))return Gc(e.getSiblingCaret());let[i]=t.splitText(n);return W(i)||d(281),Zc(Sc(i,`next`),r)}function tl(e,t){return!0}function nl(e,{$copyElementNode:t=Lo,$splitTextPointCaretNext:n=el,rootMode:r=`shadowRoot`,$shouldSplit:i=tl,removeEmptyDestination:a=!1}={}){if(gc(e))return n(e);let o=e.getParentCaret(r);if(o){let{origin:n}=o;if(vc(e)){let e=Gc(o);if(a&&n.isEmpty())return n.remove(),e;if(!n.canBeEmpty()||!i(n,`first`))return e}let r=function(e){let t=[];for(let n=e.getAdjacentCaret();n;n=n.getAdjacentCaret())t.push(n.origin);return t}(e);(r.length>0||!a&&n.canBeEmpty()&&i(n,`last`))&&o.insert(t(n).splice(0,0,r))}return o}function rl(e,t,n){let r=Zc(t,`next`);gc(r)&&(r.offset===0?r=Sc(r.origin,`previous`).getFlipped():r.offset===r.origin.getTextContentSize()&&(r=Sc(r.origin,`next`))),r.origin.is(e)&&(_c(r)||d(342,e.getKey(),e.getType()),r=Gc(r)),(e.is(r.getNodeAtCaret())||e.is(r.getFlipped().getNodeAtCaret()))&&e.remove(!0);for(let e=r;e;e=nl(e,n))r=e;return gc(r)&&d(283),r.insert(e.isInline()?ha().append(e):e),Zc(Sc(e.getLatest(),`next`),t.direction)}function il(e){return e}function al(e){return e}function ol(e,t){if(!t||e===t)return e;for(let n in t)if(e[n]!==t[n])return{...e,...t};return e}function sl(...e){let t=[];for(let n of e)if(n&&typeof n==`string`)for(let[e]of n.matchAll(/\S+/g))t.push(e);return t}function cl(e,...t){let n=sl(...t);n.length>0&&e.classList.add(...n)}function ll(...e){return()=>{for(let t=e.length-1;t>=0;t--)e[t]();e.length=0}}function ul(e){let t=ms().getElementByKey(e.getKey());if(t===null)return null;let n=t.ownerDocument.defaultView;return n===null?null:n.getComputedStyle(t)}function dl(e){return ul($i(e)?e:e.getParentOrThrow())}function fl(e,t,n=`self`){let r=e.getStartEndPoints();if(t.isSelected(e)&&!Ra(t)&&r!==null){let[i,a]=r,o=e.isBackward(),s=i.getNode(),c=a.getNode(),l=t.is(s),u=t.is(c);if(l||u){let[r,i]=Lr(e),a=s.is(c),l=t.is(o?c:s),u=t.is(o?s:c),d,f=0;a?(f=r>i?i:r,d=r>i?r:i):l?(f=o?i:r,d=void 0):u&&(f=0,d=o?r:i);let p=t.__text.slice(f,d);p!==t.__text&&(n===`clone`&&(t=Cs(t)),t.__text=p)}}return t}function pl(e){let t=ml(e);return t!==null&&t.writingMode===`vertical-rl`}function ml(e){let t=e.anchor.getNode();return q(t)?ul(t):dl(t)}function hl(e,t){let n=pl(e)?!t:t;_l(e)&&(n=!n);let r=Bc(e.focus,n?`previous`:`next`);if(Xc(r))return!1;if(gc(r)&&!Cr(r.origin)&&r.origin.isUnmergeable()){let e=r.getNodeAtCaret();if(W(e)&&!Cr(e))return!0}for(let e of jc(r)){if(vc(e))return!e.origin.isInline();if(!q(e.origin)){if(Zi(e.origin))return!0;break}}return!1}function gl(e,t,n,r){e.modify(t?`extend`:`move`,n,r)}function _l(e){let t=ml(e);return t!==null&&t.direction===`rtl`}function vl(e,t,n){let r=_l(e),i;i=pl(e)||r?!n:n,gl(e,t,i,`character`)}function yl(e,t){return e!==null&&Object.getPrototypeOf(e).constructor.name===t.name}const bl=Symbol.for(`preact-signals`);function xl(){if(El>1)return void El--;let e,t=!1;for(function(){let e=Tl;for(Tl=void 0;e!==void 0;)e.S.v===e.v&&(e.S.i=e.i),e=e.o}();Cl!==void 0;){let n=Cl;for(Cl=void 0,Dl++;n!==void 0;){let r=n.u;if(n.u=void 0,n.f&=-3,!(8&n.f)&&jl(n))try{n.c()}catch(n){t||=(e=n,!0)}n=r}}if(Dl=0,El--,t)throw e}let Sl,Cl;function wl(e){let t=Sl;Sl=void 0;try{return e()}finally{Sl=t}}let Tl,El=0,Dl=0,Ol=0;function kl(e){if(Sl===void 0)return;let t=e.n;return t===void 0||t.t!==Sl?(t={i:0,S:e,p:Sl.s,n:void 0,t:Sl,e:void 0,x:void 0,r:t},Sl.s!==void 0&&(Sl.s.n=t),Sl.s=t,e.n=t,32&Sl.f&&e.S(t),t):t.i===-1?(t.i=0,t.n!==void 0&&(t.n.p=t.p,t.p!==void 0&&(t.p.n=t.n),t.p=Sl.s,t.n=void 0,Sl.s.n=t,Sl.s=t),t):void 0}function Al(e,t){this.v=e,this.i=0,this.n=void 0,this.t=void 0,this.l=0,this.W=t?.watched,this.Z=t?.unwatched,this.name=t?.name}function jl(e){for(let t=e.s;t!==void 0;t=t.n)if(t.S.i!==t.i||!t.S.h()||t.S.i!==t.i)return!0;return!1}function Ml(e){for(let t=e.s;t!==void 0;t=t.n){let n=t.S.n;if(n!==void 0&&(t.r=n),t.S.n=t,t.i=-1,t.n===void 0){e.s=t;break}}}function Nl(e){let t,n=e.s;for(;n!==void 0;){let e=n.p;n.i===-1?(n.S.U(n),e!==void 0&&(e.n=n.n),n.n!==void 0&&(n.n.p=e)):t=n,n.S.n=n.r,n.r!==void 0&&(n.r=void 0),n=e}e.s=t}function Pl(e,t){Al.call(this,void 0),this.x=e,this.s=void 0,this.g=Ol-1,this.f=4,this.W=t?.watched,this.Z=t?.unwatched,this.name=t?.name}function Fl(e){let t=e.m;if(e.m=void 0,typeof t==`function`){El++;let n=Sl;Sl=void 0;try{t()}catch(t){throw e.f&=-2,e.f|=8,Il(e),t}finally{Sl=n,xl()}}}function Il(e){for(let t=e.s;t!==void 0;t=t.n)t.S.U(t);e.x=void 0,e.s=void 0,Fl(e)}function Ll(e){if(Sl!==this)throw Error(`Out-of-order effect`);Nl(this),Sl=e,this.f&=-2,8&this.f&&Il(this),xl()}function Rl(e,t){this.x=e,this.m=void 0,this.s=void 0,this.u=void 0,this.f=32,this.name=t?.name}function zl(e,t){let n=new Rl(e,t);try{n.c()}catch(e){throw n.d(),e}let r=n.d.bind(n);return r[Symbol.dispose]=r,r}Al.prototype.brand=bl,Al.prototype.h=function(){return!0},Al.prototype.S=function(e){let t=this.t;t!==e&&e.e===void 0&&(e.x=t,this.t=e,t===void 0?wl(()=>{var e;(e=this.W)==null||e.call(this)}):t.e=e)},Al.prototype.U=function(e){if(this.t!==void 0){let t=e.e,n=e.x;t!==void 0&&(t.x=n,e.e=void 0),n!==void 0&&(n.e=t,e.x=void 0),e===this.t&&(this.t=n,n===void 0&&wl(()=>{var e;(e=this.Z)==null||e.call(this)}))}},Al.prototype.subscribe=function(e){return zl(()=>{let t=this.value,n=Sl;Sl=void 0;try{e(t)}finally{Sl=n}},{name:`sub`})},Al.prototype.valueOf=function(){return this.value},Al.prototype.toString=function(){return this.value+``},Al.prototype.toJSON=function(){return this.value},Al.prototype.peek=function(){let e=Sl;Sl=void 0;try{return this.value}finally{Sl=e}},Object.defineProperty(Al.prototype,"value",{get(){let e=kl(this);return e!==void 0&&(e.i=this.i),this.v},set(e){if(e!==this.v){if(Dl>100)throw Error(`Cycle detected`);(function(e){El!==0&&Dl===0&&e.l!==0&&(e.l=0,Tl={S:e,v:e.v,i:e.i,o:Tl})})(this),this.v=e,this.i++,Ol++,El++;try{for(let e=this.t;e!==void 0;e=e.x)e.t.N()}finally{xl()}}}}),Pl.prototype=new Al,Pl.prototype.h=function(){if(this.f&=-3,1&this.f)return!1;if((36&this.f)==32||(this.f&=-5,this.g===Ol))return!0;if(this.g=Ol,this.f|=1,this.i>0&&!jl(this))return this.f&=-2,!0;let e=Sl;try{Ml(this),Sl=this;let e=this.x();(16&this.f||this.v!==e||this.i===0)&&(this.v=e,this.f&=-17,this.i++)}catch(e){this.v=e,this.f|=16,this.i++}return Sl=e,Nl(this),this.f&=-2,!0},Pl.prototype.S=function(e){if(this.t===void 0){this.f|=36;for(let e=this.s;e!==void 0;e=e.n)e.S.S(e)}Al.prototype.S.call(this,e)},Pl.prototype.U=function(e){if(this.t!==void 0&&(Al.prototype.U.call(this,e),this.t===void 0)){this.f&=-33;for(let e=this.s;e!==void 0;e=e.n)e.S.U(e)}},Pl.prototype.N=function(){if(!(2&this.f)){this.f|=6;for(let e=this.t;e!==void 0;e=e.x)e.t.N()}},Object.defineProperty(Pl.prototype,"value",{get(){if(1&this.f)throw Error(`Cycle detected`);let e=kl(this);if(this.h(),e!==void 0&&(e.i=this.i),16&this.f)throw this.v;return this.v}}),Rl.prototype.c=function(){let e=this.S();try{if(8&this.f||this.x===void 0)return;let e=this.x();typeof e==`function`&&(this.m=e)}finally{e()}},Rl.prototype.S=function(){if(1&this.f)throw Error(`Cycle detected`);this.f|=1,this.f&=-9,Fl(this),Ml(this),El++;let e=Sl;return Sl=this,Ll.bind(this,e)},Rl.prototype.N=function(){2&this.f||(this.f|=2,this.u=Cl,Cl=this)},Rl.prototype.d=function(){this.f|=8,1&this.f||Il(this)},Rl.prototype.dispose=function(){this.d()};function Bl(e){return(typeof e.nodes==`function`?e.nodes():e.nodes)||[]}function Vl(e,...t){let n=new URL(`https://lexical.dev/docs/error`),r=new URLSearchParams;r.append(`code`,e);for(let e of t)r.append(`v`,e);throw n.search=r.toString(),Error(`Minified Lexical error #${e}; visit ${n.toString()} for the full message or use the non-minified dev environment for full errors and additional helpful warnings.`)}let Hl;try{Hl=`0.49.0+prod.esm`}catch{}const Ul=Hl??`"<unknown>+source"`,Wl=new Set([`__proto__`,`constructor`,`prototype`]);function Gl(e,t){if(e&&t&&!Array.isArray(t)&&typeof e==`object`&&typeof t==`object`){let n=e,r=t;for(let e in r)!Wl.has(e)&&Object.prototype.hasOwnProperty.call(r,e)&&(n[e]=Gl(n[e],r[e]));return e}return t}function Kl(e){return e.id===0}function ql(e){return e.id===2}function Jl(e){return function(e){return e.id===1}(e)||Vl(305,String(e.id),`1`),Object.assign(e,{id:2})}const Yl=new Set;var Xl=class{builder;configs;_dependency;_peerNameSet;extension;state;_signal;constructor(e,t){this.builder=e,this.extension=t,this.configs=new Set,this.state={id:0}}mergeConfigs(){let e=this.extension.config||{},t=this.extension.mergeConfig?this.extension.mergeConfig.bind(this.extension):ol;for(let n of this.configs)e=t(e,n);return e}init(e){let t=this.state;ql(t)||Vl(306,String(t.id));let n={getDependency:this.getInitDependency.bind(this),getDirectDependentNames:this.getDirectDependentNames.bind(this),getPeer:this.getInitPeer.bind(this),getPeerNameSet:this.getPeerNameSet.bind(this)},r={...n,getDependency:this.getDependency.bind(this),getInitResult:this.getInitResult.bind(this),getPeer:this.getPeer.bind(this)},i=function(e,t,n){return Object.assign(e,{config:t,id:3,registerState:n})}(t,this.mergeConfigs(),n),a;this.state=i,this.extension.init&&(a=this.extension.init(e,i.config,n)),this.state=function(e,t,n){return Object.assign(e,{id:4,initResult:t,registerState:n})}(i,a,r)}build(e){let t=this.state,n;t.id!==4&&Vl(307,String(t.id),`5`),this.extension.build&&(n=this.extension.build(e,t.config,t.registerState));let r={...t.registerState,getOutput:()=>n,getSignal:this.getSignal.bind(this)};this.state=function(e,t,n){return Object.assign(e,{id:5,output:t,registerState:n})}(t,n,r)}register(e,t){this._signal=t;let n=this.state;n.id!==5&&Vl(308,String(n.id),`5`);let r=this.extension.register&&this.extension.register(e,n.config,n.registerState);return this.state=function(e){return Object.assign(e,{id:6})}(n),()=>{let e=this.state;e.id!==7&&Vl(309,String(n.id),`7`),this.state=function(e){return Object.assign(e,{id:5})}(e),r&&r()}}afterRegistration(e){let t=this.state,n;return t.id!==6&&Vl(310,String(t.id),`6`),this.extension.afterRegistration&&(n=this.extension.afterRegistration(e,t.config,t.registerState)),this.state=function(e){return Object.assign(e,{id:7})}(t),n}getSignal(){return this._signal===void 0&&Vl(311),this._signal}getInitResult(){this.extension.init===void 0&&Vl(312,this.extension.name);let e=this.state;return function(e){return e.id>=4}(e)||Vl(313,String(e.id),`4`),e.initResult}getInitPeer(e){let t=this.builder.extensionNameMap.get(e);return t?t.getExtensionInitDependency():void 0}getExtensionInitDependency(){let e=this.state;return function(e){return e.id>=3}(e)||Vl(314,String(e.id),`3`),{config:e.config}}getPeer(e){let t=this.builder.extensionNameMap.get(e);return t?t.getExtensionDependency():void 0}getInitDependency(e){let t=this.builder.getExtensionRep(e);return t===void 0&&Vl(315,this.extension.name,e.name),t.getExtensionInitDependency()}getDependency(e){let t=this.builder.getExtensionRep(e);return t===void 0&&Vl(315,this.extension.name,e.name),t.getExtensionDependency()}getState(){let e=this.state;return function(e){return e.id>=7}(e)||Vl(316,String(e.id),`7`),e}getDirectDependentNames(){return this.builder.incomingEdges.get(this.extension.name)||Yl}getPeerNameSet(){let e=this._peerNameSet;return e||(e=new Set((this.extension.peerDependencies||[]).map(([e])=>e)),this._peerNameSet=e),e}getExtensionDependency(){if(!this._dependency){let e=this.state;(function(e){return e.id>=5})(e)||Vl(317,this.extension.name),this._dependency={config:e.config,init:e.initResult,output:e.output}}return this._dependency}};const Zl={tag:Zn};function Ql(){let e=to();e.isEmpty()&&e.append(ha())}const $l=il({config:al({setOptions:Zl,updateOptions:Zl}),init:({$initialEditorState:e=Ql})=>({$initialEditorState:e,initialized:!1}),afterRegistration(e,{updateOptions:t,setOptions:n},r){let i=r.getInitResult();if(!i.initialized){i.initialized=!0;let{$initialEditorState:r}=i;if(ra(r))e.setEditorState(r,n);else if(typeof r==`function`)e.update(()=>{r(e)},t);else if(r&&(typeof r==`string`||typeof r==`object`)){let t=e.parseEditorState(r);e.setEditorState(t,n)}}return()=>{}},name:`@lexical/extension/InitialState`,nodes:[Qi,ur,oa,xr,pa]}),eu=Symbol.for(`@lexical/extension/LexicalBuilder`);function tu(){}function nu(e){throw e}function ru(e){return Array.isArray(e)?e:[e]}const iu=Ul;var au=class e{roots;extensionNameMap;outgoingConfigEdges;incomingEdges;conflicts;_sortedExtensionReps;PACKAGE_VERSION;constructor(e){this.outgoingConfigEdges=new Map,this.incomingEdges=new Map,this.extensionNameMap=new Map,this.conflicts=new Map,this.PACKAGE_VERSION=iu,this.roots=e;for(let t of e)this.addExtension(t)}static fromExtensions(t){let n=[ru($l)];for(let e of t)n.push(ru(e));return new e(n)}static maybeFromEditor(t){let n=t[eu];return n&&(n.PACKAGE_VERSION!==iu&&Vl(292,n.PACKAGE_VERSION,iu),n instanceof e||Vl(293)),n}static fromEditor(t){let n=e.maybeFromEditor(t);return n===void 0&&Vl(294),n}constructEditor(){let{$initialEditorState:e,onError:t,onWarn:n,...r}=this.buildCreateEditorArgs(),i=Object.assign(xa({...r,...t?{onError:e=>{t(e,i)}}:{},...n?{onWarn:e=>{n(e,i)}}:{}}),{[eu]:this});for(let e of this.sortedExtensionReps())e.build(i);return i}buildEditor(){let e=tu;function t(){try{e()}finally{e=tu}}let n=Object.assign(this.constructEditor(),{dispose:t,[Symbol.dispose]:t});return e=ll(this.registerEditor(n),()=>n.setRootElement(null)),n}hasExtensionByName(e){return this.extensionNameMap.has(e)}getExtensionRep(e){let t=this.extensionNameMap.get(e.name);if(t)return t.extension!==e&&Vl(295,e.name),t}addEdge(e,t,n){let r=this.outgoingConfigEdges.get(e);r?r.set(t,n):this.outgoingConfigEdges.set(e,new Map([[t,n]]));let i=this.incomingEdges.get(t);i?i.add(e):this.incomingEdges.set(t,new Set([e]))}addExtension(e){this._sortedExtensionReps!==void 0&&Vl(296);let[t]=ru(e);typeof t.name!=`string`&&Vl(297,typeof t.name);let n=this.extensionNameMap.get(t.name);if(n!==void 0&&n.extension!==t&&Vl(298,t.name),!n){n=new Xl(this,t),this.extensionNameMap.set(t.name,n);let e=this.conflicts.get(t.name);typeof e==`string`&&Vl(299,t.name,e);for(let e of t.conflictsWith||[])this.extensionNameMap.has(e)&&Vl(299,t.name,e),this.conflicts.set(e,t.name);for(let e of t.dependencies||[]){let n=ru(e);this.addEdge(t.name,n[0].name,n.slice(1)),this.addExtension(n)}for(let[e,n]of t.peerDependencies||[])this.addEdge(t.name,e,n?[n]:[])}}sortedExtensionReps(){if(this._sortedExtensionReps)return this._sortedExtensionReps;let e=[],t=(n,r)=>{let i=n.state;if(ql(i))return;let a=n.extension.name;var o;Kl(i)||Vl(300,a,r||`[unknown]`),Kl(o=i)||Vl(304,String(o.id),`0`),i=Object.assign(o,{id:1}),n.state=i;let s=this.outgoingConfigEdges.get(a);if(s)for(let e of s.keys()){let n=this.extensionNameMap.get(e);n&&t(n,a)}i=Jl(i),n.state=i,e.push(n)};for(let e of this.extensionNameMap.values())Kl(e.state)&&t(e);for(let t of e)for(let[e,n]of this.outgoingConfigEdges.get(t.extension.name)||[])if(n.length>0){let t=this.extensionNameMap.get(e);if(t)for(let e of n)t.configs.add(e)}for(let[e,...t]of this.roots)if(t.length>0){let n=this.extensionNameMap.get(e.name);n===void 0&&Vl(301,e.name);for(let e of t)n.configs.add(e)}return this._sortedExtensionReps=e,this._sortedExtensionReps}registerEditor(e){let t=this.sortedExtensionReps(),n=new AbortController,r=[()=>n.abort()],i=n.signal;for(let n of t){let t=n.register(e,i);t&&r.push(t)}for(let n of t){let t=n.afterRegistration(e);t&&r.push(t)}return ll(...r)}buildCreateEditorArgs(){let e={},t=new Set,n=new Map,r=new Map,i={},a={},o=this.sortedExtensionReps();for(let s of o){let{extension:o}=s;if(o.onError!==void 0&&(e.onError=o.onError),o.onWarn!==void 0&&(e.onWarn=o.onWarn),o.disableEvents!==void 0&&(e.disableEvents=o.disableEvents),o.parentEditor!==void 0&&(e.parentEditor=o.parentEditor),o.editable!==void 0&&(e.editable=o.editable),o.namespace!==void 0&&(e.namespace=o.namespace),o.$initialEditorState!==void 0&&(e.$initialEditorState=o.$initialEditorState),o.nodes)for(let e of Bl(o)){if(typeof e!=`function`){let t=n.get(e.replace);t&&Vl(302,o.name,e.replace.name,t.extension.name),n.set(e.replace,s)}t.add(e)}if(o.html){if(o.html.export)for(let[e,t]of o.html.export.entries())r.set(e,t);o.html.import&&Object.assign(i,o.html.import)}o.theme&&Gl(a,o.theme)}Object.keys(a).length>0&&(e.theme=a),t.size&&(e.nodes=[...t]);let s=Object.keys(i).length>0,c=r.size>0;(s||c)&&(e.html={},s&&(e.html.import=i),c&&(e.html.export=r));for(let t of o)t.init(e);return e.onError||=nu,e}};function ou(e,t){let n=au.maybeFromEditor(e);if(!n)return;let r=n.extensionNameMap.get(t);return r?r.getExtensionDependency():void 0}var su=class extends Xi{$config(){return this.config(`horizontalrule`,{importDOM:{hr:()=>({conversion:cu,priority:0})}})}exportDOM(){return{element:Xo().createElement(`hr`)}}createDOM(e){let t=Xo().createElement(`hr`);return cl(t,e.theme.hr),t}getTextContent(){return`
`}isInline(){return!1}updateDOM(){return!1}};function cu(){return{node:lu()}}function lu(){return Is(su)}new Set([Qn,`skip-scroll-into-view`]),Date.now;function uu(e,...t){let n=new URL(`https://lexical.dev/docs/error`),r=new URLSearchParams;r.append(`code`,e);for(let e of t)r.append(`v`,e);throw n.search=r.toString(),Error(`Minified Lexical error #${e}; visit ${n.toString()} for the full message or use the non-minified dev environment for full errors and additional helpful warnings.`)}let du;function fu(e,t){let{key:n}=t;return e&&n in e?e[n]:t.defaultValue}function pu(e){return du&&du.editor===e?du:void 0}function mu(e,t){let n=pu(t);return n&&n[e]}function hu(e,t){if(`cfg`in t){let{cfg:n,updater:r}=t;return[n,r(fu(e,n))]}return t}function gu(e,t){let n=t;for(let r of e){let[e,i]=hu(n,r),a=e.key;if(n===t&&fu(n,e)===i)continue;let o=n===t||n===void 0?_u(t):n;o[a]=i,n=o}return n}function _u(e){return Object.create(e||null)}function vu(e,t){return[e,t]}function yu(e,t,n,r=ms()){let i=du,a=pu(r);try{return du={...a,editor:r,[e]:t},n()}finally{du=i}}function bu(e,t=()=>{}){return(n,r=ms())=>i=>{let a=pu(r),o=a&&a[e],s=gu(n,o||t(r));return s&&s!==o?yu(e,s,i,r):i()}}function xu(e,t,n,r){return Object.assign(ve(Symbol(t),{isEqual:r,parse:n}),{[e]:!0})}const Su=`@lexical/html/DOM`,Cu=Symbol.for(`@lexical/html/DOMExportContext`),wu=Symbol.for(`@lexical/html/DOMImportContext`);function Tu(e,t,n){return xu(Cu,e,t,n)}const Eu=Tu(`isExport`,Boolean);function Du(e){let t=ou(e,Su);return t?t.output.defaults:void 0}function Ou(e){let t=ou(e,Su);return t?t.output.runtime:void 0}function ku(e=ms()){let t=Ou(e);return t?t.getSessionConfig():hs(e)}const Au=bu(Cu,Du);new Map([[Qi,()=>{let e=Xo().createElement(`div`);return e.role=`textbox`,{element:e}}]]);const ju=Symbol.for(`@lexical/html/SelectorImpl`);function Mu(e,t){let n={kind:`element`,predicate:(r=t,r.length===0?os:r.length===1?r[0]:(e,t)=>{for(let n of r)if(!n(e,t))return!1;return!0}),tags:e};var r;let i=n=>Mu(e,[...t,n]);return{[ju]:n,attr:(e,t,n)=>i(Fu(e,t,n)),classAll:(...e)=>i(Pu(e)),classAny:(...e)=>i(function(e){let t=Nu(e);return t.length===0?()=>!1:e=>{if(!os(e))return!1;let n=e.classList;for(let e of t)if(n.contains(e))return!0;return!1}}(e)),styleAny:(e,t,n)=>i(function(e,t,n){if(typeof t==`string`)return n=>os(n)&&n.style.getPropertyValue(e)===t;if(t instanceof RegExp){let r=n&&n.capture,i=t;return(t,n)=>{if(!os(t))return!1;let a=t.style.getPropertyValue(e);if(!a)return!1;let o=a.match(i);return o!==null&&(r!==void 0&&(n[r]=o),!0)}}uu(362,JSON.stringify(e))}(e,t,n))}}function Nu(e){let t=[];for(let n of e)n&&t.push(n);return t}function Pu(e){let t=Nu(e);return t.length===0?()=>!0:e=>{if(!os(e))return!1;let n=e.classList;for(let e of t)if(!n.contains(e))return!1;return!0}}function Fu(e,t,n){if(!0===t)return t=>os(t)&&t.hasAttribute(e);if(typeof t==`string`)return n=>os(n)&&n.getAttribute(e)===t;if(t instanceof RegExp){let r=n&&n.capture,i=t;return(t,n)=>{if(!os(t))return!1;let a=t.getAttribute(e);if(a==null)return!1;let o=a.match(i);return o!==null&&(r!==void 0&&(n[r]=o),!0)}}uu(361,JSON.stringify(e))}const Iu={kind:`text`,predicate:za,tags:new Set},Lu={[ju]:Iu},Ru={kind:`comment`,predicate:e=>e.nodeType===8,tags:new Set},zu={[ju]:Ru},Bu={any:()=>Mu(new Set,[]),comment:()=>zu,tag(...e){e.length>0||uu(363);let t=new Set;for(let n of e)t.add(n.toUpperCase());return Mu(t,[])},text:()=>Lu};function Vu(e){let t=ou(e,`@lexical/html/DOMImport`);return t?t.output.defaults:void 0}function Hu(e,t=ms()){return fu(function(e){return mu(wu,e)||Vu(e)}(t),e)}const Uu=bu(wu,Vu),Wu=Bu;new Set([`center`,`end`,`justify`,`left`,`right`,`start`]),new Set([`font-weight`,`font-style`,`text-decoration`,`vertical-align`]),Wu.tag(`b`,`strong`,`em`,`i`,`code`,`mark`,`s`,`sub`,`sup`,`u`,`span`),Wu.text(),Wu.tag(`script`,`style`),Wu.tag(`br`),Wu.tag(`p`),Wu.tag(`hr`),Wu.any();function Gu(e,t){return za(t)?e.textIndices:t.nodeType===8?e.commentIndices:os(t)?e.byTag.get(t.nodeName)||e.wildcardIndices:Ku}const Ku=Object.freeze([]),qu=Object.freeze({});function Ju(e,t){return{$importChildren:(t,n)=>function(e,t,n){let r=n&&n.rules?n.rules.dispatch:void 0;r&&e.overlays.push(r);try{let r=()=>Yu(e,t,n);return n&&n.context?Uu(n.context,e.editor)(r):r()}finally{r&&e.overlays.pop()}}(e,t,n),$importOne:(t,n)=>Xu(e,t,n),captures:t,get:t=>Hu(t,e.editor),session:e.session}}function Yu(e,t,n){let r=n&&n.$onChild,i=[];for(let n of Array.from(t.childNodes)){let t=Xu(e,n,void 0);for(let e of t){let t=r?r(e):e;t!=null&&i.push(t)}}let a=n&&n.$after?n.$after(i):i,o=n&&n.schema;return o?function(e,t,n,r){let i=[],a=null,o=()=>{if(a===null)return;let t=a;if(a=null,e.$packageRun){let a=e.$packageRun(t,n,r);if(a.length>0){for(let e of a)i.push(e);return}}if(e.onReject===`hoist`)for(let e of t)i.push(e)};for(let r of t)e.$accepts(r,n)?(o(),i.push(r)):(a===null&&(a=[]),a.push(r));return o(),e.$finalize?e.$finalize(i,n):i}(o,a,null,t):a}function Xu(e,t,n){let r=()=>function(e,t){let n=function(e,t){let n=[];for(let r=e.overlays.length-1;r>=0;r--){let i=e.overlays[r],a=Gu(i,t);a.length>0&&n.push({dispatch:i,indices:a})}let r=Gu(e.dispatch,t);return r.length>0&&n.push({dispatch:e.dispatch,indices:r}),n}(e,t);if(n.length===0)return Zu(e,t);let r=0,i=0,a=()=>{for(;r<n.length;){let{dispatch:o,indices:s}=n[r];for(;i<s.length;){let n=s[i++],r=o.rules[n],c={};if(r.predicate(t,c)){let n=Ju(e,Object.keys(c).length===0?qu:c);try{return r.$import(n,t,a)}catch(e){throw e}}}r++,i=0}return Zu(e,t)};return a()}(e,t);return n&&n.context?Uu(n.context,e.editor)(r):r()}function Zu(e,t){if(t.childNodes.length===0)return[];let n=[];for(let r of Array.from(t.childNodes)){let t=Xu(e,r,void 0);for(let e of t)n.push(e)}return n}Bu.any(),Bu.any,Bu.comment,Bu.tag,Bu.text,new Set([`STYLE`,`SCRIPT`]);function Qu(e,t=null,n=ms()){return Au([vu(Eu,!0)],n)(()=>{let r=to(),i=ku(n),a=G(t)?Ks(t.anchor.getNode()):null,o=e.append.bind(e);for(let e of(q(a)?a:r).getChildren())ed(n,e,o,t,i);return e})}function $u(e,t=null){return(typeof document>`u`||typeof window>`u`&&global.window===void 0)&&uu(338),Ai(e),Qu(Xo().createElement(`div`),t,e).innerHTML}function ed(e,t,n,r=null,i=hs(e)){let a=i.$shouldInclude(t,r,e),o=i.$shouldExclude(t,r,e),s=t;r!==null&&W(t)&&(s=fl(r,t,`clone`));let{element:c,after:l,append:u,$getChildNodes:d}=i.$exportDOM(s,e);if(!c)return!1;let f=Xo().createDocumentFragment(),p=d?d():q(s)?s.getChildren():[],m=a&&Nr(r)&&q(t)?null:r,h=f.append.bind(f);for(let n of p){let o=ed(e,n,h,m,i);!a&&o&&i.$extractWithChild(t,n,r,`html`,e)&&(a=!0)}if(a&&!o){if((os(c)||cs(c))&&(u?u(f):c.append(f)),n(c),l){let e=l.call(s,c);e&&(cs(c)?c.replaceChildren(e):c.replaceWith(e))}}else n(f);return a}function td(e,t,n=null){let r=Yo(n),i=n?qo(n):[],a=n!==null&&i.length>0;if(a&&typeof r.caretPositionFromPoint==`function`){let a=r.caretPositionFromPoint(e,t,{shadowRoots:i});if(a!==null&&function(e,t){for(let n=e;n!==null;){if(n===t)return!0;n=Eo(n)}return!1}(a.offsetNode,n))return{node:a.offsetNode,offset:a.offset}}if(a){let i=n.getRootNode();if(Go(i)){let a=i.elementFromPoint(e,t);if(a!==null&&n.contains(a)){let n=function(e,t,n,r){let i=r.createRange(),a=e=>t<e.top?e.top-t:t>e.bottom?t-e.bottom:0,o=t=>e<t.left?t.left-e:e>t.right?e-t.right:0,s=r.createTreeWalker(n,NodeFilter.SHOW_TEXT),c=null,l=1/0,u=1/0;for(let e=s.nextNode();e;e=s.nextNode()){i.selectNodeContents(e);for(let t of i.getClientRects()){let n=a(t),r=o(t);(n<l||n===l&&r<u)&&(l=n,u=r,c=e)}}if(c===null)return null;let d=0,f=1/0,p=1/0;for(let t=0;t<=c.length;t++){i.setStart(c,t),i.collapse(!0);let n=i.getBoundingClientRect(),r=a(n),o=Math.abs(e-n.left);(r<f||r===f&&o<p)&&(f=r,p=o,d=t)}return{node:c,offset:d}}(e,t,a,r);if(n!==null)return n}}}if(typeof r.caretRangeFromPoint==`function`){let n=r.caretRangeFromPoint(e,t);return n===null?null:{node:n.startContainer,offset:n.startOffset}}if(typeof r.caretPositionFromPoint==`function`){let n=r.caretPositionFromPoint(e,t);return n===null?null:{node:n.offsetNode,offset:n.offset}}return null}function nd(e,...t){let n=new URL(`https://lexical.dev/docs/error`),r=new URLSearchParams;r.append(`code`,e);for(let e of t)r.append(`v`,e);throw n.search=r.toString(),Error(`Minified Lexical error #${e}; visit ${n.toString()} for the full message or use the non-minified dev environment for full errors and additional helpful warnings.`)}function rd(e,t=K()){return t??nd(166),G(t)&&t.isCollapsed()||t.getNodes().length===0?``:$u(e,t)}function id(e,t){let n=e.getData(`text/plain`)||e.getData(`text/uri-list`);n!=null&&t.insertRawText(n)}const ad=`application/x-lexical-drag`;function od(e,t){let n={editorKey:t.getKey()};e.setData(ad,JSON.stringify(n))}function sd(e,t,n){let r=e.dataTransfer;if(r===null)return!1;let i=function(e){let t=e.getData(ad);if(!t)return null;let n;try{n=JSON.parse(t)}catch{return null}return(r=n)!==null&&typeof r==`object`&&`editorKey`in r&&typeof r.editorKey==`string`?n:null;var r}(r);if(i===null)return!1;let a=function(e,t){let n=td(e.clientX,e.clientY,t.getRootElement());if(n===null)return null;let r=Qa(n.node);if(r===null)return null;if(W(r))return Cc(r,`next`,n.offset);if(q(r))return $c(r,n.offset,`next`);let i=r.getParent();return i===null?null:$c(i,r.getIndexWithinParent()+1,`next`)}(e,t);if(a===null)return!1;let o=nl(a);if(o===null)return!1;let s=i.editorKey===t.getKey(),c=K();if(s){if(!G(c)||c.isCollapsed())return!1;if(function(e,t){let{anchor:n,focus:r}=Qc(Wc(t),`next`);return Fc(n,e)<0&&Fc(e,r)<0}(a,c))return e.preventDefault(),!0;c.removeText()}if(!o.origin.isAttached())return e.preventDefault(),!0;if(n(r,Hc(Mc(o)),t),!s){let e=t.getRootElement(),n=e?e.ownerDocument:null,r=n?function(e,t){for(let n of Jo(t)){let t=Ia(n);if(Pa(t)&&t.getKey()===e&&os(n))return n}return null}(i.editorKey,n):null;r!==null&&r.dispatchEvent(new InputEvent(`beforeinput`,{bubbles:!0,cancelable:!0,inputType:`deleteByDrag`}))}return e.preventDefault(),!0}function cd(e,t){return sd(e,t,(e,t)=>id(e,t))}function ld(e,t){t.update(()=>{if(e!==null){let n=yl(e,KeyboardEvent)?null:e.clipboardData,r=K();if(r!==null&&!r.isCollapsed()&&n!=null){e.preventDefault();let i=rd(t);i!==null&&n.setData(`text/html`,i),n.setData(`text/plain`,r.getTextContent())}}})}function ud(e){return ll(e.registerCommand(At,e=>{let t=K();return!!G(t)&&(t.deleteCharacter(e),!0)},0),e.registerCommand(It,e=>{let t=K();return!!G(t)&&(t.deleteWord(e),!0)},0),e.registerCommand(Lt,e=>{let t=K();return!!G(t)&&(t.deleteLine(e),!0)},0),e.registerCommand(Nt,e=>{let t=K();if(!G(t))return!1;if(typeof e==`string`)t.insertText(e);else{let n=e.dataTransfer;if(n!=null)id(n,t);else{let n=e.data;n&&t.insertText(n)}}return!0},0),e.registerCommand(Ft,()=>{let e=K();return!!G(e)&&(e.removeText(),!0)},0),e.registerCommand(jt,e=>{let t=K();return!!G(t)&&(t.insertLineBreak(e),!0)},0),e.registerCommand(Mt,()=>{let e=K();return!!G(e)&&(e.insertLineBreak(),!0)},0),e.registerCommand(Wt,e=>{let t=K();if(!G(t))return!1;let n=e,r=n.shiftKey;return!!hl(t,!0)&&(n.preventDefault(),vl(t,r,!0),!0)},0),e.registerCommand(Ht,e=>{let t=K();if(!G(t))return!1;let n=e,r=n.shiftKey;return!!hl(t,!1)&&(n.preventDefault(),vl(t,r,!1),!0)},0),e.registerCommand(Xt,t=>!!G(K())&&(!v||!_)&&(t.preventDefault(),e.dispatchCommand(At,!0)),0),e.registerCommand(Qt,t=>!!G(K())&&(t.preventDefault(),e.dispatchCommand(At,!1)),0),e.registerCommand(Jt,t=>{if(!G(K()))return!1;if(t!==null){if((v||b||C)&&_)return!1;t.preventDefault()}return e.dispatchCommand(jt,!1)},0),e.registerCommand(sn,()=>{let e=K();return yo(G(e)&&Ks(e.anchor.getNode())!==null?e:null),!0},0),e.registerCommand(an,t=>!!G(K())&&(ld(t,e),!0),0),e.registerCommand(on,t=>!!G(K())&&(function(e,t){ld(e,t),t.update(()=>{let e=K();G(e)&&e.removeText()},{tag:`cut`})}(t,e),!0),0),e.registerCommand(Pt,t=>!!G(K())&&(function(e,t){e.preventDefault(),t.update(()=>{let t=K(),n=yl(e,ClipboardEvent)?e.clipboardData:null;n!=null&&G(t)&&id(n,t)},{tag:`paste`})}(t,e),!0),0),e.registerCommand(en,t=>cd(t,e),0),e.registerCommand(tn,t=>{let n=K();return!!G(n)&&(n.isCollapsed()||t.dataTransfer===null||od(t.dataTransfer,e),!0)},0))}function dd(e,t,n,r,i){if(e===null||n.size===0&&r.size===0&&!i)return 0;let a=t._selection,o=e._selection;if(i)return 1;if(!(G(a)&&G(o)&&o.isCollapsed()&&a.isCollapsed()))return 0;let s=function(e,t,n){let r=e._nodeMap,i=[];for(let e of t){let t=r.get(e);t!==void 0&&i.push(t)}for(let[e,t]of n){if(!t)continue;let n=r.get(e);n===void 0||$i(n)||i.push(n)}return i}(t,n,r);if(s.length===0)return 0;if(s.length>1){let n=t._nodeMap,r=n.get(a.anchor.key),i=n.get(o.anchor.key);return r&&i&&!e._nodeMap.has(r.__key)&&W(r)&&r.__text.length===1&&a.anchor.offset===1?2:0}let c=s[0],l=e._nodeMap.get(c.__key);if(!W(l)||!W(c)||l.__mode!==c.__mode)return 0;let u=l.__text,d=c.__text;if(u===d)return 0;let f=a.anchor,p=o.anchor;if(f.key!==p.key||f.type!==`text`)return 0;let m=f.offset,h=p.offset,g=d.length-u.length;return g===1&&h===m-1?2:g===-1&&h===m+1?3:g===-1&&h===m?4:0}function fd(e,t,n){let r=n(),i=0,a=r,o=0,s=null;return(c,l,u,d,f,p)=>{let m=n();if(p.has(`composition-start`)&&(a=r,o=i,s=c),p.has(`historic`))return i=0,r=m,2;p.has(`composition-end`)&&s&&(r=a,i=o,c=s);let h=p.has(`paste`)||p.has(`cut`)?0:dd(c,l,d,f,e.isComposing()),g=(()=>{let n=u===null||u.editor===e,a=p.has(`history-push`);if(!a&&n&&p.has(`history-merge`))return 0;if(h===1)return 2;if(c===null)return 1;let o=l._selection;if(!(d.size>0||f.size>0))return o===null?2:0;let s=typeof t==`number`?t:t.peek();return!1===a&&h!==0&&h===i&&m<r+s&&n||d.size===1&&function(e,t,n){let r=t._nodeMap.get(e),i=n._nodeMap.get(e),a=t._selection,o=n._selection;return!(G(a)&&G(o)&&a.anchor.type===`element`&&a.focus.type===`element`&&o.anchor.type===`text`&&o.focus.type===`text`||!W(r)||!W(i)||r.__parent!==i.__parent)&&JSON.stringify(t.read(()=>r.exportJSON()))===JSON.stringify(n.read(()=>i.exportJSON()))}(Array.from(d)[0],c,l)?0:1})();return r=m,i=h,g}}function pd(e,t){e.undoStack=[],e.redoStack=[],e.current=null,t&&t(e)}function md(e,t,n,r=Date.now,i,a=null){let o=fd(e,n,r),s=()=>{i&&i(t)};return s(),ll(e.registerCommand(zt,()=>(function(e,t,n){let r=t.redoStack,i=t.undoStack;if(i.length!==0){let a=t.current,o=i.pop();a!==null&&(r.push(a),e.dispatchCommand(un,!0)),i.length===0&&e.dispatchCommand(dn,!1),t.current=o||null,n&&n(t),o&&o.editor.setEditorState(o.editorState,{tag:`historic`})}}(e,t,i),!0),0),e.registerCommand(Bt,()=>(function(e,t,n){let r=t.redoStack,i=t.undoStack;if(r.length!==0){let a=t.current;a!==null&&(i.push(a),e.dispatchCommand(dn,!0));let o=r.pop();r.length===0&&e.dispatchCommand(un,!1),t.current=o||null,n&&n(t),o&&o.editor.setEditorState(o.editorState,{tag:`historic`})}}(e,t,i),!0),0),e.registerCommand(cn,()=>(pd(t,i),!1),0),e.registerCommand(ln,()=>(pd(t,i),e.dispatchCommand(un,!1),e.dispatchCommand(dn,!1),!0),0),e.registerUpdateListener(({editorState:n,prevEditorState:r,dirtyLeaves:i,dirtyElements:c,tags:l})=>{let u=t.current,d=t.redoStack,f=t.undoStack,p=u===null?null:u.editorState;if(u!==null&&n===p)return;let m=o(r,n,u,i,c,l);if(m===1){if(d.length!==0&&(t.redoStack=[],e.dispatchCommand(un,!1)),u!==null){f.push({...u});let t=typeof a==`number`||a===null?a:a.peek();t!==null&&f.length>t&&f.splice(0,f.length-t),e.dispatchCommand(dn,!0)}}else if(m===2)return;t.current={editor:e,editorState:n},s()}))}function hd(){return{current:null,redoStack:[],undoStack:[]}}Date.now;const gd=`db-find-all`,_d=`db-find-active`,vd=`.line, .db-diff-text`;function yd(){let e=window,t=e.CSS?.highlights,n=e.Highlight;return t!==void 0&&typeof n==`function`?{registry:t,ctor:n}:null}function bd(e,t){let n=yd();if(n===null||(n.registry.delete(gd),n.registry.delete(_d),e.length===0))return;n.registry.set(gd,new n.ctor(...e));let r=e[Math.min(Math.max(t,0),e.length-1)];r!==void 0&&n.registry.set(_d,new n.ctor(r))}function xd(e,t){let n=[],r=[],i=``,a=null,o=()=>{r.length>0&&n.push({text:i,nodes:r}),r=[],i=``},s=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);for(let n=s.nextNode();n!==null;n=s.nextNode()){let s=n,c=s.parentElement?.closest(t)??e;c!==a&&(o(),a=c),r.push(s),i+=s.data}return o(),n}function Sd(e,t){let n=t;for(let t of e.nodes){if(n<=t.data.length)return{node:t,offset:n};n-=t.data.length}return null}function Cd(e,t,n=`p, li, h1, h2, h3, h4, h5, h6, blockquote, td, th`){let r=[];if(t.length===0)return r;let i=/[A-Z]/.test(t),a=i?t:t.toLowerCase();for(let o of xd(e,n)){let e=i?o.text:o.text.toLowerCase(),n=e.indexOf(a);for(;n!==-1;){let i=Sd(o,n),s=Sd(o,n+t.length);if(i!==null&&s!==null){let e=document.createRange();e.setStart(i.node,i.offset),e.setEnd(s.node,s.offset),r.push(e)}n=e.indexOf(a,n+Math.max(a.length,1))}}return r}function wd(e,t){if(typeof t.getBoundingClientRect!=`function`)return;let n=t.getBoundingClientRect();if(n.width===0&&n.height===0)return;let r=e.getBoundingClientRect();n.top<r.top+4?e.scrollTop-=r.top-n.top+8:n.bottom>r.bottom-4&&(e.scrollTop+=n.bottom-r.bottom+8)}const Td=new WeakMap,Ed=`skip-scroll-into-view`;function Dd(e){return e.replace(/\s+/gu,` `).trim()}var Od=class e extends Xi{__markdown;__label;__remove;constructor(e,t,n,r){super(r),this.__markdown=e,this.__label=t,this.__remove=n}static getType(){return`board-quote`}static clone(t){return new e(t.__markdown,t.__label,t.__remove,t.__key)}static importJSON(t){return new e(t.markdown,t.label,``)}exportJSON(){return{...super.exportJSON(),type:`board-quote`,version:1,markdown:this.__markdown,label:this.__label}}getQuoteMarkdown(){return this.__markdown}getTextContent(){return`${this.__markdown}\n\n`}createDOM(){let e=document.createElement(`span`);e.className=`db-quote-chip`,e.dataset.quoteChip=`true`,e.contentEditable=`false`,e.title=this.__label;let t=document.createElement(`span`);t.className=`db-quote-chip-mark`,t.setAttribute(`aria-hidden`,`true`),t.textContent=`“`;let n=document.createElement(`span`);n.className=`db-quote-chip-text`,n.textContent=this.__label;let r=document.createElement(`button`);return r.type=`button`,r.className=`db-quote-chip-x`,r.setAttribute(`aria-label`,this.__remove),r.title=this.__remove,r.textContent=`×`,r.addEventListener(`mousedown`,e=>{e.preventDefault(),e.stopPropagation()}),r.addEventListener(`click`,t=>{t.preventDefault(),t.stopPropagation();let n=e.closest(`[data-lexical-editor]`),r=n===null?void 0:Td.get(n);if(r===void 0)return;let i=this.getKey();r.update(()=>{Ja(i)?.remove()})}),e.append(t,n,r),e}updateDOM(){return!1}isInline(){return!0}isKeyboardSelectable(){return!1}decorate(){return this.createDOM()}};function kd(e){return e instanceof Od}var Ad=class e extends Xi{__block;__label;__shot;__remove;constructor(e,t,n,r,i){super(i),this.__block=e,this.__label=t,this.__shot=n,this.__remove=r}static getType(){return`board-annotation`}static clone(t){return new e(t.__block,t.__label,t.__shot,t.__remove,t.__key)}static importJSON(t){return new e(t.block,t.label,t.shot===!0,``)}exportJSON(){return{...super.exportJSON(),type:`board-annotation`,version:1,block:this.__block,label:this.__label,shot:this.__shot}}getAnnotationBlock(){return this.__block}getTextContent(){return`${this.__block}\n\n`}createDOM(){let e=document.createElement(`span`);e.className=`db-quote-chip db-anno-chip`,e.dataset.annotationChip=`true`,e.contentEditable=`false`,e.title=this.__label;let t=document.createElement(`span`);t.className=`db-quote-chip-mark db-anno-mark`,t.setAttribute(`aria-hidden`,`true`),t.textContent=`⌖`;let n=document.createElement(`span`);n.className=`db-quote-chip-text`,n.textContent=this.__label;let r=document.createElement(`button`);return r.type=`button`,r.className=`db-quote-chip-x`,r.setAttribute(`aria-label`,this.__remove),r.title=this.__remove,r.textContent=`×`,r.addEventListener(`mousedown`,e=>{e.preventDefault(),e.stopPropagation()}),r.addEventListener(`click`,t=>{t.preventDefault(),t.stopPropagation();let n=e.closest(`[data-lexical-editor]`),r=n===null?void 0:Td.get(n);if(r===void 0)return;let i=this.getKey();r.update(()=>{Ja(i)?.remove()})}),e.append(t,n,r),e}updateDOM(){return!1}isInline(){return!0}isKeyboardSelectable(){return!0}};function jd(e){return e instanceof Ad}var Md=class e extends Xi{__kind;__text;__label;constructor(e,t,n,r){super(r),this.__kind=e,this.__text=t,this.__label=n}static getType(){return`board-chip`}static clone(t){return new e(t.__kind,t.__text,t.__label,t.__key)}static importJSON(t){return new e(t.kind,t.text,t.label)}exportJSON(){return{...super.exportJSON(),type:`board-chip`,version:1,kind:this.__kind,text:this.__text,label:this.__label}}getTextContent(){return this.__text}createDOM(){let e=document.createElement(`span`);return e.className=`db-chip is-${this.__kind}`,e.dataset.chip=this.__kind,e.textContent=this.__label,e.title=this.__text,e.contentEditable=`false`,e}updateDOM(){return!1}isInline(){return!0}isKeyboardSelectable(){return!0}decorate(e){let t=this.createDOM();return t.addEventListener(`click`,t=>{t.preventDefault(),t.stopPropagation();let n=this.getKey();e.update(()=>{Ja(n)?.remove()})}),t}};function Nd(e){return e.replace(/\r\n?/gu,`
`).split(`
`).map(e=>`> ${e}`).join(`
`)}function Pd(e){let t=to();t.clear();for(let n of e.split(`
`)){let e=ha();n.length>0&&e.append(yr(n)),t.append(e)}t.getChildrenSize()===0&&t.append(ha())}function Fd(){let e=[],t=t=>{if(t.length===0)return;let n=e[e.length-1];n!==void 0&&!n.quote?n.text+=t:e.push({quote:!1,text:t})},n=to().getChildren();for(let[r,i]of n.entries()){if(kd(i)){e.push({quote:!0,text:i.getQuoteMarkdown()});continue}if(jd(i)){e.push({quote:!0,text:i.getAnnotationBlock()});continue}if(q(i))for(let n of i.getChildren())kd(n)?e.push({quote:!0,text:n.getQuoteMarkdown()}):jd(n)?e.push({quote:!0,text:n.getAnnotationBlock()}):t(n.getTextContent());r<n.length-1&&t(`
`)}return Id(e)}function Id(e){let t=[];for(let n of e){if(!n.quote){let e=t[t.length-1];e===void 0||e.quote?t.push({...n}):e.text+=n.text;continue}let e=t[t.length-1];e!==void 0&&!e.quote&&(e.text=e.text.trimEnd(),e.text.length>0?e.text+=`

`:t.pop()),t[t.length-1]?.quote===!0&&t.push({quote:!1,text:`

`}),t.push({...n})}for(let[e,n]of t.entries()){if(!n.quote)continue;let r=t[e+1];r===void 0||r.quote||r.text===`

`&&t[e+2]?.quote===!0||(r.text=r.text.trimStart(),r.text.length>0&&(r.text=`

${r.text}`))}return t.filter(e=>e.text.length>0).map(e=>e.text).join(``)}function Ld(){let e=K();if(!G(e))return null;let t=e.anchor.getNode(),n=ga(t)?t:t.getParent();if(n===null||!ga(n))return null;let r=0;for(let t of n.getChildren()){if(t.getKey()===e.anchor.key)return r+=e.anchor.type===`text`?e.anchor.offset:t.getTextContent().length,{text:n.getTextContent(),caret:r};r+=t.getTextContent().length}return{text:n.getTextContent(),caret:n.getTextContentSize()}}function Rd(e,t,n){let r=Ld();if(r===null)return!1;let i=K();if(!G(i))return!1;let a=i.anchor.getNode(),o=ga(a)?a:a.getParent();if(o===null||!ga(o))return!1;let s=Math.max(0,Math.min(e,r.text.length)),c=Math.max(s,Math.min(t,r.text.length)),l=[],u=n===null,d=0;for(let e of o.getChildren()){let t=e.getTextContent().length,r=d,i=d+t;if(d=i,i<=s||r>=c){l.push(e);continue}if(!W(e)){u||=(l.push(n),!0);continue}let a=e.getTextContent(),o=a.slice(0,Math.max(0,s-r)),f=a.slice(Math.min(a.length,Math.max(0,c-r)));o.length>0&&l.push(yr(o)),u||=(l.push(n),!0),f.length>0&&l.push(yr(f))}u||l.push(n),o.clear();for(let e of l)o.append(e);return o.selectEnd(),!0}function zd(e){let t=to().getChildren(),n=e;for(let[e,r]of t.entries()){if(ga(r)){let e=r.getTextContentSize();if(n<=e){r.selectEnd();return}n-=e}if(e<t.length-1){if(n===0){r.selectEnd();return}--n}}let r=t[t.length-1];r!==void 0&&r.selectEnd()}function Bd(e){let t=K();if(G(t)){t.insertNodes([e]);return}let n=to(),r=n.getLastChild();if(r!==null&&q(r)){r.append(e),r.selectEnd();return}let i=ha();i.append(e),n.append(i),i.selectEnd()}function Vd(e){let t=to(),n=t.getLastChild();if(n!==null&&q(n)){n.append(e),n.selectEnd();return}let r=ha();r.append(e),t.append(r),r.selectEnd()}const Hd=(0,c.forwardRef)(function(e,t){let{initialText:n,placeholder:r,onChange:i,onSubmit:a,onFiles:o,disabled:s,className:l,boxClassName:d,minHeight:f,label:p,onKeyDown:m,onEnter:h,removeQuoteLabel:g,find:_}=e,[v]=(0,c.useState)(()=>xa({namespace:`dsh-dispatch-board`,nodes:[Od,Ad,Md],onError:e=>{throw e}})),[y,b]=(0,c.useState)(n.trim().length===0),[x]=(0,c.useState)(()=>hd()),S=(0,c.useRef)(null),C=(0,c.useRef)({onChange:i,onSubmit:a,onEnter:h});C.current={onChange:i,onSubmit:a,onEnter:h};let[w,T]=(0,c.useState)(!1),[E,D]=(0,c.useState)(``),[O,k]=(0,c.useState)(0),[A,j]=(0,c.useState)(0),M=(0,c.useRef)(null),N=(0,c.useRef)([]),P=(0,c.useRef)({open:!1,query:``,at:0});P.current={open:w,query:E,at:A};let ee=(0,c.useRef)(null),te=(0,c.useCallback)((e,t)=>{let n=S.current,r=n===null?[]:Cd(n,e);N.current=r;let i=r.length===0?0:Math.min(Math.max(t,0),r.length-1);k(r.length),j(i),bd(r,i);let a=r[i];n!==null&&a!==void 0&&wd(n,a)},[]),ne=(0,c.useCallback)(()=>{let e=S.current,t=window.getSelection(),n=t!==null&&e!==null&&t.anchorNode!==null&&e.contains(t.anchorNode)?t.toString().replace(/\s+/gu,` `).trim().slice(0,80):``,r=n.length>0?n:P.current.query;T(!0),D(r),te(r,0),window.requestAnimationFrame(()=>{M.current?.focus(),M.current?.select()})},[te]),re=(0,c.useCallback)(e=>{T(!1),k(0),j(0),N.current=[],bd([],0),ee.current!==null&&(window.cancelAnimationFrame(ee.current),ee.current=null),e&&v.focus()},[v]),ie=(0,c.useCallback)(e=>{let t=N.current;if(t.length===0)return;let n=(P.current.at+e+t.length)%t.length;j(n),bd(t,n);let r=S.current,i=t[n];r!==null&&i!==void 0&&wd(r,i)},[]),ae=(0,c.useCallback)(e=>{D(e),te(e,0)},[te]);(0,c.useEffect)(()=>{let e=S.current;return v.setRootElement(e),e!==null&&(Td.set(e,v),e.__boardEditor=v),()=>{v.setRootElement(null)}},[v]),(0,c.useEffect)(()=>{v.update(()=>{Pd(n)},{discrete:!0})},[v]),(0,c.useEffect)(()=>ud(v),[v]),(0,c.useEffect)(()=>md(v,x,1e3),[v,x]),(0,c.useEffect)(()=>v.registerUpdateListener(({editorState:e})=>{e.read(()=>{let e=Fd();b(e.trim().length===0),C.current.onChange(e,Ld())}),!(!P.current.open||ee.current!==null)&&(ee.current=window.requestAnimationFrame(()=>{ee.current=null;let e=P.current,t=S.current;if(!e.open||t===null)return;let n=Cd(t,e.query);N.current=n;let r=n.length===0?0:Math.min(e.at,n.length-1);k(n.length),j(r),bd(n,r)}))}),[v]),(0,c.useEffect)(()=>()=>{ee.current!==null&&window.cancelAnimationFrame(ee.current),bd([],0)},[]),(0,c.useEffect)(()=>v.registerCommand(Jt,e=>{if(e===null)return!1;if(e.metaKey||e.ctrlKey)return e.preventDefault(),C.current.onSubmit(),!0;let t=C.current.onEnter;return t===void 0||!t(e)?!1:(e.preventDefault(),!0)},4),[v]);let oe=(0,c.useCallback)(()=>v.getEditorState().read(()=>Fd()),[v]),se=(0,c.useCallback)(e=>{v.update(()=>{Pd(e),zd(1/0)},{discrete:!0,tag:Ed})},[v]),ce=(0,c.useCallback)(e=>{let t=e.trim();t.length!==0&&(v.update(()=>{Bd(new Od(Nd(t),Dd(t),g??``))},{discrete:!0,tag:Ed}),v.focus())},[v,g]),le=(0,c.useCallback)(e=>{v.update(()=>{Vd(new Ad(e.block,e.label,e.shot,e.remove))},{discrete:!0,tag:Ed}),v.focus()},[v]),ue=(0,c.useCallback)(e=>{v.update(()=>{let t=to(),n=e.split(`
`),r=t.getLastChild();ga(r)&&r.getTextContentSize()===0&&n.length>0&&(r.append(yr(n[0]??``)),n.shift());for(let e of n){let n=ha();e.length>0&&n.append(yr(e)),t.append(n)}zd(1/0)},{discrete:!0,tag:Ed}),v.focus()},[v]),F={focus:()=>{v.focus()},paragraph:(0,c.useCallback)(()=>v.getEditorState().read(()=>Ld()),[v]),replaceWithChip:(0,c.useCallback)((e,t,n)=>{v.focus(),v.update(()=>{Rd(e,t,n===null?null:new Md(n.kind,n.text,n.label??n.text))},{discrete:!0,tag:Ed})},[v]),replaceWithText:(0,c.useCallback)((e,t,n)=>{v.focus(),v.update(()=>{Rd(e,t,n.length===0?null:yr(n))},{discrete:!0,tag:Ed})},[v]),text:oe,setText:se,append:ue,appendAnnotation:le,insertQuote:ce};(0,c.useImperativeHandle)(t,()=>F,[F]),(0,c.useEffect)(()=>{let e=S.current;e!==null&&(e.__boardInput=F)});let de=(0,c.useCallback)(e=>{!e||e.length===0||o===void 0||o([...e])},[o]);return(0,u.jsxs)(`div`,{className:d??`db-input-box`,onBlur:e=>{if(!w)return;let t=e.relatedTarget;t instanceof Node&&e.currentTarget.contains(t)||re(!1)},children:[w?(0,u.jsxs)(`div`,{className:`db-find`,role:`search`,children:[(0,u.jsx)(`input`,{ref:M,className:`db-find-input`,type:`text`,spellCheck:!1,autoComplete:`off`,placeholder:_.placeholder,"aria-label":_.placeholder,value:E,onChange:e=>ae(e.target.value),onKeyDown:e=>{if(e.key===`Escape`){e.preventDefault(),e.stopPropagation(),re(!0);return}if(e.key===`Enter`){e.preventDefault(),e.stopPropagation(),ie(e.shiftKey?-1:1);return}(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()===`f`&&(e.preventDefault(),M.current?.select())}}),(0,u.jsx)(`span`,{className:`db-find-count`,"aria-live":`polite`,children:E.length===0?``:O===0?_.none:`${A+1}/${O}`}),(0,u.jsx)(`button`,{type:`button`,className:`db-find-btn`,title:_.prev,"aria-label":_.prev,disabled:O===0,onClick:()=>ie(-1),children:`↑`}),(0,u.jsx)(`button`,{type:`button`,className:`db-find-btn`,title:_.next,"aria-label":_.next,disabled:O===0,onClick:()=>ie(1),children:`↓`}),(0,u.jsx)(`button`,{type:`button`,className:`db-find-btn`,title:_.close,"aria-label":_.close,onClick:()=>re(!0),children:`×`})]}):null,y&&!w?(0,u.jsx)(`div`,{className:`db-input-placeholder`,"aria-hidden":!0,children:r}):null,(0,u.jsx)(`div`,{ref:S,className:l??`db-input`,style:f===void 0?void 0:{minHeight:f},contentEditable:s!==!0,suppressContentEditableWarning:!0,role:`textbox`,"aria-multiline":`true`,"aria-label":p??r,onPaste:e=>{let t=e.clipboardData?.files;t&&t.length>0&&o!==void 0&&(e.preventDefault(),de(t))},onKeyDown:e=>{if((e.metaKey||e.ctrlKey)&&!e.altKey&&e.key.toLowerCase()===`f`){e.preventDefault(),ne();return}m?.(e)},onDragOver:e=>{o!==void 0&&e.preventDefault()},onDrop:e=>{o!==void 0&&(e.preventDefault(),de(e.dataTransfer?.files??null))}})]})}),Ud=.5;function Wd(){return{tabs:[],activeId:``,closed:[]}}function Gd(e){let t=e.length+1;for(;e.includes(`tab-${t}`);)t+=1;return`tab-${t}`}function Kd(e,t,n=``,r=1){return{id:e,workspace:t,url:n,title:``,zoom:r,phase:`pending`,loading:!1,error:``,canGoBack:!1,canGoForward:!1}}function qd(e,t,n=5){return e.tabs.length>=n?null:{...e,tabs:[...e.tabs,t],activeId:t.id}}function Jd(e,t,n=10){let r=e.tabs.findIndex(e=>e.id===t);if(r===-1)return e;let i=e.tabs[r],a=e.tabs.filter(e=>e.id!==t),o=[i,...e.closed].slice(0,n);if(e.activeId!==t)return{tabs:a,activeId:e.activeId,closed:o};let s=a[Math.min(r,a.length-1)];return{tabs:a,activeId:s===void 0?``:s.id,closed:o}}function Yd(e,t){return t===e.activeId||!e.tabs.some(e=>e.id===t)?e:{...e,activeId:t}}function Xd(e,t,n){let r=e.tabs.findIndex(e=>e.id===t);if(r===-1)return e;let i=e.tabs[r],a=!1;for(let e of Object.keys(n))n[e]!==void 0&&n[e]!==i[e]&&(a=!0);if(!a)return e;let o=e.tabs.map((e,t)=>t===r?{...e,...n}:e);return{...e,tabs:o}}function Zd(e,t=5){let[n,...r]=e.closed;if(n===void 0||e.tabs.length>=t)return null;let i=Gd(e.tabs.map(e=>e.id)),a={...n,id:i,phase:`pending`,loading:!1,error:``};return{tabs:[...e.tabs,a],activeId:i,closed:r}}function Qd(e){return e.tabs.find(t=>t.id===e.activeId)}function $d(e,t){return e.title.trim().length>0?e.title.trim():t.length>0?t:e.phase===`pending`?`新标签页`:`加载中…`}function ef(e){return Number.isFinite(e)?Math.min(2,Math.max(Ud,Math.round(e*10)/10)):1}function tf(e){let t=e.split(/[/?#]/,1)[0]??``,n=/^\[([^\]]+)\]/.exec(t),r=(n===null?t.split(`:`,1)[0]??``:n[1]??``).toLowerCase();return r.length===0?!1:r===`localhost`||r===`::1`||r===`0.0.0.0`||r.startsWith(`127.`)||r.endsWith(`.local`)}function nf(e){let t=e.trim();if(t.length===0||t.length>2048)return null;let n=/^[a-z][a-z0-9+.-]*:\/\//i.test(t)?t:`${tf(t)?`http`:`https`}://${t}`,r;try{r=new URL(n)}catch{return null}return r.protocol!==`http:`&&r.protocol!==`https:`||r.hostname.length===0?null:r.href}function rf(e,t){return t.length>0&&e===`about:blank#${t}`}function af(e){if(e.length===0)return``;try{let t=new URL(e),n=t.pathname===`/`?``:t.pathname;return`${t.host}${n}${t.search}${t.hash}`}catch{return e}}const{useCallback:of,useEffect:sf,useMemo:cf,useRef:lf,useState:uf,useSyncExternalStore:df}=c,ff=typeof l.createPortal==`function`?l.createPortal:null;function pf(e,t){return e===null||ff===null?null:ff(t,e)}function mf({name:e}){return(0,u.jsx)(`svg`,{width:`14`,height:`14`,viewBox:`0 0 18 18`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.6`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,focusable:`false`,children:{back:(0,u.jsx)(`path`,{d:`M10 4 4 9l6 5`}),forward:(0,u.jsx)(`path`,{d:`m6 4 6 5-6 5`}),reload:(0,u.jsxs)(u.Fragment,{children:[(0,u.jsx)(`path`,{d:`M13 7a4.5 4.5 0 1 0 .4 4`}),(0,u.jsx)(`path`,{d:`M13 3v4h-4`})]}),stop:(0,u.jsx)(`path`,{d:`M5 5h8v8H5z`}),find:(0,u.jsxs)(u.Fragment,{children:[(0,u.jsx)(`circle`,{cx:`8`,cy:`8`,r:`4`}),(0,u.jsx)(`path`,{d:`m11 11 3 3`})]}),plus:(0,u.jsx)(`path`,{d:`M9 4v10M4 9h10`}),close:(0,u.jsx)(`path`,{d:`m5 5 8 8M13 5l-8 8`}),star:(0,u.jsx)(`path`,{d:`m9 3 1.9 3.9 4.1.6-3 3 .7 4.2L9 12.7 5.3 14.7 6 10.5l-3-3 4.1-.6z`}),clock:(0,u.jsxs)(u.Fragment,{children:[(0,u.jsx)(`circle`,{cx:`9`,cy:`9`,r:`6`}),(0,u.jsx)(`path`,{d:`M9 5.5V9l2.5 1.5`})]}),mark:(0,u.jsxs)(u.Fragment,{children:[(0,u.jsx)(`path`,{d:`m3 12 6-6 4 4-6 6H3z`}),(0,u.jsx)(`path`,{d:`m11 4 3-1 1 1-1 3`})]}),split:(0,u.jsxs)(u.Fragment,{children:[(0,u.jsx)(`rect`,{x:`3`,y:`4`,width:`12`,height:`10`,rx:`1.5`}),(0,u.jsx)(`path`,{d:`M8 4v10`})]}),float:(0,u.jsxs)(u.Fragment,{children:[(0,u.jsx)(`rect`,{x:`3`,y:`4`,width:`12`,height:`10`,rx:`1.5`}),(0,u.jsx)(`rect`,{x:`7`,y:`7`,width:`7`,height:`6`,rx:`1`})]}),zoomIn:(0,u.jsxs)(u.Fragment,{children:[(0,u.jsx)(`circle`,{cx:`8`,cy:`8`,r:`4`}),(0,u.jsx)(`path`,{d:`m11 11 3 3M6 8h4M8 6v4`})]}),zoomOut:(0,u.jsxs)(u.Fragment,{children:[(0,u.jsx)(`circle`,{cx:`8`,cy:`8`,r:`4`}),(0,u.jsx)(`path`,{d:`m11 11 3 3M6 8h4`})]})}[e]??null})}function hf(e){return(0,u.jsx)(`button`,{type:`button`,className:`dbb-ico${e.on===!0?` is-on`:``}`,title:e.title,"aria-label":e.title,"aria-pressed":e.on===void 0?void 0:e.on,disabled:e.disabled===!0,onClick:e.onClick,children:(0,u.jsx)(mf,{name:e.name})})}function gf(e,t,n){let r=[],i=new Set,a=nf(e);a!==null&&(r.push({url:a,title:``,kind:`direct`}),i.add(a));let o=e.trim().toLowerCase();if(o.length>0)for(let e of[...n,...t]){if(r.length>=6)break;if(i.has(e.url))continue;let t=e.url.toLowerCase(),n=e.title.toLowerCase();!t.includes(o)&&!n.includes(o)||(r.push({url:e.url,title:e.title,kind:`entry`}),i.add(e.url))}return r}function _f(e){let{actions:t,t:n}=e,r=df(e.subscribe,e.get),i=Qd(r.tabSet),[a,o]=uf(null),[s,c]=uf(``),[l,d]=uf(null),[f,p]=uf(!1),[m,h]=uf(0),g=lf(null),_=i?.url??``,v=_.length>0?_:``;sf(()=>{f||(c(v),d(null),h(0))},[v,f,i?.id]);let y=cf(()=>f?gf(s,r.history,r.bookmarks):[],[f,s,r.history,r.bookmarks]),b=f&&y.length>0&&s.trim()!==v,x=of(e=>{h(e);let t=y[e];d(t===void 0||t.kind===`direct`?null:t.url)},[y]),S=of(e=>{t.navigate(e),p(!1),o(null),g.current?.blur()},[t]),C=r.annotation,w=i?.zoom??1,T=i?.loading===!0,E=(i?.error??``).length>0,D=i!==void 0&&_.length===0&&!E,O=_.length>0&&r.bookmarks.some(e=>e.url===_),k=pf(e.portal,(0,u.jsxs)(u.Fragment,{children:[D?(0,u.jsxs)(`div`,{className:`dbb-error`,children:[(0,u.jsx)(`div`,{className:`dbb-error-title`,children:n(`browserStartTitle`)}),(0,u.jsx)(`div`,{className:`dbb-error-detail`,children:n(`browserStartBody`)})]}):null,E?(0,u.jsxs)(`div`,{className:`dbb-error`,children:[(0,u.jsx)(`div`,{className:`dbb-error-title`,children:n(`browserFailTitle`)}),(0,u.jsx)(`div`,{className:`dbb-error-detail`,children:i?.error}),(0,u.jsxs)(`div`,{className:`dbb-error-actions`,children:[(0,u.jsx)(`button`,{type:`button`,className:`dbb-btn is-primary`,onClick:()=>t.reload(),children:n(`browserRetry`)}),(0,u.jsx)(`button`,{type:`button`,className:`dbb-btn`,onClick:()=>t.rebuild(),children:n(`browserRebuild`)})]})]}):null,T&&!E?(0,u.jsx)(`div`,{className:`dbb-loading`,"aria-hidden":!0}):null]})),A=pf(e.overlay,(0,u.jsxs)(u.Fragment,{children:[r.mode===`split`?(0,u.jsx)(`div`,{className:`dbb-edge is-split`,onPointerDown:e=>{e.preventDefault(),t.beginDrag(e,`west`)}}):null,r.mode===`float`?(0,u.jsxs)(u.Fragment,{children:[(0,u.jsx)(`div`,{className:`dbb-edge is-n`,onPointerDown:e=>{e.preventDefault(),t.beginDrag(e,`north`)}}),(0,u.jsx)(`div`,{className:`dbb-edge is-s`,onPointerDown:e=>{e.preventDefault(),t.beginDrag(e,`south`)}}),(0,u.jsx)(`div`,{className:`dbb-edge is-w`,onPointerDown:e=>{e.preventDefault(),t.beginDrag(e,`west`)}}),(0,u.jsx)(`div`,{className:`dbb-edge is-e`,onPointerDown:e=>{e.preventDefault(),t.beginDrag(e,`east`)}}),(0,u.jsx)(`div`,{className:`dbb-corner is-nw`,onPointerDown:e=>{e.preventDefault(),t.beginDrag(e,`nw`)}}),(0,u.jsx)(`div`,{className:`dbb-corner is-ne`,onPointerDown:e=>{e.preventDefault(),t.beginDrag(e,`ne`)}}),(0,u.jsx)(`div`,{className:`dbb-corner is-sw`,onPointerDown:e=>{e.preventDefault(),t.beginDrag(e,`sw`)}}),(0,u.jsx)(`div`,{className:`dbb-corner is-se`,onPointerDown:e=>{e.preventDefault(),t.beginDrag(e,`se`)}})]}):null]})),j=r.tabSet.tabs.map(e=>{let i=e.id===r.tabSet.activeId,a=$d(e,af(e.url));return(0,u.jsxs)(`div`,{className:`dbb-tab${i?` is-active`:``}`,role:`tab`,"aria-selected":i,title:a,onClick:()=>t.activate(e.id),children:[(0,u.jsx)(`span`,{className:`dbb-tab-label`,children:a}),(0,u.jsx)(`button`,{type:`button`,className:`dbb-tab-close`,title:n(`browserCloseTab`),"aria-label":n(`browserCloseTab`),onClick:n=>{n.stopPropagation(),t.closeTab(e.id)},children:(0,u.jsx)(mf,{name:`close`})})]},e.id)}),M=a===`history`?r.history:r.bookmarks;return(0,u.jsxs)(u.Fragment,{children:[A,(0,u.jsxs)(`div`,{className:`dbb-tabs`,children:[j,(0,u.jsx)(`button`,{type:`button`,className:`dbb-tab-add`,title:n(`browserNewTab`),"aria-label":n(`browserNewTab`),onClick:()=>t.newTab(),children:(0,u.jsx)(mf,{name:`plus`})}),(0,u.jsx)(`div`,{className:`dbb-drag`,title:r.mode===`float`?n(`browserDrag`):``,onPointerDown:e=>{r.mode===`float`&&(e.preventDefault(),t.beginDrag(e,`move`))}}),(0,u.jsxs)(`div`,{className:`dbb-top`,children:[(0,u.jsx)(hf,{name:`split`,title:n(`browserSplit`),on:r.mode===`split`,onClick:()=>t.setMode(`split`)}),(0,u.jsx)(hf,{name:`float`,title:n(`browserFloat`),on:r.mode===`float`,onClick:()=>t.setMode(`float`)}),(0,u.jsx)(hf,{name:`close`,title:n(`browserHide`),onClick:()=>t.hide()})]})]}),(0,u.jsxs)(`div`,{className:`dbb-nav`,children:[(0,u.jsx)(hf,{name:`back`,title:n(`browserBack`),disabled:i?.canGoBack!==!0,onClick:()=>t.back()}),(0,u.jsx)(hf,{name:`forward`,title:n(`browserForward`),disabled:i?.canGoForward!==!0,onClick:()=>t.forward()}),(0,u.jsx)(hf,{name:T?`stop`:`reload`,title:n(T?`browserStop`:`browserReload`),onClick:()=>T?t.stop():t.reload()}),(0,u.jsxs)(`div`,{className:`dbb-address-wrap`,children:[(0,u.jsx)(`form`,{className:`dbb-address-form`,onSubmit:e=>{e.preventDefault();let t=b?y[Math.min(m,y.length-1)]:void 0;S(t===void 0?l??s:t.url)},children:(0,u.jsx)(`input`,{ref:g,className:`dbb-address`,type:`text`,spellCheck:!1,autoComplete:`off`,placeholder:n(`browserAddressPlaceholder`),"aria-label":n(`browserAddress`),value:l??s,onChange:e=>{c(e.target.value),d(null),h(0)},onFocus:()=>{p(!0),o(null),c(v),d(null),h(0),window.requestAnimationFrame(()=>g.current?.select())},onBlur:()=>{p(!1),d(null),h(0)},onKeyDown:e=>{if(e.key===`Escape`){e.preventDefault(),p(!1),c(v),d(null),h(0),g.current?.blur();return}if(b){if(e.key===`ArrowDown`){e.preventDefault(),x((m+1)%y.length);return}e.key===`ArrowUp`&&(e.preventDefault(),x((m-1+y.length)%y.length))}}})}),b?(0,u.jsx)(`div`,{className:`dbb-suggest`,role:`listbox`,children:y.map((e,t)=>(0,u.jsxs)(`div`,{role:`option`,"aria-selected":t===m,className:`dbb-suggest-row${t===m?` is-active`:``}`,onMouseDown:t=>{t.preventDefault(),S(e.url)},onMouseEnter:()=>x(t),children:[(0,u.jsx)(`span`,{className:`dbb-suggest-title`,children:e.kind===`direct`?n(`browserGoTo`):e.title.length>0?e.title:af(e.url)}),(0,u.jsx)(`span`,{className:`dbb-suggest-url`,children:af(e.url)})]},`${e.kind}:${e.url}`))}):null]}),(0,u.jsx)(hf,{name:`find`,title:n(`browserFind`),on:r.find.open,onClick:()=>t.toggleFind()}),(0,u.jsx)(hf,{name:`zoomOut`,title:n(`browserZoomOut`),disabled:w<=Ud,onClick:()=>t.setZoom(ef(w-.1))}),(0,u.jsxs)(`button`,{type:`button`,className:`dbb-zoom`,title:n(`browserZoomReset`),onClick:()=>t.setZoom(1),children:[Math.round(w*100),`%`]}),(0,u.jsx)(hf,{name:`zoomIn`,title:n(`browserZoomIn`),disabled:w>=2,onClick:()=>t.setZoom(ef(w+.1))}),(0,u.jsx)(`span`,{className:`dbb-sep`,"aria-hidden":!0}),(0,u.jsx)(hf,{name:`mark`,title:C.running?n(`browserAnnotateExit`):n(`browserAnnotate`),on:C.running,onClick:()=>C.running?t.stopAnnotation():t.startAnnotation()}),(0,u.jsx)(hf,{name:`star`,title:n(`browserBookmark`),on:O,onClick:()=>t.toggleBookmark()}),(0,u.jsxs)(`div`,{className:`dbb-anchor`,children:[(0,u.jsx)(hf,{name:`clock`,title:n(`browserLibrary`),on:a!==null,onClick:()=>o(a===null?`history`:null)}),a===null?null:(0,u.jsxs)(`div`,{className:`dbb-pop`,role:`dialog`,"aria-label":n(`browserLibrary`),children:[(0,u.jsxs)(`div`,{className:`dbb-pop-head`,children:[(0,u.jsxs)(`div`,{className:`dbb-pop-tabs`,role:`tablist`,children:[(0,u.jsx)(`button`,{type:`button`,role:`tab`,"aria-selected":a===`history`,className:`dbb-pop-tab${a===`history`?` is-active`:``}`,onClick:()=>o(`history`),children:n(`browserHistory`)}),(0,u.jsx)(`button`,{type:`button`,role:`tab`,"aria-selected":a===`bookmarks`,className:`dbb-pop-tab${a===`bookmarks`?` is-active`:``}`,onClick:()=>o(`bookmarks`),children:n(`browserBookmarks`)})]}),a===`history`&&r.history.length>0?(0,u.jsx)(`button`,{type:`button`,className:`dbb-pop-clear`,onClick:()=>t.clearHistory(),children:n(`browserClearHistory`)}):null]}),(0,u.jsx)(`div`,{className:`dbb-pop-list`,children:M.length===0?(0,u.jsx)(`div`,{className:`dbb-pop-empty`,children:n(a===`history`?`browserEmptyHistory`:`browserEmptyBookmarks`)}):M.slice(0,80).map(e=>(0,u.jsxs)(`button`,{type:`button`,className:`dbb-pop-row`,onClick:()=>{t.pull(e.url),o(null)},children:[(0,u.jsx)(`span`,{className:`dbb-pop-title`,children:e.title.length>0?e.title:af(e.url)}),(0,u.jsx)(`span`,{className:`dbb-pop-url`,children:af(e.url)})]},`${a}:${e.url}`))})]})]})]}),r.find.open?(0,u.jsxs)(`div`,{className:`dbb-find`,children:[(0,u.jsx)(`input`,{className:`dbb-find-input`,type:`text`,autoFocus:!0,spellCheck:!1,placeholder:n(`browserFindPlaceholder`),"aria-label":n(`browserFindPlaceholder`),value:r.find.query,onChange:e=>t.setFindQuery(e.target.value),onKeyDown:e=>{e.key===`Escape`&&(e.preventDefault(),t.closeFind()),e.key===`Enter`&&(e.preventDefault(),t.findNext(!e.shiftKey))}}),(0,u.jsx)(`span`,{className:`dbb-find-count`,children:r.find.query.length===0?``:r.find.matches===0?n(`browserFindNone`):`${r.find.active}/${r.find.matches}`}),(0,u.jsx)(hf,{name:`back`,title:n(`browserFindPrev`),disabled:r.find.matches===0,onClick:()=>t.findNext(!1)}),(0,u.jsx)(hf,{name:`forward`,title:n(`browserFindNext`),disabled:r.find.matches===0,onClick:()=>t.findNext(!0)}),(0,u.jsx)(hf,{name:`close`,title:n(`browserFindClose`),onClick:()=>t.closeFind()})]}):null,pf(e.toasts,(0,u.jsxs)(u.Fragment,{children:[C.pending===null?null:(0,u.jsxs)(`div`,{className:`dbb-toast is-warn`,role:`status`,children:[(0,u.jsx)(`span`,{className:`dbb-toast-text`,children:r.targets.length===0?n(`browserPendingComposer`):n(`browserPendingChoose`)}),r.targets.slice(0,3).map(e=>(0,u.jsx)(`button`,{type:`button`,className:`dbb-toast-action`,onClick:()=>t.chooseTarget(e.key),children:e.label},e.key)),(0,u.jsx)(`button`,{type:`button`,className:`dbb-toast-action`,onClick:()=>t.dropPending(),children:n(`browserPendingDrop`)}),C.pending.file===null?null:(0,u.jsx)(`span`,{className:`dbb-toast-text`,children:n(`browserPendingShot`)})]}),r.notice===null?null:(0,u.jsxs)(`div`,{className:`dbb-toast${r.notice.tone===`warn`?` is-warn`:``}`,role:`status`,children:[(0,u.jsx)(`span`,{className:`dbb-toast-text`,children:r.notice.text}),(0,u.jsx)(`button`,{type:`button`,className:`dbb-toast-action`,onClick:()=>t.dismissNotice(r.notice===null?0:r.notice.id),children:n(`browserNoticeOk`)})]})]})),k]})}function vf(){let e=document.createElement(`div`);e.className=`dbb-frame`,e.style.zIndex=`46`;let t=document.createElement(`div`);t.className=`dbb-chrome`;let n=document.createElement(`div`);n.className=`dbb-stage`;let r=document.createElement(`div`);r.className=`dbb-pages`;let i=document.createElement(`div`);i.className=`dbb-toast-host`,n.append(r,i);let a=document.createElement(`div`);a.className=`dbb-overlay`,e.append(t,n,a),document.body.append(e);let o=!1;return{frame:e,chrome:t,pages:r,toasts:i,overlay:a,place:t=>{if(t===null){e.classList.remove(`is-visible`),o=!1;return}e.classList.add(`is-visible`),e.style.left=`${Math.round(t.left)}px`,e.style.top=`${Math.round(t.top)}px`,e.style.width=`${Math.round(t.width)}px`,e.style.height=`${Math.round(t.height)}px`,o=!0},get visible(){return o},dispose(){a.replaceChildren(),r.replaceChildren(),e.remove(),o=!1}}}function yf(){let e=window?.dshDesktop?.browser;return typeof e?.acquire==`function`&&typeof e.release==`function`?e:void 0}function bf(e){return e instanceof Error?e.message:String(e)}var xf=class{state={phase:`idle`,lease:``,url:``,title:``,loading:!1,error:``,canGoBack:!1,canGoForward:!1};options;element;ready=!1;firstDocument=!0;pendingUrl;zoom;disposers=[];disposed=!1;constructor(e){this.options=e,this.zoom=e.zoom}snapshot(){return this.state}get webview(){return this.element}async attach(e){if(this.disposed)return;if(this.element!==void 0){await this.navigate(e);return}let t=yf();if(t===void 0){this.patch({phase:`failed`,error:`desktop bridge unavailable`});return}this.patch({phase:`acquiring`,error:``,url:e});let n;try{n=await t.acquire(this.options.workspace)}catch(e){this.patch({phase:`failed`,loading:!1,error:bf(e)});return}if(this.disposed){await t.release(n.lease).catch(()=>void 0);return}this.patch({lease:n.lease});let r=document.createElement(`webview`);r.className=`dbb-page`,r.setAttribute(`name`,n.lease),r.setAttribute(`partition`,n.partition),r.setAttribute(`allowpopups`,``),r.setAttribute(`src`,`about:blank#${n.lease}`),r.dataset.dbBoardBrowser=`webview`,this.element=r,this.bind(r,t,n.lease),this.options.host.append(r),this.pendingUrl=e,this.log(`lease ${n.lease.slice(0,8)} acquired`)}async navigate(e){let t=this.element;if(t===void 0){await this.attach(e);return}if(!this.ready){this.pendingUrl=e;return}this.patch({error:``,loading:!0});try{await t.loadURL(e)}catch(e){this.patch({phase:`failed`,loading:!1,error:bf(e)})}}reload(){try{this.element?.reload()}catch(e){this.log(`reload failed: ${bf(e)}`)}}back(){try{this.element?.canGoBack()===!0&&this.element.goBack()}catch(e){this.log(`back failed: ${bf(e)}`)}}forward(){try{this.element?.canGoForward()===!0&&this.element.goForward()}catch(e){this.log(`forward failed: ${bf(e)}`)}}stop(){try{this.element?.stop()}catch(e){this.log(`stop failed: ${bf(e)}`)}}setVisible(e){let t=this.element;t!==void 0&&(t.style.visibility=e?`visible`:`hidden`,t.style.pointerEvents=e?`auto`:`none`)}applyZoom(e){this.zoom=e;try{this.element?.setZoomFactor(e)}catch(e){this.log(`zoom failed: ${bf(e)}`)}}find(e,t,n=!1){let r=this.element;if(r!==void 0)try{if(e.length===0){r.stopFindInPage(`clearSelection`);return}r.findInPage(e,{forward:t,findNext:n})}catch(e){this.log(`find failed: ${bf(e)}`)}}stopFind(){try{this.element?.stopFindInPage(`clearSelection`)}catch(e){this.log(`stopFind failed: ${bf(e)}`)}}async evaluate(e){let t=this.element;if(t===void 0||!this.ready)throw Error(`guest not ready`);return t.executeJavaScript(e,!1)}async capture(e){let t=this.element;if(t===void 0||!this.ready)throw Error(`guest not ready`);let n={x:Math.max(0,Math.floor(e.x)),y:Math.max(0,Math.floor(e.y)),width:Math.max(1,Math.floor(e.width)),height:Math.max(1,Math.floor(e.height))};return(await t.capturePage(n)).toDataURL()}viewportSize(){let e=this.element;if(e===void 0)return{width:0,height:0};let t=e.getBoundingClientRect();return{width:t.width,height:t.height}}zoomFactor(){return this.zoom}async rebuild(){let e=this.state.url;await this.detach(),this.firstDocument=!0,e.length>0&&await this.attach(e)}async dispose(){this.disposed||(this.disposed=!0,await this.detach())}async detach(){let e=this.element,t=this.state.lease;for(this.element=void 0,this.ready=!1,this.pendingUrl=void 0;this.disposers.length>0;)this.disposers.pop()?.();e?.remove(),t.length>0&&await yf()?.release(t).catch(e=>{this.log(`release failed: ${bf(e)}`)}),this.patch({phase:`closed`,lease:``,loading:!1,title:``})}bind(e,t,n){let r=(t,n)=>{e.addEventListener(t,n),this.disposers.push(()=>{e.removeEventListener(t,n)})};r(`dom-ready`,()=>{if(this.ready=!0,this.firstDocument){this.firstDocument=!1;try{e.clearHistory()}catch(e){this.log(`clearHistory failed: ${bf(e)}`)}}try{e.setZoomFactor(this.zoom)}catch(e){this.log(`zoom failed: ${bf(e)}`)}this.state.phase!==`attached`&&this.patch({phase:`attached`}),this.loadPending()}),r(`did-navigate`,()=>{this.observe(!0)}),r(`did-navigate-in-page`,()=>{this.observe(!0)}),r(`page-title-updated`,()=>{this.observe(!1)}),r(`did-start-loading`,()=>{this.patch({loading:!0})}),r(`did-stop-loading`,()=>{this.patch({loading:!1})}),r(`did-fail-load`,e=>{let t=e;t.isMainFrame!==!1&&t.errorCode!==-3&&(this.patch({phase:`failed`,loading:!1,error:`${t.errorCode??`?`} ${t.errorDescription??``}`.trim()}),this.log(`did-fail-load ${t.errorCode} ${t.errorDescription??``}`))}),r(`found-in-page`,e=>{let t=e,n=t.result?.matches??0,r=t.result?.activeMatchOrdinal??0;this.options.onFind?.(n,r)});for(let e of[`render-process-gone`,`destroyed`])r(e,()=>{this.patch({phase:`failed`,loading:!1,error:`guest ${e}`}),this.log(`guest ${e}`)});this.disposers.push(t.onOpenRequested(n,e=>{this.options.onOpenRequested?.(e)}))}observe(e){let t=this.element;if(t===void 0)return;let n=``,r=``;try{n=t.getURL(),r=t.getTitle()}catch(e){this.log(`address read failed: ${bf(e)}`);return}if(rf(n,this.state.lease))return;let i=!1,a=!1;try{i=t.canGoBack(),a=t.canGoForward()}catch{}this.patch({url:n,title:r,canGoBack:i,canGoForward:a}),e&&this.options.onCommit(n,r)}async loadPending(){let e=this.element,t=this.pendingUrl;if(!(e===void 0||t===void 0)){this.pendingUrl=void 0,this.patch({error:``,loading:!0});try{await e.loadURL(t)}catch(e){this.patch({phase:`failed`,loading:!1,error:bf(e)})}}}patch(e){let t=!1,n={...this.state};for(let r of Object.keys(e)){let i=e[r];i===void 0||Object.is(i,this.state[r])||(Object.assign(n,{[r]:i}),t=!0)}t&&(this.state=n,this.options.onState(this.state))}log(e){this.options.log?.(e)}};function Sf(e,t,n=500){if(t.url.length===0)return[...e];let r=e.filter(e=>e.url!==t.url);return r.unshift(t),r.slice(0,n)}function Cf(e,t,n=200){return e.find(e=>e.url===t.url)===void 0?t.url.length===0?[...e]:[t,...e].slice(0,n):e.filter(e=>e.url!==t.url)}function wf(e,t){if(!Array.isArray(e))return[];let n=[];for(let r of e){if(typeof r!=`object`||!r)continue;let{url:e,title:i,at:a}=r;if(!(typeof e!=`string`||e.length===0)&&typeof i==`string`&&!(typeof a!=`number`||!Number.isFinite(a))&&(n.push({url:e,title:i,at:a}),n.length>=t))break}return n}const Tf=`db-browser.tabs.v1`,Ef=`db-browser.history.v1`,Df=`db-browser.bookmarks.v1`,Of=`db-browser.placement.v1`;function kf(){let e=typeof window>`u`?1024:window.innerWidth,t=typeof window>`u`?768:window.innerHeight,n=Math.min(720,Math.max(360,Math.round(e*.42))),r=Math.min(560,Math.max(260,Math.round(t*.62)));return{left:Math.max(16,e-n-28),top:Math.max(72,Math.round(t*.12)),width:n,height:r}}function Af(e){let t=typeof window>`u`?1024:window.innerWidth,n=typeof window>`u`?768:window.innerHeight,r=Math.min(Math.max(e.width,360),Math.max(360,t-16)),i=Math.min(Math.max(e.height,260),Math.max(260,n-16)),a=Math.min(Math.max(e.left,8),Math.max(8,t-r-8)),o=Math.min(Math.max(e.top,8),Math.max(8,n-i-8));return{left:Math.round(a),top:Math.round(o),width:Math.round(r),height:Math.round(i)}}function jf(e){let t=typeof window>`u`?1280:window.innerWidth,n=Math.max(280,Math.round(t*.72));return Math.round(Math.min(Math.max(e,280),n))}function Mf(e,t){if(e!==null)try{let n=e.getItem(t);return n===null||n.length===0?void 0:JSON.parse(n)}catch{return}}function Nf(e,t,n){if(e!==null)try{e.setItem(t,JSON.stringify(n))}catch{}}function Pf(e){if(typeof e!=`object`||!e)return null;let t=e;if(!Array.isArray(t.tabs))return null;let n=[];for(let e of t.tabs){if(typeof e!=`object`||!e)continue;let t=e;if(typeof t.url!=`string`||typeof t.workspace!=`string`||t.workspace.length===0)continue;let r=typeof t.zoom==`number`&&Number.isFinite(t.zoom)?t.zoom:1;if(n.push({url:t.url,title:typeof t.title==`string`?t.title:``,workspace:t.workspace,zoom:r}),n.length>=5)break}if(n.length===0)return null;let r=[],i=n.map(e=>{let t=Gd(r);return r.push(t),{...Kd(t,e.workspace,e.url,e.zoom),title:e.title}}),a=typeof t.activeIndex==`number`&&Number.isInteger(t.activeIndex)?t.activeIndex:0;return{tabs:i,activeIndex:Math.min(Math.max(a,0),i.length-1)}}var Ff=class{state;listeners=new Set;storage;timer=null;noticeSeq=0;constructor(e){this.storage=e,this.state={open:!1,mode:`split`,float:kf(),splitWidth:null,tabSet:Wd(),find:{open:!1,query:``,matches:0,active:0},annotation:{running:!1,target:null,pending:null},targets:[],history:[],bookmarks:[],notice:null},this.restore()}get=()=>this.state;subscribe=e=>(this.listeners.add(e),()=>{this.listeners.delete(e)});patch(e){let t=!1,n={...this.state};for(let r of Object.keys(e)){let i=e[r];i===void 0||Object.is(i,this.state[r])||(Object.assign(n,{[r]:i}),t=!0)}if(t){this.state=n;for(let e of[...this.listeners])e();this.scheduleSave()}}setTabs(e){this.patch({tabSet:e})}patchTab(e,t){let n=Xd(this.state.tabSet,e,t);n!==this.state.tabSet&&this.patch({tabSet:n})}addTab(e,t){let n=this.state.tabSet,r=Kd(Gd(n.tabs.map(e=>e.id)),e,t,1),i=qd(n,r,5);return i===null?null:(this.patch({tabSet:i}),r)}closeTab(e){let t=Jd(this.state.tabSet,e);t!==this.state.tabSet&&this.patch({tabSet:t})}activateTab(e){let t=Yd(this.state.tabSet,e);t!==this.state.tabSet&&this.patch({tabSet:t})}reopenTab(){let e=Zd(this.state.tabSet,5);return e===null?!1:(this.patch({tabSet:e}),!0)}rememberVisit(e,t){e.length!==0&&this.patch({history:Sf(this.state.history,{url:e,title:t,at:Date.now()},500)})}toggleBookmark(e,t){e.length!==0&&this.patch({bookmarks:Cf(this.state.bookmarks,{url:e,title:t,at:Date.now()},200)})}setTargets(e){e.length===this.state.targets.length&&e.every((e,t)=>e.key===this.state.targets[t]?.key&&e.label===this.state.targets[t]?.label)||this.patch({targets:e})}clearHistory(){this.patch({history:[]})}notice(e,t=`info`){e.length!==0&&(this.noticeSeq+=1,this.patch({notice:{id:this.noticeSeq,text:e,tone:t}}))}clearNotice(e){this.state.notice?.id===e&&this.patch({notice:null})}flush(){this.timer!==null&&(clearTimeout(this.timer),this.timer=null);let{tabSet:e,mode:t,float:n,splitWidth:r,history:i,bookmarks:a}=this.state;if(e.tabs.length===0&&i.length===0&&a.length===0){for(let e of[Tf,Of,Ef,Df])this.storage?.removeItem(e);return}Nf(this.storage,Tf,{activeIndex:Math.max(0,e.tabs.findIndex(t=>t.id===e.activeId)),tabs:e.tabs.map(e=>({url:e.url,title:e.title,workspace:e.workspace,zoom:e.zoom}))}),Nf(this.storage,Of,{mode:t,float:n,splitWidth:r}),Nf(this.storage,Ef,i),Nf(this.storage,Df,a)}restore(){let e=Pf(Mf(this.storage,Tf));if(e!==null){let t={tabs:e.tabs,activeId:e.tabs[e.activeIndex].id,closed:[]};this.state={...this.state,tabSet:t}}let t=Mf(this.storage,Of);if(typeof t==`object`&&t){let e=t,n=e.mode===`float`?`float`:`split`,r=e.splitWidth,i=typeof r==`number`&&Number.isFinite(r)?jf(r):null,a=e.float;if(typeof a==`object`&&a){let{left:e,top:t,width:r,height:o}=a;[e,t,r,o].every(e=>typeof e==`number`&&Number.isFinite(e))?this.state={...this.state,mode:n,splitWidth:i,float:Af({left:e,top:t,width:r,height:o})}:this.state={...this.state,mode:n,splitWidth:i}}else this.state={...this.state,mode:n,splitWidth:i}}this.state={...this.state,history:wf(Mf(this.storage,Ef),500),bookmarks:wf(Mf(this.storage,Df),200)}}scheduleSave(){this.storage!==null&&(this.timer!==null&&clearTimeout(this.timer),this.timer=setTimeout(()=>{this.timer=null,this.flush()},400))}};const If=`__dshBoardInspectV1`;function Lf(e){return String.raw`(function () {
  'use strict'
  var KEY = '${If}'
  var RESULT = '${`__dshBoardAnnotation`}'
  var LABELS = ${JSON.stringify(e)}
  var CSS = ${JSON.stringify(`#__dshBoardNote {
  position: fixed;
  left: 0;
  top: 0;
  z-index: 2147483001;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: min(600px, calc(100vw - 20px));
  padding: 10px 10px 8px;
  background: #fff;
  color: #111827;
  font: 13px/1.55 -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
  border: 1px solid #e2e6ee;
  border-radius: 12px;
  box-shadow: 0 18px 44px rgba(15, 23, 42, .2), 0 2px 8px rgba(15, 23, 42, .08);
  transition: border-color .12s ease;
}
#__dshBoardNote:focus-within { border-color: #b9c8ef; }
#__dshBoardNote textarea {
  display: block;
  width: 100%;
  box-sizing: border-box;
  min-height: 21px;
  max-height: 240px;
  margin: 0;
  padding: 2px 1px;
  border: 0;
  outline: 0;
  resize: none;
  overflow-y: auto;
  background: transparent;
  color: inherit;
  font: inherit;
}
#__dshBoardNote textarea::placeholder { color: #98a1b1; }
#__dshBoardNote .db-note-foot { display: flex; align-items: center; gap: 6px; }
#__dshBoardNote .db-note-shot {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding: 3px 7px 3px 3px;
  border-radius: 7px;
  color: #5b6472;
  font-size: 12px;
  cursor: pointer;
  user-select: none;
}
#__dshBoardNote .db-note-shot > span:last-child {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
#__dshBoardNote .db-note-shot:hover { background: #f3f6fb; }
#__dshBoardNote .db-note-shot input { position: absolute; opacity: 0; pointer-events: none; }
#__dshBoardNote .db-note-box {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  border: 1px solid #c8cfdc;
  border-radius: 4px;
  background: #fff;
  transition: background .12s ease, border-color .12s ease;
}
#__dshBoardNote .db-note-box::after {
  content: '';
  width: 7px;
  height: 4px;
  border-left: 2px solid #fff;
  border-bottom: 2px solid #fff;
  transform: rotate(-45deg) translateY(-1px);
  opacity: 0;
}
#__dshBoardNote .db-note-shot input:checked + .db-note-box {
  background: #2f6fed;
  border-color: #2f6fed;
}
#__dshBoardNote .db-note-shot input:checked + .db-note-box::after { opacity: 1; }
#__dshBoardNote .db-note-shot input:focus-visible + .db-note-box {
  box-shadow: 0 0 0 3px rgba(47, 111, 237, .25);
}
#__dshBoardNote .db-note-spacer { flex: 1; }
#__dshBoardNote button { flex: none; font: inherit; border: 0; cursor: pointer; }
#__dshBoardNote .db-note-cancel {
  padding: 5px 9px;
  border-radius: 7px;
  background: transparent;
  color: #5b6472;
  font-size: 12px;
}
#__dshBoardNote .db-note-cancel:hover { background: #f3f6fb; color: #111827; }
#__dshBoardNote .db-note-submit {
  padding: 5px 12px;
  border-radius: 8px;
  background: #2f6fed;
  color: #fff;
  font-size: 12.5px;
  font-weight: 500;
  box-shadow: 0 1px 2px rgba(15, 23, 42, .18);
}
#__dshBoardNote .db-note-submit:hover { background: #2560d8; }
#__dshBoardNote .db-note-submit:active { background: #1f55c0; }
`)}
  var own = ['__dshBoardBox', '__dshBoardNote']
  if (window[KEY]) return 'already-installed'
  var active = false
  var selected = null
  var box = null
  var note = null
  var concealed = false

  function mine(node) {
    for (var i = 0; i < own.length; i += 1) {
      if (node instanceof Element && node.closest('#' + own[i]) !== null) return true
    }
    return false
  }

  function selectorOf(el) {
    var parts = []
    var node = el
    while (node && node.nodeType === 1 && parts.length < 8) {
      var part = node.tagName.toLowerCase()
      if (node.id) {
        parts.unshift(part + '#' + node.id)
        break
      }
      var cls = typeof node.className === 'string' ? node.className.trim().split(/\s+/).filter(Boolean).slice(0, 2) : []
      if (cls.length > 0) part += '.' + cls.join('.')
      var parent = node.parentElement
      if (parent) {
        var same = Array.prototype.filter.call(parent.children, function (child) {
          return child.tagName === node.tagName
        })
        if (same.length > 1) part += ':nth-of-type(' + (same.indexOf(node) + 1) + ')'
      }
      parts.unshift(part)
      node = parent
    }
    return parts.join(' > ')
  }

  function ensureBox() {
    if (box !== null) return box
    box = document.createElement('div')
    box.id = '__dshBoardBox'
    box.style.cssText = [
      'position:fixed', 'pointer-events:none', 'z-index:2147483000',
      'border:2px solid #4c8dff', 'background:rgba(76,141,255,.14)',
      'border-radius:3px', 'display:none', 'box-sizing:border-box', 'transition:none'
    ].join(';')
    document.documentElement.appendChild(box)
    return box
  }

  function paint(target) {
    var rect = target.getBoundingClientRect()
    var element = ensureBox()
    if (concealed) return
    element.style.display = 'block'
    element.style.left = rect.left + 'px'
    element.style.top = rect.top + 'px'
    element.style.width = rect.width + 'px'
    element.style.height = rect.height + 'px'
  }

  function hideBox() {
    if (box !== null) box.style.display = 'none'
  }

  function closeNote() {
    if (note !== null) {
      note.remove()
      note = null
    }
    selected = null
  }

  function stop() {
    active = false
    hideBox()
    closeNote()
    document.removeEventListener('mousemove', onMove, true)
    document.removeEventListener('click', onClick, true)
    document.removeEventListener('keydown', onKey, true)
  }

  function commit(area, shot, el) {
    var rect = el.getBoundingClientRect()
    var payload = {
      url: location.href,
      title: document.title,
      selector: selectorOf(el),
      tagName: el.tagName.toLowerCase(),
      text: (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 400),
      note: String(area.value || '').slice(0, 2000),
      shot: shot === true,
      rect: { x: rect.left, y: rect.top, width: rect.width, height: rect.height },
      viewport: { width: window.innerWidth, height: window.innerHeight }
    }
    window[RESULT] = payload
    stop()
    return payload
  }

  function ensureNoteStyle() {
    if (document.getElementById('__dshBoardNoteStyle') !== null) return
    var style = document.createElement('style')
    style.id = '__dshBoardNoteStyle'
    style.textContent = CSS
    document.documentElement.appendChild(style)
  }

  // Follow the note's line count, up to a ceiling; the popover is re-placed so
  // it keeps flipping inside the viewport while it grows.
  function growNote(area, panel, at) {
    area.style.height = 'auto'
    area.style.height = Math.min(240, Math.max(21, area.scrollHeight || 21)) + 'px'
    place(panel, at)
  }

  function showNote(el, at) {
    closeNote()
    selected = el
    ensureNoteStyle()
    var panel = document.createElement('div')
    panel.id = '__dshBoardNote'
    var area = document.createElement('textarea')
    area.rows = 1
    area.placeholder = LABELS.placeholder
    var foot = document.createElement('div')
    foot.className = 'db-note-foot'
    var shotRow = document.createElement('label')
    shotRow.className = 'db-note-shot'
    var shotBox = document.createElement('input')
    shotBox.type = 'checkbox'
    var shotMark = document.createElement('span')
    shotMark.className = 'db-note-box'
    var shotText = document.createElement('span')
    shotText.textContent = LABELS.shot
    shotRow.appendChild(shotBox)
    shotRow.appendChild(shotMark)
    shotRow.appendChild(shotText)
    var spacer = document.createElement('span')
    spacer.className = 'db-note-spacer'
    var cancel = document.createElement('button')
    cancel.type = 'button'
    cancel.className = 'db-note-cancel'
    cancel.textContent = LABELS.cancel
    var submit = document.createElement('button')
    submit.type = 'button'
    submit.className = 'db-note-submit'
    submit.textContent = LABELS.submit
    cancel.addEventListener('click', function (event) { event.stopPropagation(); stop() })
    submit.addEventListener('click', function (event) {
      event.stopPropagation()
      commit(area, shotBox.checked, el)
    })
    area.addEventListener('keydown', function (event) {
      event.stopPropagation()
      if (event.key === 'Escape') { event.preventDefault(); stop(); return }
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault()
        submit.click()
      }
    })
    area.addEventListener('input', function () { growNote(area, panel, at) })
    foot.appendChild(shotRow)
    foot.appendChild(spacer)
    foot.appendChild(cancel)
    foot.appendChild(submit)
    panel.appendChild(area)
    panel.appendChild(foot)
    document.documentElement.appendChild(panel)
    note = panel
    place(panel, at)
    growNote(area, panel, at)
    area.focus()
  }

  // Beside the click, not beside the element: a box that fills the page would
  // otherwise push its own note off screen. Flipped to stay inside the viewport.
  function place(panel, at) {
    var gap = 8
    var width = panel.offsetWidth
    var height = panel.offsetHeight
    var x = at.x + gap
    var y = at.y + gap
    if (x + width > window.innerWidth - gap) x = Math.max(gap, at.x - width - gap)
    if (y + height > window.innerHeight - gap) y = Math.max(gap, at.y - height - gap)
    panel.style.left = Math.round(x) + 'px'
    panel.style.top = Math.round(y) + 'px'
  }

  function onMove(event) {
    if (!active || selected !== null) return
    var target = document.elementFromPoint(event.clientX, event.clientY)
    if (target === null || mine(target) || target === document.documentElement || target === document.body) {
      hideBox()
      return
    }
    paint(target)
  }

  function onClick(event) {
    if (!active) return
    // Clicks inside the popover belong to it, not to the page.
    if (mine(event.target)) return
    var target = document.elementFromPoint(event.clientX, event.clientY)
    if (target === null || target === document.documentElement || target === document.body) return
    // The popover sits above the pointer, so the page element under it is not
    // the one being pointed at.
    if (mine(target)) return
    event.preventDefault()
    event.stopPropagation()
    // A click while the popover is open retargets it to what is under the pointer.
    paint(target)
    showNote(target, { x: event.clientX, y: event.clientY })
  }

  function onKey(event) {
    if (event.key !== 'Escape') return
    event.preventDefault()
    stop()
  }

  window[KEY] = {
    start: function () {
      active = true
      selected = null
      document.addEventListener('mousemove', onMove, true)
      document.addEventListener('click', onClick, true)
      document.addEventListener('keydown', onKey, true)
      return 'started'
    },
    stop: function () { stop(); return 'stopped' },
    state: function () { return { active: active, selected: selected !== null } },
    consume: function () {
      var payload = window[RESULT] || null
      window[RESULT] = null
      return payload
    },
    conceal: function () {
      concealed = true
      if (box !== null) box.style.display = 'none'
      if (note !== null) note.style.visibility = 'hidden'
      return 'concealed'
    },
    reveal: function () {
      concealed = false
      if (note !== null) note.style.visibility = 'visible'
      if (selected !== null) paint(selected)
      return 'revealed'
    }
  }
  return 'installed'
})()`}async function Rf(e,t){if(await e.evaluate(`typeof window.${If} === 'object'`)===!0)return!0;let n=await e.evaluate(Lf(t));return n===`installed`||n===`already-installed`}async function zf(e,t){try{return await Rf(e,t)?await e.evaluate(`window.${If}.start()`)===`started`:!1}catch{return!1}}async function Bf(e){try{await e.evaluate(`window.${If} ? window.${If}.stop() : 'absent'`)}catch{}}async function Vf(e){try{return await e.evaluate(`window.${If} ? window.${If}.state().active : false`)===!0}catch{return!1}}async function Hf(e){let t;try{t=await e.evaluate(`window.${If} ? window.${If}.consume() : null`)}catch{return{kind:`none`}}if(t==null)return{kind:`none`};let n=Gf(t);return n===null?{kind:`invalid`}:{kind:`payload`,payload:n}}async function Uf(e){try{await e.evaluate(`window.${If} ? window.${If}.conceal() : 'absent'`)}catch{}}async function Wf(e){try{await e.evaluate(`window.${If} ? window.${If}.reveal() : 'absent'`)}catch{}}function Gf(e){if(typeof e!=`object`||!e)return null;let{url:t,title:n,selector:r,tagName:i,text:a,note:o,shot:s,rect:c,viewport:l}=e;if(typeof t!=`string`||typeof n!=`string`||typeof r!=`string`||r.length===0||typeof i!=`string`||typeof a!=`string`||typeof o!=`string`)return null;let u=Kf(c),d=qf(l);return u===null||d===null?null:{url:t,title:n,selector:r,tagName:i,text:a,note:o,shot:s===!0,rect:u,viewport:d}}function Kf(e){if(typeof e!=`object`||!e)return null;let{x:t,y:n,width:r,height:i}=e;return[t,n,r,i].every(e=>typeof e==`number`&&Number.isFinite(e))?{x:t,y:n,width:r,height:i}:null}function qf(e){if(typeof e!=`object`||!e)return null;let{width:t,height:n}=e;return typeof t!=`number`||!Number.isFinite(t)||typeof n!=`number`||!Number.isFinite(n)?null:{width:t,height:n}}function Jf(e,t=null){let{rect:n,viewport:r}=e,i=r.width===0?0:Math.round(n.x/r.width*100),a=r.height===0?0:Math.round(n.y/r.height*100),o=i<=33?`left`:i>=67?`right`:`center`,s=a<=33?`top`:a>=67?`bottom`:`middle`,c=[`<page_annotation>`,`url: ${e.url.slice(0,1e3)}`,`title: ${e.title.length>0?e.title.slice(0,200):`(untitled)`}`,`element: ${e.selector}`,`element_text: ${e.text.length>0?e.text:`(none)`}`,`box: ${Math.round(n.width)}x${Math.round(n.height)}px at ${o} ${i}% / ${s} ${a}% of ${r.width}x${r.height}`];if(t!==null){let n=e.text.length>0?`${e.selector} (${e.text.slice(0,80)})`:e.selector;c.push(`screenshot: ${t} — attached to this message, cropped to ${n}`)}return c.push(`note: ${e.note.length>0?e.note:`(none)`}`),c.push(`</page_annotation>`),`${c.join(`
`)}\n`}function Yf(e){let t=e.note.replace(/\s+/gu,` `).trim(),n=e.text.replace(/\s+/gu,` `).trim(),r=t.length>0?t:n.length>0?n:e.selector;return r.length>32?`${r.slice(0,32)}…`:r}function Xf(e){let t=e=>String(e).padStart(2,`0`);return`annotation-${e.getFullYear()}${t(e.getMonth()+1)}${t(e.getDate())}-${t(e.getHours())}${t(e.getMinutes())}${t(e.getSeconds())}.png`}function Zf(e,t,n){let r=t>0?t:1,i=Math.min(Math.max(0,e.x*r),Math.max(0,n.width-1)),a=Math.min(Math.max(0,e.y*r),Math.max(0,n.height-1));return{x:i,y:a,width:Math.min(Math.max(1,e.width*r),Math.max(1,n.width-i)),height:Math.min(Math.max(1,e.height*r),Math.max(1,n.height-a))}}const Qf=(()=>{try{let e=require("react-dom/client");return typeof e?.createRoot==`function`?e.createRoot:null}catch{return null}})();function $f(e){return new ep(e)}var ep=class{options;store;guests=new Map;targets=new Map;carrier;root;mounted=!1;panelRect=null;workspace=`dispatch-board`;reconciling=!1;noticeTimer=null;dockTimer=null;annotateTimer=null;annotateTab=``;disposed=!1;constructor(e){this.options=e,this.store=new Ff(ap()),this.store.subscribe(this.onStoreChange)}subscribe=e=>this.store.subscribe(e);get=()=>this.store.get();available(){return yf()!==void 0&&Qf!==null}open(e){if(!this.disposed){if(!this.available()){this.tell(this.options.t(`browserUnsupported`),`warn`);return}this.ensureMounted()&&(this.store.patch({open:!0,...e===void 0?{}:{mode:e}}),this.reconcile())}}toggle(){this.store.get().open?this.hide():this.open()}hide(){this.closeFind(),this.store.get().annotation.running&&this.stopAnnotation(),this.store.patch({open:!1}),this.reconcile()}place(e){this.panelRect=e,e!==null&&this.dockTimer!==null&&(clearTimeout(this.dockTimer),this.dockTimer=null),this.reconcile()}setWorkspace(e){e.length!==0&&(this.workspace=e)}registerTarget(e){return this.targets.set(e.key,e),this.publishTargets(),()=>{this.targets.get(e.key)===e&&(this.targets.delete(e.key),this.publishTargets())}}startAnnotation(e){let t=this.store.get(),n=Qd(t.tabSet);if(n===void 0){this.tell(this.options.t(`browserNoTab`),`warn`);return}let r=this.guests.get(n.id);if(r===void 0){this.tell(this.options.t(`browserNoPage`),`warn`);return}this.store.patch({annotation:{running:!0,target:e??null,pending:t.annotation.pending}}),zf(r,this.annotatorLabels()).then(e=>{if(!e){this.store.patch({annotation:{running:!1,target:null,pending:this.store.get().annotation.pending}}),this.tell(this.options.t(`browserNoGuest`),`warn`);return}this.annotateTab=n.id,this.startPolling()})}dispose(){if(!this.disposed){this.disposed=!0,this.stopPolling(),this.noticeTimer!==null&&clearTimeout(this.noticeTimer),this.noticeTimer=null,this.dockTimer!==null&&clearTimeout(this.dockTimer),this.dockTimer=null,this.store.flush(),this.root?.unmount(),this.root=void 0,this.mounted=!1;for(let e of this.guests.values())e.dispose();this.guests.clear(),this.carrier?.dispose(),this.carrier=void 0}}setMode(e){let t=this.store.get();if(e===t.mode)return;if(e===`split`){let e=this.panelRect!==null;if(this.store.patch({mode:`split`}),this.reconcile(),e)return;this.options.selectPanel(),this.dockTimer!==null&&clearTimeout(this.dockTimer),this.dockTimer=setTimeout(()=>{this.dockTimer=null,!(this.panelRect!==null||this.store.get().mode!==`split`)&&(this.store.patch({mode:`float`}),this.tell(this.options.t(`browserPanelMissing`),`warn`))},800);return}let n=this.panelRect??t.float;this.store.patch({mode:`float`,float:Af(n)}),this.reconcile()}newTab(){if(this.store.get().tabSet.tabs.length>=5){this.tell(this.options.t(`browserTabLimit`,{n:5}),`warn`);return}this.store.addTab(this.workspace,``),this.reconcile()}activate(e){this.store.activateTab(e),this.reconcile()}closeTab(e){let t=this.store.get().tabSet.tabs;if(t.length===1&&t[0]?.id===e){this.hide(),this.store.closeTab(e);return}this.store.closeTab(e),this.reconcile()}reopenTab(){if(!this.store.reopenTab()){this.tell(this.options.t(`browserNothingClosed`),`warn`);return}this.reconcile()}back(){this.activeGuest()?.back()}forward(){this.activeGuest()?.forward()}reload(){let e=Qd(this.store.get().tabSet);if(e===void 0)return;let t=this.guests.get(e.id);if(t===void 0){this.reconcile();return}if(e.error.length>0&&e.url.length>0){this.store.patchTab(e.id,{error:``,phase:`pending`}),t.navigate(e.url);return}t.reload()}stop(){this.activeGuest()?.stop()}rebuild(){let e=Qd(this.store.get().tabSet);if(e===void 0)return;let t=this.guests.get(e.id);if(t===void 0){this.reconcile();return}this.store.patchTab(e.id,{phase:`pending`,error:``}),t.rebuild()}navigate(e){let t=nf(e);if(t===null){this.tell(this.options.t(`browserBadAddress`),`warn`);return}let n=Qd(this.store.get().tabSet);if(n===void 0)return;let r=this.guests.get(n.id);if(r===void 0){this.store.patchTab(n.id,{url:t,error:``,phase:`pending`}),this.reconcile();return}this.store.patchTab(n.id,{url:t,error:``,loading:!0}),r.navigate(t)}pull(e){this.navigate(e)}setZoom(e){let t=Qd(this.store.get().tabSet);if(t===void 0)return;let n=ef(e);n!==t.zoom&&(this.store.patchTab(t.id,{zoom:n}),this.guests.get(t.id)?.applyZoom(n))}toggleFind(){let e=this.store.get();if(e.find.open){this.closeFind();return}this.store.patch({find:{open:!0,query:e.find.query,matches:0,active:0}})}setFindQuery(e){let t=this.store.get();t.find.query!==e&&(this.store.patch({find:{...t.find,query:e,matches:0,active:0}}),this.activeGuest()?.find(e,!0))}findNext(e){let t=this.store.get();t.find.query.length!==0&&this.activeGuest()?.find(t.find.query,e,!0)}closeFind(){this.store.get().find.open&&(this.activeGuest()?.stopFind(),this.store.patch({find:{open:!1,query:``,matches:0,active:0}}))}toggleBookmark(){let e=Qd(this.store.get().tabSet);if(e===void 0||e.url.length===0){this.tell(this.options.t(`browserNoPage`),`warn`);return}this.store.toggleBookmark(e.url,e.title)}clearHistory(){this.store.clearHistory()}stopAnnotation(){this.stopPolling();let e=this.guests.get(this.annotateTab)??this.activeGuest();e!==void 0&&Bf(e),this.annotateTab=``,this.resetAnnotation()}chooseTarget(e){let t=this.store.get().annotation.pending;if(t!==null){if(!this.writeInto(e,t)){this.tell(this.options.t(`browserAnnotationMissed`),`warn`);return}this.clearPending()}}dropPending(){this.clearPending()}dismissNotice(e){this.store.clearNotice(e)}beginDrag(e,t){let n=this.store.get(),r=e.clientX,i=e.clientY,a=document.body.style.userSelect;if(document.body.style.userSelect=`none`,n.mode===`split`){if(t!==`west`)return;let e=n.splitWidth??Math.round(this.carrier?.frame.getBoundingClientRect().width??480);this.trackPointer(t=>{this.store.patch({splitWidth:jf(e-(t.clientX-r))})},a);return}let o=n.float;this.trackPointer(e=>{let n=e.clientX-r,a=e.clientY-i,s;if(t===`move`)s={...o,left:o.left+n,top:o.top+a};else{let e=t===`west`||t===`nw`||t===`sw`,r=t===`east`||t===`ne`||t===`se`,i=t===`north`||t===`nw`||t===`ne`,c=t===`south`||t===`sw`||t===`se`;s={left:e?o.left+n:o.left,top:i?o.top+a:o.top,width:e?o.width-n:r?o.width+n:o.width,height:i?o.height-a:c?o.height+a:o.height}}this.store.patch({float:Af(s)})},a)}onStoreChange=()=>{this.reconcile()};toolbar={setMode:e=>this.setMode(e),hide:()=>this.hide(),newTab:()=>this.newTab(),activate:e=>this.activate(e),closeTab:e=>this.closeTab(e),back:()=>this.back(),forward:()=>this.forward(),reload:()=>this.reload(),stop:()=>this.stop(),rebuild:()=>this.rebuild(),navigate:e=>this.navigate(e),setZoom:e=>this.setZoom(e),toggleFind:()=>this.toggleFind(),setFindQuery:e=>this.setFindQuery(e),findNext:e=>this.findNext(e),closeFind:()=>this.closeFind(),toggleBookmark:()=>this.toggleBookmark(),pull:e=>this.pull(e),clearHistory:()=>this.clearHistory(),startAnnotation:()=>this.startAnnotation(),stopAnnotation:()=>this.stopAnnotation(),chooseTarget:e=>this.chooseTarget(e),dropPending:()=>this.dropPending(),dismissNotice:e=>this.dismissNotice(e),beginDrag:(e,t)=>this.beginDrag(e,t)};ensureMounted(){if(this.mounted)return!0;if(!this.available())return!1;let e=vf();this.carrier=e;let t=Qf?.(e.chrome);if(t==null)return e.dispose(),this.carrier=void 0,!1;this.root=t,this.mounted=!0;let n={subscribe:this.store.subscribe,get:this.store.get,actions:this.toolbar,t:this.options.t,portal:e.pages,overlay:e.overlay,toasts:e.toasts};return t.render(c.createElement(_f,n)),!0}reconcile(){if(!(this.reconciling||this.disposed)){this.reconciling=!0;try{let e=this.carrier;if(e===void 0)return;let t=this.store.get();for(let[e,n]of[...this.guests])t.tabSet.tabs.some(t=>t.id===e)||(this.guests.delete(e),n.dispose());if(!t.open){e.place(null);return}if(t.tabSet.tabs.length===0&&(this.store.addTab(this.workspace,``),t=this.store.get()),this.applyPlacement(),!e.visible)return;for(let e of t.tabSet.tabs)this.ensureGuest(e);for(let e of t.tabSet.tabs)this.guests.get(e.id)?.setVisible(e.id===t.tabSet.activeId)}finally{this.reconciling=!1}}}ensureGuest(e){let t=this.guests.get(e.id);if(t!==void 0)return t;let n=this.carrier;if(n===void 0||e.url.length===0)return;let r=new xf({workspace:e.workspace,host:n.pages,zoom:e.zoom,onState:t=>{this.store.patchTab(e.id,{url:t.url.length>0?t.url:e.url,title:t.title,phase:ip(t.phase),loading:t.loading,error:t.error,canGoBack:t.canGoBack,canGoForward:t.canGoForward})},onCommit:(t,n)=>{this.store.patchTab(e.id,{url:t,title:n}),this.store.rememberVisit(t,n)},onOpenRequested:e=>{let t=nf(e);if(t!==null){if(this.store.get().tabSet.tabs.length>=5){this.tell(this.options.t(`browserTabLimit`,{n:5}),`warn`);return}this.store.addTab(this.workspace,t),this.reconcile()}},onFind:(e,t)=>{let n=this.store.get().find;this.store.patch({find:{...n,matches:e,active:t}})}});return this.guests.set(e.id,r),r.attach(e.url),r}applyPlacement(){let e=this.carrier;if(e===void 0)return;let t=this.store.get();if(!t.open){e.place(null);return}if(t.mode===`float`){e.frame.classList.add(`is-float`),e.place(Af(t.float));return}e.frame.classList.remove(`is-float`),e.place(tp(this.panelRect)?this.panelRect:null)}trackPointer(e,t){let n=()=>{document.body.style.userSelect=t,window.removeEventListener(`pointermove`,e),window.removeEventListener(`pointerup`,n),window.removeEventListener(`pointercancel`,n),this.store.flush()};window.addEventListener(`pointermove`,e),window.addEventListener(`pointerup`,n),window.addEventListener(`pointercancel`,n)}activeGuest(){let e=Qd(this.store.get().tabSet);return e===void 0?void 0:this.guests.get(e.id)}startPolling(){this.stopPolling();let e=this.annotateTab;this.annotateTimer=setInterval(()=>{if(e!==this.annotateTab)return;let t=this.guests.get(e);if(t===void 0){this.stopPolling(),this.annotateTab=``,this.resetAnnotation();return}this.pollOnce(t,e)},350)}async pollOnce(e,t){let n=await Hf(e);if(n.kind===`payload`){this.stopPolling(),this.annotateTab=``,await this.commitAnnotation(e,n.payload);return}if(n.kind===`invalid`){this.stopPolling(),this.annotateTab=``,this.resetAnnotation(),this.tell(this.options.t(`browserAnnotationBroken`),`warn`);return}if(t!==this.annotateTab||await Vf(e))return;let r=await Hf(e);if(this.stopPolling(),this.annotateTab=``,r.kind===`payload`){await this.commitAnnotation(e,r.payload);return}this.resetAnnotation(),r.kind===`invalid`&&this.tell(this.options.t(`browserAnnotationBroken`),`warn`)}resetAnnotation(){let e=this.store.get();e.annotation.running&&this.store.patch({annotation:{running:!1,target:null,pending:e.annotation.pending}})}async commitAnnotation(e,t){let n=this.store.get().annotation.target??this.preferredTarget(),r=null,i=null;t.shot&&(i=Xf(new Date),r=await this.shoot(e,t,i),r===null&&(i=null,this.tell(this.options.t(`browserShotFailed`),`warn`)));let a=Jf(t,i),o=this.options.t(i===null?`browserAnnotationChip`:`browserAnnotationChipShot`,{target:Yf(t)});if(this.writeInto(rp(n),{text:a,label:o,file:r})){this.store.patch({annotation:{running:!1,target:null,pending:null}});return}this.store.patch({annotation:{running:!1,target:null,pending:{text:a,label:o,file:r}}}),this.tell(this.options.t(`browserAnnotationMissed`),`warn`)}async shoot(e,t,n){try{await Uf(e),await new Promise(e=>{window.requestAnimationFrame(()=>e())});let r=await e.capture(Zf(t.rect,e.zoomFactor(),e.viewportSize())),i=await(await fetch(r)).blob();return new File([i],n,{type:`image/png`})}catch{return null}finally{Wf(e)}}writeInto(e,t){let n=this.targets.get(e);if(n===void 0)return!1;let r=n.input.current;return r==null?!1:(r.appendAnnotation({block:t.text,label:t.label,shot:t.file!==null,remove:this.options.t(`browserAnnotationRemove`)}),t.file!==null&&n.addFiles?.([t.file]),r.focus(),this.tell(this.options.t(`browserAnnotationAdded`,{target:n.label})),!0)}clearPending(){this.store.get().annotation.pending!==null&&this.store.patch({annotation:{running:!1,target:null,pending:null}})}preferredTarget(){let e=[...this.targets.keys()].filter(e=>e.startsWith(`reply:`)).pop();return e===void 0?{kind:`composer`}:{kind:`reply`,threadId:e.slice(6)}}publishTargets(){let e=[...this.targets.values()].sort((e,t)=>np(e.key)-np(t.key)).map(e=>({key:e.key,label:e.label}));this.store.setTargets(e)}annotatorLabels(){let e=this.options.t;return{placeholder:e(`annotatorNotePlaceholder`),shot:e(`annotatorShot`),submit:e(`annotatorSubmit`),cancel:e(`annotatorCancel`)}}stopPolling(){this.annotateTimer!==null&&clearInterval(this.annotateTimer),this.annotateTimer=null}tell(e,t=`info`){this.store.notice(e,t),this.noticeTimer!==null&&clearTimeout(this.noticeTimer);let n=this.store.get().notice?.id??0;this.noticeTimer=setTimeout(()=>{this.noticeTimer=null,this.store.clearNotice(n)},6e3)}};function tp(e){return e!==null&&e.width>=80&&e.height>=80}function np(e){return+(e===`composer`)}function rp(e){return e.kind===`composer`?`composer`:`reply:${e.threadId}`}function ip(e){switch(e){case`acquiring`:return`acquiring`;case`attached`:return`attached`;case`failed`:return`failed`;default:return`pending`}}function ap(){try{let e=window.localStorage,t=`db-browser.probe`;return e.setItem(t,`1`),e.removeItem(t),e}catch{return null}}const{useLayoutEffect:op,useRef:sp,useSyncExternalStore:cp}=c;function lp(e){return cp(e.subscribe,e.get)}function up(e){let{host:t,label:n,width:r}=e,i=c.useRef(t);i.current=t;let a=sp(null);return op(()=>{let e=a.current;if(e===null)return;let t=()=>{let t=e.getBoundingClientRect();i.current.place({left:t.left,top:t.top,width:t.width,height:t.height})};t();let n=new ResizeObserver(t);return n.observe(e),window.addEventListener(`resize`,t),()=>{n.disconnect(),window.removeEventListener(`resize`,t),i.current.place(null)}},[]),(0,u.jsx)(`div`,{className:`db-slot`,ref:a,"aria-label":n,style:r===null?void 0:{flexBasis:`${r}px`}})}function dp(e){return e.open&&e.mode===`split`}function fp(e){return e===void 0||e.length===0?`dispatch-board`:`cwd:${e}`}function pp(e,t){let n=null;for(let r of e)if(n=r.id,t<r.bottom)return r.id;return n}function mp(e){let t=[...e.entries()].sort((e,t)=>e[0]-t[0]).map(([,e])=>e.trim()).filter(e=>e.length>0),n=t.at(-1);if(n===void 0)return``;let r=t.length>1?t.at(-2):void 0;return n.length<400&&r!==void 0&&r.length>=200&&r.length>n.length?`${r}\n\n${n}`:n}function hp(e,t,n){let r=e.promptSeq;if(typeof r!=`number`)return;let i;for(let n of t)if(n?.type===`turn/end`&&!(typeof n.seq!=`number`||n.seq<=r)&&!(e.agentTurn!==void 0&&n.data?.turn!==e.agentTurn)){i=n;break}if(i===void 0)return;let a=new Map;for(let e of t){if(e?.type!==`assistant/message`||typeof e.seq!=`number`||e.seq<=r||e.seq>=i.seq)continue;let t=n(e);t!==``&&a.set(e.seq,t)}let o=typeof i.data?.reason?.kind==`string`?i.data.reason.kind:`completed`,s=i.data?.reason?.error?.message;return{reason:o,...typeof s==`string`&&s.length>0?{error:s}:{},answer:mp(a),endedAt:typeof i.time==`number`?i.time:Date.now()}}const gp=[`needs-input`,`running`,`failed`,`done`,`stopped`,`idle`],_p={"needs-input":0,failed:1,running:2,done:3,stopped:4};function vp(e){switch(e){case`needs-input`:return`needs-input`;case`running`:case`queued`:return`running`;case`failed`:return`failed`;case`done`:return`done`;case`stopped`:return`stopped`;default:return null}}function yp(e,t){return t===null?e:e===void 0||_p[t]<_p[e]?t:e}function bp(e){if(!Array.isArray(e))return[];let t=new Set,n=[];for(let r of e)typeof r!=`string`||r.length===0||t.has(r)||(t.add(r),n.push(r));return n}function xp(e,t){return e.includes(t)?e.slice():[...e,t]}function Sp(e,t){let n=t instanceof Set?t:new Set(t);return e.filter(e=>!n.has(e))}const Cp=1600;function wp(e,t){let n=Number.isFinite(e)?Math.round(e):200;return Math.max(200,Math.min(Number.isFinite(t)?Math.min(Cp,Math.max(200,Math.round(t))):Cp,n))}function Tp(e,t){return e.lastUsedAt>0?.5**(Math.max(0,t-e.lastUsedAt)/6048e5)*(1+Math.log2(1+Math.max(0,e.uses))):0}function Ep(e,t,n,r){let i=new Map(e.map((e,t)=>[e.workspaceId,t])),a=e=>t.get(e)??{lastUsedAt:0,uses:0},o=[...e].sort((e,t)=>{let r=a(e.workspaceId),o=a(t.workspaceId);return Tp(o,n)-Tp(r,n)||o.lastUsedAt-r.lastUsedAt||o.uses-r.uses||(i.get(e.workspaceId)??0)-(i.get(t.workspaceId)??0)});if(r===void 0||r.length===0)return o;let s=new Map(e.map(e=>[e.workspaceId,e])),c=[],l=new Set;for(let e of r){if(l.has(e))continue;let t=s.get(e);t!==void 0&&(l.add(e),c.push(t))}for(let e of o)l.has(e.workspaceId)||c.push(e);return c}function Dp(e,t,n,r){if(t===n)return e.slice();let i=e.slice(),a=i.indexOf(t);if(a<0)return i;i.splice(a,1);let o=i.indexOf(n);return o<0?e.slice():(i.splice(r?o+1:o,0,t),i)}const Op=[`open`,`done`,`dropped`],kp=[`queued`,`running`,`needs-input`,`succeeded`,`failed`,`cancelled`],Ap=[`armed`,`blocked`,`fired`,`missed`,`cancelled`],jp=new Set([`queued`,`running`,`needs-input`]),Mp={id:`builtin:standard`,name:`标准实施报告`,version:1,body:[`完成后请在最后一条消息按以下格式汇报：`,`结论：完成 / 部分完成 / 阻塞`,`改动：涉及的文件与要点`,`验证：跑过的命令与结果`,`遗留：需要我决策的事`,`交接：给下一个会话的最小上下文（目标、约束、已确认决策、关键文件、下一步）`].join(`
`)},Np=new Map([[Mp.id,Mp]]);function Pp(e){let t=Np.get(e);return t===void 0?void 0:{...t}}function Fp(e){return typeof e==`string`&&e.trim().length>0?e.trim():void 0}function Ip(e){let t=e.split(/\r?\n/).map(e=>e.trim()).find(e=>e.length>0)??e.trim();return t.length>72?`${t.slice(0,72)}…`:t}function Lp(e){let t=typeof e==`object`&&e&&!Array.isArray(e)?{...e}:{};for(let e of[`model`,`effort`,`permission`,`agentPreset`])t[e]=typeof t[e]==`string`?t[e]:``;let n=t.report!==null&&typeof t.report==`object`&&!Array.isArray(t.report)?{...t.report}:{};return n.enabled=typeof n.enabled==`boolean`?n.enabled:!0,n.templateId=typeof n.templateId==`string`&&n.templateId.length>0?n.templateId:`builtin:standard`,t.report=n,Rp(t),t}function Rp(e){let t=e.retry!==null&&typeof e.retry==`object`&&!Array.isArray(e.retry)?e.retry:{};e.retry={max:Number.isInteger(t.max)&&t.max>=0?Math.min(t.max,20):0},e.timeoutMs=Number.isInteger(e.timeoutMs)&&e.timeoutMs>=1e3&&e.timeoutMs<=864e5?e.timeoutMs:36e5,e.unattended={allowHighPermission:(e.unattended!==null&&typeof e.unattended==`object`&&!Array.isArray(e.unattended)?e.unattended:{}).allowHighPermission===!0}}function zp(e){if(typeof e!=`object`||!e||Array.isArray(e)||typeof e.id!=`string`||e.id.length===0||typeof e.goal!=`string`||e.goal.trim().length===0)return;let t=e.goal.trim(),n={...e};n.v=1,n.id=e.id,n.goal=t,n.title=Fp(e.title)??Ip(t),n.source=e.source!==null&&typeof e.source==`object`?{...e.source,kind:[`session`,`manual`,`im`].includes(e.source.kind)?e.source.kind:`manual`}:{kind:`manual`},n.createdAt=typeof e.createdAt==`number`&&Number.isFinite(e.createdAt)?e.createdAt:Date.now(),n.updatedAt=typeof e.updatedAt==`number`&&Number.isFinite(e.updatedAt)?e.updatedAt:n.createdAt,n.rerunnable=e.rerunnable===!0,n.stage=Op.includes(e.stage)?e.stage:`open`,n.policy=Lp(e.policy);for(let t of[`context`,`prohibitions`,`acceptance`])Fp(e[t])===void 0?delete n[t]:n[t]=e[t].trim();for(let t of[`workspaceId`,`workspacePath`])(typeof e[t]!=`string`||e[t].length===0)&&delete n[t];return typeof e.dueAt==`number`&&Number.isFinite(e.dueAt)||delete n.dueAt,n}function Bp(e){let t=typeof e==`object`&&e&&!Array.isArray(e)?{...e}:{};for(let e of[`model`,`effort`,`permission`,`agentPreset`])t[e]=typeof t[e]==`string`?t[e]:``;let n=t.report!==null&&typeof t.report==`object`?{...t.report}:{};return n.enabled=typeof n.enabled==`boolean`?n.enabled:!0,n.template=n.template!==null&&typeof n.template==`object`?{...n.template}:null,t.report=n,Rp(t),t}function Vp(e){if(typeof e!=`object`||!e||Array.isArray(e)||typeof e.id!=`string`||e.id.length===0||typeof e.todoId!=`string`||e.todoId.length===0)return;let t={...e};t.v=1,t.id=e.id,t.todoId=e.todoId,t.trigger=e.trigger===`schedule`||e.trigger===`retry`?e.trigger:`manual`,t.launch=e.launch===`composer`?`composer`:`direct`,t.createdAt=typeof e.createdAt==`number`&&Number.isFinite(e.createdAt)?e.createdAt:Date.now(),t.status=kp.includes(e.status)?e.status:`queued`;for(let n of[`threadId`,`startTurnId`,`sessionId`])(typeof e[n]!=`string`||e[n].length===0)&&delete t[n];t.brief=e.brief!==null&&typeof e.brief==`object`&&!Array.isArray(e.brief)?{title:typeof e.brief.title==`string`?e.brief.title:``,goal:typeof e.brief.goal==`string`?e.brief.goal:``,...[`context`,`prohibitions`,`acceptance`,`workspaceId`,`workspacePath`].reduce((t,n)=>(typeof e.brief[n]==`string`&&e.brief[n].length>0&&(t[n]=e.brief[n]),t),{})}:{title:``,goal:``},t.policy=Bp(e.policy),t.prompt=typeof e.prompt==`string`?e.prompt:``,typeof e.report==`string`?t.report=e.report:delete t.report,e.failure!==null&&typeof e.failure==`object`?t.failure={kind:typeof e.failure.kind==`string`?e.failure.kind:`failed`,message:typeof e.failure.message==`string`?e.failure.message:``}:delete t.failure;for(let n of[`startedAt`,`endedAt`,`scheduledFor`,`nextRetryAt`])typeof e[n]==`number`&&Number.isFinite(e[n])||delete t[n];if(Number.isInteger(e.retryIndex)&&e.retryIndex>=0||delete t.retryIndex,(typeof e.retryOf!=`string`||e.retryOf.length===0)&&delete t.retryOf,Array.isArray(e.steps)){let n=[];for(let t of e.steps.slice(0,20)){if(typeof t!=`object`||!t||Array.isArray(t)||typeof t.summary!=`string`)continue;let e=t.kind===`note`?`note`:t.kind===`tool`?`tool`:void 0;e!==void 0&&n.push({kind:e,...typeof t.name==`string`&&t.name.length>0?{name:t.name}:{},summary:t.summary.slice(0,200)})}t.steps=n}else delete t.steps;return t}function Hp(e){if(typeof e!=`object`||!e||Array.isArray(e)||typeof e.todoId!=`string`||e.todoId.length===0||typeof e.at!=`number`||!Number.isFinite(e.at)||!Ap.includes(e.state))return;let t={...e,v:1,todoId:e.todoId,at:e.at,state:e.state};return t.createdAt=typeof e.createdAt==`number`&&Number.isFinite(e.createdAt)?e.createdAt:Date.now(),t.updatedAt=typeof e.updatedAt==`number`&&Number.isFinite(e.updatedAt)?e.updatedAt:t.createdAt,typeof e.firedAt==`number`&&Number.isFinite(e.firedAt)||delete t.firedAt,(typeof e.runId!=`string`||e.runId.length===0)&&delete t.runId,e.reason!==null&&typeof e.reason==`object`&&!Array.isArray(e.reason)&&typeof e.reason.code==`string`&&typeof e.reason.message==`string`?t.reason={code:e.reason.code,message:e.reason.message}:delete t.reason,t}function Up(e){let t=Lp(e);return{model:t.model,effort:t.effort,permission:t.permission,agentPreset:t.agentPreset,retry:{max:t.retry.max},timeoutMs:t.timeoutMs,unattended:{allowHighPermission:t.unattended.allowHighPermission},report:{enabled:t.report.enabled,template:Pp(t.report.templateId)??null}}}function Wp(e){return{title:e.title,goal:e.goal,...e.context===void 0?{}:{context:e.context},...e.prohibitions===void 0?{}:{prohibitions:e.prohibitions},...e.acceptance===void 0?{}:{acceptance:e.acceptance},...e.workspaceId===void 0?{}:{workspaceId:e.workspaceId},...e.workspacePath===void 0?{}:{workspacePath:e.workspacePath}}}function Gp(e,t){let n=[`# 调度台待办：${e.title}`,`## 目标`,e.goal];typeof e.context==`string`&&e.context.length>0&&n.push(`## 关键上下文`,e.context),typeof e.prohibitions==`string`&&e.prohibitions.length>0&&n.push(`## 禁止项`,e.prohibitions),typeof e.acceptance==`string`&&e.acceptance.length>0&&n.push(`## 验收标准`,e.acceptance),typeof e.workspacePath==`string`&&e.workspacePath.length>0&&n.push(`## 工作区`,e.workspacePath);let r=n.join(`

`);return t.report.enabled&&t.report.template!==null&&(r+=`\n\n## 实施报告\n${t.report.template.body}`),r}function Kp(e){switch(e){case`queued`:return`queued`;case`running`:return`running`;case`needs-input`:return`needs-input`;case`done`:return`succeeded`;case`failed`:return`failed`;case`stopped`:return`cancelled`;default:return`failed`}}function qp(e,t){let n={},r=Kp(t.status);r!==e.status&&(n.status=r),typeof t.sessionId==`string`&&t.sessionId.length>0&&t.sessionId!==e.sessionId&&(n.sessionId=t.sessionId);let i=t.turns,a=i.find(t=>t.id===e.startTurnId)??i[0];if(e.startedAt===void 0&&a!==void 0){let e=a.startedAt??a.createdAt;typeof e==`number`&&Number.isFinite(e)&&(n.startedAt=e)}let o=i[i.length-1];if(o!==void 0){for(let t=i.length-1;t>=0;--t){let r=i[t]?.report;if(typeof r==`string`&&r.length>0){r!==e.report&&(n.report=r);break}}if(r===`failed`){let t={kind:typeof o.endReason==`string`&&o.endReason.length>0?o.endReason:`failed`,message:typeof o.error==`string`?o.error:``};(e.failure===void 0||e.failure.kind!==t.kind||e.failure.message!==t.message)&&(n.failure=t)}else e.failure!==void 0&&(n.failure=null)}if(r===`succeeded`||r===`failed`||r===`cancelled`){let t=o?.endedAt??e.endedAt??Date.now();e.endedAt!==t&&(n.endedAt=t)}else e.endedAt!==void 0&&(n.endedAt=null);return Object.keys(n).length===0?null:n}function Jp(e,t){let n=t.filter(t=>t.todoId===e.id).slice().sort((e,t)=>t.createdAt-e.createdAt),r=n[0],i=n.find(e=>jp.has(e.status));return e.stage===`done`?{state:`done`,...r===void 0?{}:{latestRun:r},...i===void 0?{}:{activeRun:i}}:e.stage===`dropped`?{state:`dropped`,...r===void 0?{}:{latestRun:r},...i===void 0?{}:{activeRun:i}}:i===void 0?r!==void 0&&r.status===`failed`?{state:`failed`,latestRun:r}:n.some(e=>e.status===`succeeded`)?{state:`implemented`,...r===void 0?{}:{latestRun:r}}:r!==void 0&&r.status===`cancelled`?{state:`cancelled`,latestRun:r}:r===void 0?{state:`idle`}:{state:`idle`,latestRun:r}:{state:i.status===`needs-input`?`waiting`:`running`,latestRun:r,activeRun:i}}function Yp(e){return typeof e.workspaceId==`string`&&e.workspaceId.length>0}const{useCallback:Xp,useEffect:Y,useLayoutEffect:Zp,useMemo:Qp,useRef:X,useState:Z,useSyncExternalStore:$p}=c,em=typeof l.createPortal==`function`?l.createPortal:null;function tm(e,t){if(e===null)return;let n=window.innerWidth,r=window.innerHeight,i=t?.width??0,a=Math.max(8,n-i-8),o=Math.min(Math.max(e.left,8),a),s=e.top-6-8,c=r-e.bottom-6-8,l=s>=400||s>=c,u=Math.min(400,Math.max(160,l?s:c));return l?{left:o,bottom:r-e.top+6,maxHeight:u}:{left:o,top:e.bottom+6,maxHeight:u}}let nm=null;const rm=`dispatch-board`,Q=`dispatch.board`,im=`dsh.dispatch-board.v1`,am=2500,om=12e4,sm=`dsh.dispatch-board.active-at`,cm=[0,300,900],lm=[null,`web`,`markdown`,`image`,`video`,`code`,`other`],um=[`neutral`,`info`,`success`,`warning`];function dm(e){if(typeof e!=`object`||!e)return;let t=e.text;if(typeof t==`string`?t.trim().length>0:typeof t==`object`&&t&&typeof t.en==`string`&&t.en.trim().length>0)return{text:t,tone:um.find(t=>t===e.tone)??`neutral`}}function fm(e){if(typeof e==`string`){let t=e.trim();return t.length>0?t:void 0}try{let t=nm?.ctx?.locale?.resolveText?.(e);if(typeof t==`string`&&t.trim().length>0)return t.trim()}catch{}let t=typeof e.en==`string`?e.en.trim():``;return t.length>0?t:void 0}function pm(e){if(e===void 0)return;let t=fm(e.text);return t===void 0?void 0:{text:t,tone:e.tone}}const mm=3e3,hm={fallback:{target:`preview`},link:`local-browser`,kinds:{web:{target:`default`}}},gm={defaultMode:`new`,suggestNewAbove:75,maxHandoffChars:mm,openers:hm},_m=new Set(`ts.tsx.js.jsx.mjs.cjs.vue.svelte.astro.css.scss.sass.less.json.jsonc.yaml.yml.toml.ini.conf.xml.csv.log.txt.sh.bash.zsh.ps1.bat.cmd.py.go.rs.java.kt.kts.c.h.cc.cpp.hpp.cs.php.rb.swift.dart.lua.sql.graphql.gql.proto`.split(`.`));function vm(e){let t=v_(e).toLowerCase(),n=t.lastIndexOf(`.`),r=n<0?``:t.slice(n+1);return r===`html`||r===`htm`||r===`xhtml`?`web`:r===`md`||r===`mdx`||r===`markdown`?`markdown`:m_.has(r)?`image`:h_.has(r)?`video`:_m.has(r)?`code`:`other`}function ym(e){try{let t=new URL(e).hostname.toLowerCase();return t===`localhost`||t===`::1`||t.endsWith(`.local`)||/^127\./u.test(t)||/^10\./u.test(t)||/^192\.168\./u.test(t)||/^172\.(?:1[6-9]|2\d|3[01])\./u.test(t)}catch{return!1}}function bm(e){if(!e||typeof e!=`object`)return;let t=e.target===`preview`||e.target==="default"||e.target===`app`||e.target===`reveal`?e.target:void 0;if(t===void 0)return;let n={target:t};return t===`app`&&(typeof e.appName==`string`&&e.appName.length>0&&(n.appName=e.appName),typeof e.appId==`string`&&e.appId.length>0&&(n.appId=e.appId)),n}function xm(e){let t=bm(e?.fallback)??{...hm.fallback},n={};for(let t of[`web`,`markdown`,`image`,`video`,`code`,`other`]){let r=bm(e?.kinds?.[t]);r!==void 0&&(n[t]=r)}return{fallback:t,kinds:n,link:e?.link===`browser`||e?.link===`system`?e.link:`local-browser`}}function Sm(e,t,n,r=n){let i=`${t}.${n}`;return(r===n||r.trim()===``)&&Object.hasOwn(Cm,i)?e(i):r||n}const Cm={panel:`调度台`,subtitle:`{workspaces} 个工作区 · {running} 个任务在跑`,emptyTitle:`还没有派发记录`,storageOffline:`本地库不可用（Host 半边没起来），账本改动只会留在内存里，刷新或重开就没了。请重启 DSH 或检查插件版本。`,storageImportFailed:`账本导入校验失败，没有覆盖本地缓存。下次打开会重试。`,storageWriteFailed:`写本地库失败，已停止保存；请重启 DSH 后重试。`,storageConflict:`另一个窗口也改了账本，已重新载入它的版本。`,emptyFiledTitle:`任务都收纳好了`,emptyFiledBody:`已收纳的任务在上面的工作区文件夹里；派发新任务会出现在这里。`,emptyBody:`点上方工作区卡片或输入 # 选中工作区/会话，再写任务；完成后点卡片右上角「收纳」归进工作区文件夹。`,emptyWorkspaces:`还没有工作区。点「新建工作区」选一个目录开始。`,wsNew:`新建工作区`,wsNewHint:`主目录是任务的工作目录；附加目录里的文件也能改`,wsManage:`管理`,wsManageTitle:`管理工作区`,wsManageOne:`管理 {name}`,wsMainDir:`主目录`,wsMainDirHint:`这个目录就是任务的工作目录`,wsDisplayName:`显示名称（可选）`,wsExtraDirs:`附加目录（可选）`,wsExtraDirHint:`可写：任务能改这里的文件；只读：只登记、不授权写入`,wsScopeHint:`这个工作区里打开的所有会话都会生效，包括侧边栏打开的会话`,wsAddDir:`添加目录`,wsPickDir:`选择…`,wsCreate:`创建`,wsCreated:`已添加工作区 {name}`,wsExisted:`这个目录已经登记过了，已选中`,wsDirs:`目录`,wsDirsTitle:`{name} 的目录`,wsDirsCount:`{n} 个目录`,wsDirsSaved:`已更新 {n} 个目录`,wsDirsTakeEffectHint:`保存后，之后再发起的读写就能落到这些目录；已经在跑的命令不受影响`,wsRetryDirs:`重试保存目录`,wsRename:`改名`,wsRenameTitle:`修改显示名称`,wsRenameHint:`只改显示名，目录不会移动`,wsRenamed:`已改名为 {name}`,wsRemove:`移除`,wsRemoveTitle:`移除工作区 {name}？`,wsRemoveDesc:`只从列表移除，文件夹和会话记录都保留；任务会归到「已移除的工作区」。`,wsRemoveKeep:`附加目录的配置会保留，重新登记同一个目录时自动恢复。`,wsRemoveRisk:`还有 {tasks} 个任务在跑、{cards} 张卡片。`,wsEmptyCta:`新建工作区`,wsRootRw:`可写`,wsRootRo:`只读`,wsRootMode:`目录权限`,wsRootRwHint:`任务可以修改这个目录里的文件`,wsRootRoHint:`不授权写入；任务只能看，不能改`,wsRemoveDir:`移除这个目录`,wsUnsupported:`当前版本不支持在调度台里管理工作区`,wsHostUnavailable:`Host 半边不可用，目录没能保存`,wsNameRequired:`名称不能为空`,errNameConflict:`这个名称已被占用`,errInvalidPath:`目录不存在，或不能作为工作区`,errNotFound:`这个工作区已经被删除了`,errBadRoot:`目录不可用（不存在、是软链，或只读目录落在可写范围内）`,errPickerUnavailable:`当前环境打不开系统选择器，请手动粘贴绝对路径`,errRootSame:`不能把主目录自己加成附加目录`,cancel:`取消`,save:`保存`,composerPlaceholder:`输入 # 选工作区（新开）或会话（续接），再写任务；⌘/Ctrl + Enter 发送`,noWorkspace:`先选一个工作区`,modeNew:`新开`,modeContinue:`续接`,modeFork:`分叉`,handoffNone:`新会话，不带交接`,suggestNew:`该会话上下文已 {percent}%，建议新开`,autoSession:`自动（最近会话）`,send:`派发`,replyPlaceholder:`回复这条任务，继续同一个会话…`,reply:`发送`,report:`回复`,openSession:`打开会话`,retry:`重试`,retryAttachmentsLost:`这条派发没进到会话，重发只带文字；附件需要重新贴上`,cardSetupMoved:`模型和权限在卡片底部的胶囊里改，回复框不再单独设置`,cardSetupFailed:`配置没生效：{message}`,resumeTag:`续跑第 {n} 轮`,reuseSetup:`据此新开`,reuseSetupHint:`把这张卡片的配置带进下面的对话框，并把它的会话设为交接来源`,forkFrom:`分叉`,forkConfirmAsk:`从「{title}」分叉出新会话？`,forkConfirmContext:`该会话上下文已 {percent}%`,forkConfirmAdvice:`建议交接并新开（分叉会继承整段历史）`,forkConfirmFork:`确认分叉`,forkConfirmNew:`交接并新开`,confirmCancel:`取消`,continueFrom:`继续`,running:`运行中`,queued:`排队中`,needsInput:`需要你确认`,done:`已完成`,failed:`失败`,stopped:`已停止`,queuedHint:`正在创建会话…`,runningHint:`已派发，等待结果`,liveTitle:`过程`,processToolBash:`运行命令`,processToolRead:`读取`,processToolReadImage:`读取图片`,processToolWrite:`写入`,processToolEdit:`编辑`,processToolPatch:`应用补丁`,processToolSearch:`搜索文件内容`,processToolGlob:`查找文件`,processToolWebSearch:`网页搜索`,processToolWebFetch:`网页获取`,processToolCode:`代码`,processToolTodo:`更新任务清单`,processToolPresent:`展示`,processToolAsk:`提问`,processToolGeneric:`工具调用`,processToolSkill:`加载技能`,processToolGoalCreate:`创建目标`,processToolGoalView:`查看目标`,processToolGoalUpdate:`更新目标`,processToolScheduleCreate:`创建自动化任务`,processToolScheduleList:`查看自动化任务`,processToolScheduleView:`查看自动化任务详情`,processToolScheduleEdit:`编辑自动化任务`,processToolScheduleDelete:`删除自动化任务`,processToolScheduleUpdate:`修改自动化任务`,processToolCordisInspect:`查询 Cordis 环境`,processToolCordisRun:`运行 Cordis 插件`,processToolCordisStop:`停止 Cordis 插件`,processToolCordisRemove:`移除 Cordis 插件`,processToolWorkflow:`运行工作流`,processToolRalph:`运行循环工作流`,processToolReadEvent:`读取事件`,processToolSearchEvents:`搜索事件`,processToolTraceEvent:`追踪事件`,processToolSearchSessions:`搜索会话`,processToolTraceSession:`追踪会话`,processToolListModels:`查看可用模型`,processToolSubagent:`创建子智能体`,processToolListAgents:`查看子智能体`,processToolSendMessage:`发送消息`,processToolInterruptAgent:`中断智能体`,processToolWaitAgent:`等待子智能体`,processToolListJobs:`查看后台任务`,processToolReadJob:`读取任务输出`,processToolKillJob:`取消后台任务`,processToolOpenTerminal:`创建终端`,processToolReadTerminal:`读取终端`,processToolListTerminals:`查看终端`,processToolSignalTerminal:`发送终端信号`,processToolCloseTerminal:`关闭终端`,processToolLsp:`查询代码符号`,processToolFindDefinition:`查找定义`,processToolFindReferences:`查找引用`,processToolFindImplementation:`查找实现`,processToolSymbol:`查看符号信息`,processToolSpawnTeammate:`创建队友`,processToolTeamTaskCreate:`创建团队任务`,processToolTeamTaskGet:`读取团队任务`,processToolTeamTaskUpdate:`更新团队任务`,processToolTeamTaskList:`查看团队任务`,processTodoProgress:`{done}/{total} 已完成`,processTodoAdded:`新增 {n}`,processTodoUpdated:`更新 {n}`,processTodoRemoved:`移除 {n}`,processThink:`思考`,processContext:`上下文注入`,processDetailLoading:`正在读取详情…`,processDetailFailed:`详情不可用（会话日志里找不到这一步）`,processDetailTruncated:`内容过长，已截断`,processDetailCommand:`命令参数`,processDetailInput:`输入`,processDetailOutput:`输出`,processDetailPath:`路径`,processDetailUrl:`URL`,processDetailQuery:`查询`,liveTop:`滚动到顶部`,livePageUp:`上滚一页`,livePageDown:`下滚一页`,liveBottom:`滚动到底部`,liveThinking:`深度思考中，用时 {elapsed}…`,liveResize:`拖动调整过程区高度（聚焦后 ↑/↓ 也可）`,liveHidden:`前 {n} 条已省略`,liveRunningTool:`正在执行 {name} · {elapsed}`,liveWaiting:`等你回答 · 已等 {elapsed}`,needsInputHint:`会话在等你处理，点「打开会话」`,pendingContext:`上文`,noOutput:`（本轮完成，没有文本输出）`,turnNo:`第 {n} 轮`,turnRail:`轮次导航`,turnRailJump:`跳到第 {n} 轮`,quoteAdd:`引用文本`,quoteRemove:`移除引用`,expandTurns:`展开全部 {n} 轮`,collapseTurns:`收起较早的 {n} 轮`,turnsTrimmed:`更早的 {n} 轮未保留`,turnQueuedHint:`已排队，等当前回合结束`,queueTitle:`排队 {n} 条`,queueHint:`等当前回合结束`,steerAction:`插话`,steering:`插话中…`,steerTag:`插话`,steerHint:`插进正在跑的这一轮`,steerUnavailable:`这一轮已经结束了，插话没送出去，仍排在队列里`,steerGone:`这条排队已经不在队列里了`,cancelQueued:`取消排队`,turnStopped:`（本轮已停止）`,queueLost:`排队未执行（会话已不在运行）`,trackingLost:`面板重载后没追上这一轮的收尾；会话已空闲，结果请打开会话查看`,turnFailed:`本轮出错`,sessionContinuesNote:`本轮报错，但这个会话仍在继续跑（这一轮不是这张卡派发的）；等它空闲后卡片再落定。`,retryWhileRunning:`会话还在跑，重试会排在它后面；等它停下再重试。`,settings:`设置`,settingsHint:`设置只保存在本机浏览器`,settingsDefaultMode:`新任务默认`,settingsThreshold:`建议新开阈值（%）`,settingsMaxHandoff:`交接最大字符数`,settingsReset:`恢复默认`,settingsOpeners:`文件打开方式`,settingsOpenersHint:`回复里的文件链接、本轮改动列表点开时按这里走；本地页面用系统默认浏览器，内置浏览器只认 http(s) 地址。`,openKindDefault:`默认（未单独设置的类型）`,openKindWeb:`网页（html / htm）`,openKindMarkdown:`Markdown`,openKindImage:`图片`,openKindVideo:`视频`,openKindCode:`代码 / 文本`,openKindOther:`其他 / 二进制`,openTargetPreview:`调度台预览`,openTargetDefault:`系统默认应用`,openTargetApp:`指定应用`,openTargetReveal:`在文件管理器中显示`,settingsOpenersMore:`按类型覆盖（网页 / Markdown / 图片 / 视频 / 代码 / 其他）`,settingsLinkRule:`回复里的链接（http/https）`,openLinkLocal:`本地地址用内置浏览器，其余走系统浏览器`,openLinkBrowser:`全部用内置浏览器`,openLinkSystem:`全部用系统默认浏览器`,openMenuOpenWith:`打开方式`,openMenuApps:`用其他应用打开`,openMenuPin:`设为该类型的默认`,openMenuCurrent:`当前`,openPinned:`已设为「{kind}」的默认`,openPickApp:`选择应用…`,openPickNeedFile:`先点开一个这类文件，再回来选应用`,openPickNone:`这台机器没有该类型的关联应用`,openAppDefault:`系统默认`,openAppListFailed:`读不到应用列表，稍后再试`,openFallbackApp:`没找到「{name}」，已用系统默认应用打开`,openDesktopOnly:`这一步只在桌面端可用，已改为在面板里预览`,openFailed:`打开失败：{message}`,close:`关闭`,mentionEmpty:`没有匹配的工作区或会话`,mentionHint:`↑↓ 选择 · Enter 确认 · Esc 取消`,timeJustNow:`刚刚`,timeMinutes:`{n} 分钟前`,timeHours:`{n} 小时前`,timeDays:`{n} 天前`,ctxLabel:`上下文`,workspaceSessions:`{n} 个会话`,noSessionForReply:`这条记录还没有会话，先重新派发。`,newSessionFailed:`创建会话失败：{message}`,dispatchFailed:`派发失败：{message}`,waitFailed:`等待结果失败：{message}`,forkFailed:`分叉失败：{message}`,noSession:`没有可用的会话`,stoppedByUser:`已停止等待；会话本身可能仍在运行，可在「打开会话」里确认`,reportEmpty:`（本轮结束，没有文本输出）`,mdCopy:`复制`,mdCopied:`复制成功`,mdCode:`代码块`,mdWrap:`自动换行`,mdUnwrap:`取消自动换行`,mdFootnotes:`脚注`,dispatchQueued:`排队中`,dispatchRunning:`运行中`,expand:`展开`,collapse:`收起`,removeThread:`删除记录`,replySent:`已继续该会话`,refreshTitle:`刷新会话列表`,browser:`浏览器`,browserOpenHint:`在调度台里开网页，切去会话也不会关掉`,browserUnsupported:`仅桌面版可用：内置浏览器需要桌面端的网页容器`,browserPanelMissing:`切不回调度台面板，浏览器先留在浮窗`,browserNoTab:`先打开一个标签页`,browserNoPage:`这一页还没有地址，先输入网址`,browserNoGuest:`这一页还没准备好，稍后再试`,browserBadAddress:`只支持 http / https 地址`,browserTabLimit:`最多同时打开 {n} 个网页，先关一个再开`,browserNothingClosed:`没有可恢复的标签`,browserAnnotationAdded:`已加入{target}`,browserAnnotationMissed:`没找到能写入的输入框，标注先留着`,browserAnnotationBroken:`标注内容不完整，已丢弃；请重试`,browserAnnotationChip:`标注 · {target}`,browserAnnotationChipShot:`标注 · {target} · 含图`,browserAnnotationRemove:`移除标注`,browserShotFailed:`截图没取到，文字标注已保留`,browserStartTitle:`输入网址开始`,browserStartBody:`切去会话、再回调度台，网页和滚动位置都还在。`,browserNewTab:`新建标签`,browserCloseTab:`关闭标签`,browserBack:`后退`,browserForward:`前进`,browserReload:`刷新`,browserStop:`停止加载`,browserAddress:`地址`,browserAddressPlaceholder:`输入网址，回车打开`,browserFind:`页内查找`,browserFindPlaceholder:`页内查找`,browserFindNone:`无结果`,browserFindPrev:`上一处`,browserFindNext:`下一处`,browserFindClose:`关闭查找`,draftFindPlaceholder:`在草稿里查找…`,draftFindNone:`无结果`,draftFindPrev:`上一处`,draftFindNext:`下一处`,draftFindClose:`关闭查找`,browserZoomOut:`缩小`,browserZoomIn:`放大`,browserZoomReset:`恢复 100%`,browserAnnotate:`标注网页元素`,browserAnnotateExit:`退出标注`,browserBookmark:`收藏当前页`,browserLibrary:`历史与书签`,browserHistory:`历史`,browserBookmarks:`书签`,browserClearHistory:`清空历史`,browserEmptyHistory:`还没有访问记录`,browserEmptyBookmarks:`还没有收藏`,browserSplit:`固定右侧分栏`,browserFloat:`独立浮窗`,browserHide:`收起浏览器`,browserDrag:`拖动窗口`,browserFailTitle:`这一页打不开`,browserRetry:`重试`,browserRebuild:`重建网页`,browserPendingChoose:`标注已保留，选择落点：`,browserPendingComposer:`标注已保留：回到调度台后可插入派发框`,browserPendingDrop:`丢弃`,browserPendingShot:`含截图`,browserNoticeOk:`知道了`,browserGoTo:`打开此地址`,browserComposer:`派发框`,browserReplyTarget:`「{title}」的回复框`,annotatorNotePlaceholder:`写下要改什么，Enter 加入对话…`,annotatorShot:`附上元素截图`,annotatorSubmit:`加入对话`,annotatorCancel:`取消`,loadFailed:`读取数据失败：{message}`,mentionSessions:`会话`,mentionWorkspaces:`工作区`,mentionFiles:`文件`,mentionCommands:`命令`,mentionSkills:`技能`,mentionNoFiles:`没有匹配的文件`,mentionNoCommands:`没有匹配的命令或技能`,mentionNoWorkspace:`先选工作区`,mentionLoading:`加载中…`,mentionUp:`上一级`,mentionSkillUserOnly:`仅用户`,commandModelHint:`选择模型`,commandFileHint:`添加附件`,commandAttachmentsUnsupported:`该命令不接受附件`,commandNeedsWorkspace:`先选工作区`,commandUnavailable:`当前部署没有可用的命令服务`,commandFailed:`命令执行失败：{message}`,commandDone:`命令已执行`,modelUnavailable:`当前部署没有可用的模型目录`,workspacesZone:`工作区`,workspacePickHint:`点卡片筛选 · 左侧 icon 设派发目标`,wsTargetSet:`设为派发目标`,wsTargetClear:`清除派发目标`,workspaceFilterEmptyTitle:`选择工作区查看任务`,workspaceFilterEmptyBody:`点上方的工作区卡片，筛选要查看的任务`,workspaceTagNeedsInput:`需要确认`,workspaceTagRunning:`运行中`,workspaceTagFailed:`异常`,workspaceTagDone:`已完成`,workspaceTagStopped:`已停止`,workspaceTagEmpty:`还没有未收纳任务`,workspaceTagIdle:`无任务`,wsOrderTitle:`全部 workspace`,wsOrderHint:`拖动左侧手柄调整顺序`,wsOrderManualHint:`手动排序中 · 拖动可继续调整`,wsOrderManual:`手动排序`,wsOrderReset:`恢复默认排序`,wsOrderResetHint:`按最近使用与使用频率自动排序`,wsOrderDrag:`拖动排序`,wsFilterAll:`全选`,wsFilterClear:`清空`,wsFilterPanel:`按状态筛选工作区`,wsFilterPanelHint:`按状态分块选择要查看任务的工作区`,wsFilterPanelTitle:`筛选工作区`,wsFilterPanelSub:`按最高状态归类`,wsFilterSelected:`已选 {selected} / {total}`,wsFilterResize:`调整工作区标签区域宽度`,wsFilterScroll:`左右滚动工作区标签`,filedZone:`已收纳`,filedHint:`完成的任务点「收纳」后归到这里`,folderCount:`{n} 个任务`,folderSummary:`{n} 个任务 · 命中 {matched} 个`,folderSearch:`按当时的提示词搜索…`,searchClear:`清空搜索`,folderSearchEmpty:`没有匹配的已收纳任务`,pagePrev:`上一页`,pageNext:`下一页`,pageOf:`第 {page} / {total} 页`,fileAway:`收纳`,fileAwayHint:`收进「{title}」的文件夹`,fileBlocked:`任务还没结束：等它跑完，或先点「停止本轮」再收纳`,stopTurn:`停止本轮`,stopTurnHint:`中断当前回合；会话保留，之后可以继续`,backToBoard:`返回调度台`,returnFailed:`回到调度台失败：{message}`,returnUnavailable:`这个界面没有可用的布局服务，无法切回调度台`,clearWorkspace:`移除工作区`,clearSession:`移除会话（保留工作区，切到新开）`,tasksZone:`任务`,collapseAll:`收起全部`,collapseAllHint:`收起所有任务卡的回复`,expandAll:`展开全部`,expandAllHint:`展开所有任务卡的回复`,layoutList:`卡片列表`,layoutGrid:`小卡片`,layoutToggleHint:`切换任务卡的布局`,feedOrderHint:`拖动手柄可以把卡片排到别的位置`,handoffChip:`交接 ·「{title}」`,handoffPick:`选择交接`,handoffClear:`移除交接`,handoffSources:`可交接的会话`,handoffSearch:`搜索会话标题…`,handoffCount:`共 {n} 个可交接会话`,handoffMatched:`命中 {n} / {total} 个`,handoffSearchEmpty:`没有匹配的会话`,handoffEmpty:`还没有可交接的会话`,handoffEmptySession:`这个会话里还没有可交接的内容`,handoffMenuHint:`选一个会话，把它的进展带进这个新会话`,handoffMeta:`{workspace} · {time}`,handoffGenerating:`正在整理交接…`,handoffGeneratingHint:`读取「{title}」的记录`,handoffFailed:`交接生成失败`,handoffFailedHint:`{message}`,handoffRetry:`重试`,handoffPreview:`预览`,handoffPreviewTitle:`交接预览 ·「{title}」`,handoffPreviewHint:`这段内容会放在新会话最前面，后面接你写的任务；可以直接改。`,handoffPreviewReset:`按源会话重新生成`,handoffNeedReady:`交接还没准备好，不能发送`,targetAuto:`自动 · {title}`,targetAutoEmpty:`自动（该工作区还没有可续接的会话）`,targetPick:`选择要续接的会话`,targetSearch:`搜索会话标题…`,targetSearchEmpty:`没有匹配的会话`,targetCount:`共 {n} 个可续接会话`,targetHidden:`另有 {n} 个空会话已隐藏`,targetMatched:`命中 {n} / {total} 个`,targetMore:`加载更多（还有 {n} 个）`,targetSearchClear:`清空搜索`,targetHintContinue:`将在「{title}」（{time}）里继续`,targetHintFork:`将从「{title}」分叉出新会话`,needsApproval:`需要授权`,approvalTitle:`工具「{tool}」请求授权`,allowOnce:`允许一次`,reject:`拒绝`,needsAnswer:`需要你回答`,answerSubmit:`提交回答`,answerOpen:`在会话里作答`,pendingWaiting:`会话停在你的输入上，任务不会自己继续`,pendingCountdown:`剩余 {time}`,headerPending:`{n} 个待确认`,railPending:`{n} 待确认`,noTarget:`没有可续接的会话`,attachAdd:`附加`,attachRemove:`移除附件`,previewOpen:`全屏预览`,attachHint:`可粘贴截图、拖入文件`,attachTooLarge:`「{name}」有 {size}，超过单张上限 {limit}，请压缩后再试`,attachFailed:`读取附件失败：{message}`,stepPrev:`上一题`,stepNext:`下一题`,stepProgress:`{index} / {total}`,answerCustom:`输入你的答案`,pendingElsewhere:`这个会话的确认在「{title}」卡片上`,attachmentsLabel:`{n} 个附件`,taskSearch:`搜索任务…`,taskFilter:`状态筛选`,statusAll:`全部状态`,workspaceSearch:`搜索工作区…`,filedSearch:`搜索已收纳…`,searchEmptyTasks:`没有匹配的任务`,searchEmptyWorkspaces:`没有匹配的工作区`,searchEmptyFiled:`没有匹配的已收纳`,restore:`恢复`,restoreHint:`把这张卡片放回任务面板`,restored:`已恢复到任务面板`,modelPick:`模型`,modelDefault:`默认模型`,modelHint:`这条派单用哪个模型；显示的是会话当前模型，选了才改`,modelSearch:`搜索模型…`,modelSearchEmpty:`没有匹配的模型`,modelHasEffort:`可调推理`,effortPick:`推理强度`,effortProviderDefault:`默认`,effortProviderDefaultHint:`不指定，用模型自己的默认强度`,agentPick:`Agent 模式`,agentDefault:`默认`,agentDefaultMeta:`部署默认`,agentDefaultHint:`新会话使用部署默认的 Agent 模式`,agentTagHint:`Agent 预设：{name}`,agentFollowSession:`沿用会话`,agentFollowHint:`续接/分叉沿用会话已有的 Agent 模式`,agentEmpty:`没有可用的 Agent 预设`,pickerEsc:`Esc 关闭`,"permission.read-only":`仅可查看`,"permission.workspace-write":`工作区内修改`,"permission.danger-full-access":`完全权限`,"permission.auto":`自动审查（无沙箱）`,"agent.standard":`标准模式`,"agent.ptc":`PTC 程序化工具调用`,"agent.minimal":`极简模式`,"agent.cordis":`创造模式（Cordis）`,permissionPick:`权限等级`,permissionUnavailable:`当前部署没有可用的权限命令，无法切换权限`,permissionUnknown:`未知权限预设「{name}」`,permissionFailed:`权限切换失败`,previewMissing:`这张卡片创建时还没有缩略图`,previewMissingHint:`重新派发一次即可预览截图`,jobsBadge:`后台任务`,jobsTitle:`后台任务：{running} 个在跑 · {done} 个已结束`,jobsPanelTitle:`后台任务（{n}）`,jobsEmpty:`没有后台任务`,jobsRunning:`运行中`,jobsStopping:`停止中`,jobsDone:`已完成`,jobsKilled:`已停止`,jobsFailed:`失败`,jobsStop:`停止`,jobsStopAll:`全部停止`,jobsStopAllHint:`停掉这个会话里所有正在跑的后台任务`,jobsStopFailed:`停止后台任务失败：{message}`,jobsExpandOutput:`查看输出`,jobsCollapseOutput:`收起输出`,jobsNoOutput:`（还没有输出）`,jobsElapsed:`已运行 {time}`,filePreviewLoading:`正在读取文件…`,filePreviewFailed:`打不开这个文件：{message}`,filePreviewMore:`加载更多`,filePreviewContent:`内容`,filePreviewDiff:`本轮改动`,filePreviewNoDiff:`这一轮没有记录到这个文件的改动`,filePreviewUnknownWindow:`日志窗口没覆盖到这一轮，无法确认有没有改动`,filePreviewDiffFailed:`读取本轮改动失败`,filePreviewDiffHint:`可以切到「内容」看这个文件当前的样子`,filePreviewDiffN:`本轮改动 {n}`,filePreviewTried:`已尝试：{paths}`,filePreviewWorkspace:`会话工作区：{cwd}`,filePreviewBinary:`这是二进制文件，不能在面板里预览`,filePreviewTooLarge:`文件太大，面板里只显示文字内容`,filePreviewLines:`{n} 行`,filePreviewClose:`关闭预览`,filePreviewListTitle:`本轮改动 {n} 个文件`,filePreviewChangeNav:`改动位置`,filePreviewChangePrev:`上一处改动`,filePreviewChangeNext:`下一处改动`,viewFindPlaceholder:`在文件里查找`,viewFindNone:`无结果`,viewFindPrev:`上一处`,viewFindNext:`下一处`,viewFindClose:`关闭查找`,turnChangesTitle:`本轮改动 {n} 个文件`,turnChangesTally:`+{added} −{deleted}`,viewSwitch:`视图`,viewDispatch:`派单`,viewTodo:`待办`,todoTitle:`待办`,todoRefresh:`刷新`,todoNew:`新建待办`,todoRetry:`重试`,todoLoading:`正在读取待办…`,todoEmptyTitle:`还没有待办`,todoEmptyBody:`在任意会话里说「把 X 记到调度台待办」，或点右上角「新建待办」记下第一件事。`,todoFilterEmpty:`这个筛选下没有待办`,todoFilterAll:`全部`,todoStageOpen:`未完成`,todoStageDone:`已完成`,todoStageDropped:`已放弃`,todoStateIdle:`未实施`,todoStateRunning:`实施中`,todoStateWaiting:`待确认`,todoStateFailed:`实施失败`,todoStateImplemented:`已实施`,todoStateCancelled:`已取消`,todoStateDone:`已完成`,todoStateDropped:`已放弃`,todoRunQueued:`排队中`,todoRunRunning:`运行中`,todoRunNeedsInput:`待确认`,todoRunSucceeded:`成功`,todoRunFailed:`失败`,todoRunCancelled:`已取消`,todoSourceSession:`会话`,todoSourceManual:`手动`,todoSourceIm:`IM`,todoNotReady:`未就绪`,todoDefault:`沿用默认`,todoDefaultWith:`沿用默认（{name}）`,todoDefaultMark:`默认`,todoStageMeta:`阶段：{stage}`,todoSourceMeta:`来源：{source}`,todoCreatedMeta:`创建：{time}`,todoDueMeta:`截止：{time}`,todoRerunnable:`可重复实施`,todoOnce:`成功后不重复`,todoEdit:`编辑`,todoLaunch:`实施`,todoLaunching:`正在实施…`,todoLaunchHint:`用待办的策略新建会话并开始实施`,todoPreview:`在派单框预览`,todoPreviewHint:`把拼好的 prompt 和策略带回派单输入框，可改后再发`,todoReopen:`重新打开`,todoComplete:`标记完成`,todoCompleteHint:`由人标记完成，实施成功不会自动完成`,todoDrop:`放弃`,todoDropHint:`放弃后保留历史，可重新打开`,todoBriefDetails:`查看完整简报`,todoContextLabel:`上下文`,todoProhibitionsLabel:`禁止项`,todoAcceptanceLabel:`验收标准`,todoWorkspacePathLabel:`工作区路径`,todoNone:`（未填写）`,todoPolicyModel:`模型：{value}`,todoPolicyAgent:`Agent 预设：{value}`,todoPolicyPermission:`权限：{value}`,todoReportOn:`报告：开启（{name}）`,todoReportOff:`报告：关闭（{name}）`,todoRunsTitle:`实施记录 {n} 次`,todoRunTriggerManual:`手动`,todoRunLaunchDirect:`一键实施`,todoRunLaunchComposer:`派单框预览`,todoViewProcess:`查看过程`,todoRunReport:`展开报告快照`,todoRunNoReport:`还没有最终回复快照`,todoLinkPrefix:`待办：`,todoUnlink:`移除待办关联`,todoLinkMissing:`草稿关联的待办已不存在，请移除待办关联后再发送`,todoNoProcess:`找不到这条实施记录的线程或会话`,todoStorageUnavailable:`调度台待办存储不可用（Host 待办接口未就绪或不可达）。待办不会退回本地存储，请重启 DSH 或稍后重试。`,todoErrGeneric:`请求失败`,todoErrNotFound:`待办或实施记录不存在（可能已被移除）`,todoErrActiveRun:`这条待办有进行中的实施，先等待结束或停止后再操作。`,todoErrNotRerunnable:`这条待办成功实施过且未开启「可重复执行」；进编辑打开它后才能再次实施。`,todoErrThreadTaken:`这条线程已经承载了一条待办的实施。一条线程只能属于一条待办；请改为新开会话。`,todoErrNotOpen:`先重新打开这条待办，才能再次实施。`,todoErrNoWorkspace:`没有工作区，未就绪：先在编辑里选择工作区。`,todoErrWorkspaceGone:`所选工作区已不在注册表里，请重新编辑工作区后再实施。`,todoErrModelMissing:`模型「{name}」不在当前模型目录里，请重新选择。`,todoErrEffortMissing:`推理强度「{name}」不可用，请重新选择。`,todoErrPermissionMissing:`权限档「{name}」不可用，请重新选择。`,todoErrAgentMissing:`Agent 预设「{name}」不可用，请重新选择。`,todoErrGoalRequired:`目标不能为空。`,todoErrDueInvalid:`计划完成时间格式不对。`,todoDialogNew:`新建待办`,todoDialogEdit:`编辑待办`,todoDialogHint:`目标必填；标题留空时从目标首行派生`,todoCreate:`创建`,todoSave:`保存`,todoCreated:`已添加待办`,todoSaved:`待办已保存`,todoFieldTitle:`标题`,todoFieldTitlePlaceholder:`留空时从目标首行派生`,todoFieldWorkspace:`工作区`,todoWorkspaceNone:`未选择（未就绪）`,todoWorkspaceUnavailable:`已不在注册表`,todoFieldWorkspaceHint:`没有工作区的待办不能实施；从会话里建的默认取当前会话工作区`,todoWorkspaceSearchEmpty:`没有匹配的工作区`,todoFieldGoal:`目标`,todoRequired:`必填`,todoFieldGoalPlaceholder:`一句话说清要达成什么`,todoFieldContext:`上下文`,todoFieldContextPlaceholder:`实施者需要知道的关键背景、文件或约束（只写确定的事实）`,todoFieldProhibitions:`禁止项`,todoFieldProhibitionsPlaceholder:`明确不能做的事`,todoFieldAcceptance:`验收标准`,todoFieldAcceptancePlaceholder:`怎样算做完`,todoFieldDueAt:`计划完成时间`,todoFieldDueHint:`仅用于显示和排序，不会自动触发`,todoFieldFlags:`实施开关`,todoFieldRerunnable:`允许成功后再次实施`,todoFieldReport:`要求按报告模板输出（{name}）`,todoFieldModel:`模型`,todoFieldEffort:`推理强度`,todoFieldAgent:`Agent 预设`,todoFieldPermission:`权限档`,todoOptionUnavailable:`不可用`,todoFormNote:`模型、预设、权限留空表示沿用派单时的默认；权限沿用 DSH 原生四档，手动实施仍走原生审批。`,todoAutoSection:`自动实施`,todoAutoScheduleAt:`执行时间`,todoAutoScheduleHint:`只执行一次。到点时若 DSH 没在运行，24 小时内启动会补跑；超过则记为已错过。`,todoAutoScheduleNone:`留空表示不自动实施。`,todoAutoSetupHint:`面板关闭也会由 Host 到点自动新建会话实施。`,todoAutoUnavailable:`自动实施不可用：Host 的 Session 服务未就绪；定时设置已禁用，手动实施仍可用。`,todoAutoRetry:`失败自动重试`,todoAutoRetrySuffix:`次`,todoAutoRetryHint:`0 表示不重试；每次重试都是新的实施记录。`,todoAutoTimeout:`单次超时（分钟）`,todoAutoTimeoutHint:`超时会取消本轮并记为超时，不自动重试。`,todoAutoAllowHigh:`允许该权限档无人值守执行`,todoAutoAllowHighHint:`自动审查与完全权限会绕过默认的安全档位，换档后需要重新勾选。`,todoAutoArmed:`已定时`,todoAutoFired:`已触发`,todoAutoMissed:`已错过`,todoAutoBlocked:`已阻止`,todoAutoCancelled:`已取消`,todoAutoAt:`自动实施：{time}`,todoAutoRemainingMinutes:`还有约 {n} 分钟`,todoAutoRemainingHours:`还有约 {n} 小时`,todoAutoCancel:`取消定时`,todoAutoReschedule:`改期`,todoAutoNextRetry:`下次自动重试：{time}`,todoAutoRetryMeta:`第 {n} 次重试`,todoAutoRunTriggerSchedule:`定时`,todoAutoRunTriggerRetry:`自动重试`,todoAutoWorkspaceBusy:`同一工作区有自动任务在跑；手动实施不受影响。`,todoAutoMissedHint:`已超过计划时间 24 小时，没有自动执行；仍可手动实施。`,todoAutoFiredHint:`已按计划触发，见下方实施记录。`,todoAutoCancelHint:`取消后不会自动实施，仍可手动实施。`,todoAutoTimeoutFailure:`自动实施超时`,todoAutoNeedsHuman:`需要人工输入，已停止自动实施`,todoAutoInterrupted:`Host 重启后回合已停止`,todoAutoSteps:`关键步骤`,todoAutoStepsHint:`只保留有限的关键步骤摘录，完整过程看会话。`,todoErrRetryInvalid:`失败自动重试次数需为 0–20 的整数。`,todoErrTimeoutInvalid:`单次超时需为 1–1440 分钟的整数。`,todoErrScheduleNeedsWorkspace:`先选择工作区，才能设定时自动实施。`,todoErrSchedulePast:`执行时间必须晚于当前时间。`,todoReasonTodoMissing:`待办不存在，计划无法执行。`,todoReasonNotOpen:`待办不在未完成阶段，计划无法执行。`,todoReasonWorkspace:`工作区未就绪（未选择或已从注册表移除）。`,todoReasonPermission:`权限档不可用。`,todoReasonHighPermission:`该权限档需要先勾选「允许无人值守执行」。`,todoReasonAutoReview:`自动审查不可用，无法使用 auto 权限档。`,todoReasonNotRerunnable:`待办已成功实施过，需先开启「可重复执行」。`,todoReasonMissed:`距计划时间超过 24 小时，已错过。`,todoReasonRetryLimit:`已达到失败自动重试次数上限。`,todoReasonSuperseded:`已有更新的实施记录。`,todoReasonGeneric:`计划无法执行。`},wm={panel:`Dispatch board`,subtitle:`{workspaces} workspaces · {running} tasks running`,emptyTitle:`No dispatches yet`,storageOffline:`The local ledger is unavailable (the Host half did not load). Changes stay in memory and are lost on reload. Restart DSH or check the plugin version.`,storageImportFailed:`Ledger import failed verification, so the browser copy was left untouched. The next open retries.`,storageWriteFailed:`Writing the local ledger failed and saving stopped. Restart DSH and try again.`,storageConflict:`Another window changed the ledger; its version was reloaded.`,emptyFiledTitle:`Everything is filed away`,emptyFiledBody:`Filed tasks live in the workspace folders above. A new dispatch shows up here.`,emptyBody:`Click a workspace card or type # to pick a workspace or session, then write the task. File a finished card away and it moves into that workspace folder.`,emptyWorkspaces:`No workspaces yet. Choose a directory with “New workspace”.`,wsNew:`New workspace`,wsNewHint:`The main directory is the task working directory; attached directories are writable too`,wsManage:`Manage`,wsManageTitle:`Manage workspaces`,wsManageOne:`Manage {name}`,wsMainDir:`Main directory`,wsMainDirHint:`This directory is the task working directory`,wsDisplayName:`Display name (optional)`,wsExtraDirs:`Attached directories (optional)`,wsExtraDirHint:`Writable: tasks may change files here; Read-only: listed but never granted`,wsScopeHint:`Applies to every session opened in this workspace, including from the sidebar`,wsAddDir:`Add directory`,wsPickDir:`Choose…`,wsCreate:`Create`,wsCreated:`Added workspace {name}`,wsExisted:`That directory is already registered; selected it`,wsDirs:`Directories`,wsDirsTitle:`Directories of {name}`,wsDirsCount:`{n} dirs`,wsDirsSaved:`Updated {n} directories`,wsDirsTakeEffectHint:`After saving, later reads and writes reach these directories; running commands keep their current grants`,wsRetryDirs:`Retry saving directories`,wsRename:`Rename`,wsRenameTitle:`Change display name`,wsRenameHint:`Only the display name changes; the directory never moves`,wsRenamed:`Renamed to {name}`,wsRemove:`Remove`,wsRemoveTitle:`Remove workspace {name}?`,wsRemoveDesc:`Removed from the list only; the folder and its sessions stay. Its tasks move to “removed workspaces”.`,wsRemoveKeep:`Attached directories are kept and come back when the same directory is registered again.`,wsRemoveRisk:`{tasks} tasks still running, {cards} cards.`,wsEmptyCta:`New workspace`,wsRootRw:`Writable`,wsRootRo:`Read-only`,wsRootMode:`Directory permission`,wsRootRwHint:`Tasks may modify files here`,wsRootRoHint:`No write grant; tasks can read but not change it`,wsRemoveDir:`Remove this directory`,wsUnsupported:`This version cannot manage workspaces from the board`,wsHostUnavailable:`The Host half is unavailable; the directories were not saved`,wsNameRequired:`The name cannot be empty`,errNameConflict:`That name is already taken`,errInvalidPath:`That directory does not exist or cannot back a workspace`,errNotFound:`That workspace was already removed`,errBadRoot:`That directory is unusable (missing, a symlink, or read-only inside a writable range)`,errPickerUnavailable:`This environment cannot open the system picker; paste an absolute path`,errRootSame:`The main directory cannot also be an attached directory`,cancel:`Cancel`,save:`Save`,composerPlaceholder:`Type # to pick a workspace (new session) or a session (continue it), then write the task. ⌘/Ctrl + Enter sends`,noWorkspace:`Pick a workspace first`,modeNew:`New`,modeContinue:`Continue`,modeFork:`Fork`,handoffNone:`New session without handoff`,suggestNew:`This session is at {percent}% context; a new session is safer`,autoSession:`Auto (most recent)`,send:`Dispatch`,replyPlaceholder:`Reply to continue the same session…`,reply:`Send`,report:`Reply`,openSession:`Open session`,retry:`Retry`,retryAttachmentsLost:`This ask never reached the session, so the retry carries only its text; attach the files again`,cardSetupMoved:`Model and permission are on the card's own pills; the reply box no longer sets them`,cardSetupFailed:`Could not apply the setting: {message}`,resumeTag:`resumes turn {n}`,reuseSetup:`New from this`,reuseSetupHint:`Load this card's setup into the composer and use its session as the handoff source`,forkFrom:`Fork`,forkConfirmAsk:`Fork a new session from "{title}"?`,forkConfirmContext:`This session is at {percent}% context`,forkConfirmAdvice:`Hand off and start new is safer; a fork inherits the whole history`,forkConfirmFork:`Confirm fork`,forkConfirmNew:`Hand off & start new`,confirmCancel:`Cancel`,continueFrom:`Continue`,running:`Running`,queued:`Queued`,needsInput:`Needs your input`,done:`Done`,failed:`Failed`,stopped:`Stopped`,queuedHint:`Creating the session…`,runningHint:`Dispatched, waiting for the result`,liveTitle:`Process`,processToolBash:`Run command`,processToolRead:`Read`,processToolReadImage:`Read image`,processToolWrite:`Write`,processToolEdit:`Edit`,processToolPatch:`Apply patch`,processToolSearch:`Search contents`,processToolGlob:`Find files`,processToolWebSearch:`Web search`,processToolWebFetch:`Web fetch`,processToolCode:`Code`,processToolTodo:`Update to-do list`,processToolPresent:`Present`,processToolAsk:`Ask`,processToolGeneric:`Tool call`,processToolSkill:`Load skill`,processToolGoalCreate:`Create goal`,processToolGoalView:`View goal`,processToolGoalUpdate:`Update goal`,processToolScheduleCreate:`Create automation task`,processToolScheduleList:`List automation tasks`,processToolScheduleView:`View automation task`,processToolScheduleEdit:`Edit automation task`,processToolScheduleDelete:`Delete automation task`,processToolScheduleUpdate:`Update automation task`,processToolCordisInspect:`Inspect Cordis environment`,processToolCordisRun:`Run Cordis plugin`,processToolCordisStop:`Stop Cordis plugin`,processToolCordisRemove:`Remove Cordis plugin`,processToolWorkflow:`Run workflow`,processToolRalph:`Run ralph loop`,processToolReadEvent:`Read event`,processToolSearchEvents:`Search events`,processToolTraceEvent:`Trace event`,processToolSearchSessions:`Search sessions`,processToolTraceSession:`Trace session`,processToolListModels:`List models`,processToolSubagent:`Create subagent`,processToolListAgents:`List subagents`,processToolSendMessage:`Send message`,processToolInterruptAgent:`Interrupt agent`,processToolWaitAgent:`Wait for subagent`,processToolListJobs:`List background jobs`,processToolReadJob:`Read job output`,processToolKillJob:`Cancel background job`,processToolOpenTerminal:`Open terminal`,processToolReadTerminal:`Read terminal`,processToolListTerminals:`List terminals`,processToolSignalTerminal:`Signal terminal`,processToolCloseTerminal:`Close terminal`,processToolLsp:`Inspect symbol`,processToolFindDefinition:`Find definition`,processToolFindReferences:`Find references`,processToolFindImplementation:`Find implementation`,processToolSymbol:`View symbol info`,processToolSpawnTeammate:`Create teammate`,processToolTeamTaskCreate:`Create team task`,processToolTeamTaskGet:`Read team task`,processToolTeamTaskUpdate:`Update team task`,processToolTeamTaskList:`List team tasks`,processTodoProgress:`{done}/{total} completed`,processTodoAdded:`{n} added`,processTodoUpdated:`{n} updated`,processTodoRemoved:`{n} removed`,processThink:`Thinking`,processContext:`Context injection`,processDetailLoading:`Loading details…`,processDetailFailed:`Details unavailable (this step is not in the session log)`,processDetailTruncated:`Content truncated`,processDetailCommand:`Command`,processDetailInput:`Input`,processDetailOutput:`Output`,processDetailPath:`Path`,processDetailUrl:`URL`,processDetailQuery:`Query`,liveTop:`Scroll to top`,livePageUp:`Page up`,livePageDown:`Page down`,liveBottom:`Scroll to bottom`,liveThinking:`Thinking, {elapsed}…`,liveResize:`Drag to resize the process box (↑/↓ when focused)`,liveHidden:`{n} earlier rows hidden`,liveRunningTool:`Running {name} · {elapsed}`,liveWaiting:`Waiting for your answer · {elapsed}`,needsInputHint:`The session is waiting for you; open it to answer`,pendingContext:`Context`,noOutput:`(this turn finished with no text output)`,turnNo:`Turn {n}`,turnRail:`Turn navigation`,turnRailJump:`Jump to turn {n}`,quoteAdd:`Quote text`,quoteRemove:`Remove quote`,expandTurns:`Show all {n} turns`,collapseTurns:`Hide the {n} earlier turns`,turnsTrimmed:`{n} earlier turns were not kept`,turnQueuedHint:`Queued behind the current turn`,queueTitle:`{n} queued`,queueHint:`starts after this turn`,steerAction:`Steer`,steering:`Steering…`,steerTag:`Steer`,steerHint:`Insert into the running turn`,steerUnavailable:`This turn already ended; the steer was not delivered and still waits in the queue`,steerGone:`That queued prompt is no longer in the queue`,cancelQueued:`Remove from queue`,turnStopped:`(this turn was stopped)`,queueLost:`Never ran: the session is no longer running`,trackingLost:`The panel reloaded before this turn ended; the session is idle, so open it to read the result`,turnFailed:`The turn failed`,sessionContinuesNote:`This turn failed, but its session is still working (in a turn this card did not dispatch); the card settles once the session goes idle.`,retryWhileRunning:`The session is still working, so a retry would queue behind it; retry once it goes idle.`,settings:`Settings`,settingsHint:`Settings are stored in this browser only`,settingsDefaultMode:`Default for new tasks`,settingsThreshold:`Suggest a new session at (%)`,settingsMaxHandoff:`Max handoff characters`,settingsReset:`Reset`,settingsOpeners:`How files open`,settingsOpenersHint:`Used by file links in replies and by the turn's changed-file list. Local pages go to the system browser; the in-panel browser only takes http(s) addresses.`,openKindDefault:`Default (kinds without their own rule)`,openKindWeb:`Web page (html / htm)`,openKindMarkdown:`Markdown`,openKindImage:`Image`,openKindVideo:`Video`,openKindCode:`Code / text`,openKindOther:`Other / binary`,openTargetPreview:`Board preview`,openTargetDefault:`System default app`,openTargetApp:`Specific app`,openTargetReveal:`Show in file manager`,settingsOpenersMore:`Override per kind (web / Markdown / image / video / code / other)`,settingsLinkRule:`Links in replies (http/https)`,openLinkLocal:`Local addresses in the panel browser; others in the system browser`,openLinkBrowser:`Always the panel browser`,openLinkSystem:`Always the system browser`,openMenuOpenWith:`Open with`,openMenuApps:`Open with another app`,openMenuPin:`Make this the default for the kind`,openMenuCurrent:`Current`,openPinned:`Now the default for {kind}`,openPickApp:`Choose app…`,openPickNeedFile:`Open a file of this kind first, then choose its app`,openPickNone:`No registered app for this kind on this machine`,openAppDefault:`System default`,openAppListFailed:`Could not read the app list; try again later`,openFallbackApp:`Could not find "{name}"; the system default app opened it instead`,openDesktopOnly:`This step needs the desktop app; previewing in the panel instead`,openFailed:`Could not open the file: {message}`,close:`Close`,mentionEmpty:`No matching workspace or session`,mentionHint:`↑↓ to move · Enter to pick · Esc to close`,timeJustNow:`just now`,timeMinutes:`{n} min ago`,timeHours:`{n} h ago`,timeDays:`{n} d ago`,ctxLabel:`Context`,workspaceSessions:`{n} sessions`,noSessionForReply:`This record has no session yet; dispatch it again.`,newSessionFailed:`Could not create a session: {message}`,dispatchFailed:`Dispatch failed: {message}`,waitFailed:`Waiting failed: {message}`,forkFailed:`Fork failed: {message}`,noSession:`No usable session`,stoppedByUser:`Stopped waiting; the session itself may still be running`,reportEmpty:`(this turn finished with no text output)`,mdCopy:`Copy`,mdCopied:`Copied`,mdCode:`Code block`,mdWrap:`Wrap lines`,mdUnwrap:`Do not wrap lines`,mdFootnotes:`Footnotes`,dispatchQueued:`Queued`,dispatchRunning:`Running`,expand:`Expand`,collapse:`Collapse`,removeThread:`Delete record`,replySent:`Continued the session`,refreshTitle:`Refresh session list`,browser:`Browser`,browserOpenHint:`Open a page in the board; it survives switching to a Session`,browserUnsupported:`Desktop only: the built-in browser needs the desktop page host`,browserPanelMissing:`Could not switch back to the board panel; the browser stays floating`,browserNoTab:`Open a tab first`,browserNoPage:`This tab has no address yet — type one`,browserNoGuest:`This page is not ready yet — try again in a moment`,browserBadAddress:`Only http / https addresses are supported`,browserTabLimit:`Up to {n} pages at once — close one first`,browserNothingClosed:`No closed tab to reopen`,browserAnnotationAdded:`Added to {target}`,browserAnnotationMissed:`No writable editor found; the annotation is kept`,browserShotFailed:`The screenshot failed; the text was kept`,browserStartTitle:`Type an address to begin`,browserStartBody:`Switching to a Session and back keeps the page and its scroll position.`,browserNewTab:`New tab`,browserCloseTab:`Close tab`,browserBack:`Back`,browserForward:`Forward`,browserReload:`Reload`,browserStop:`Stop loading`,browserAddress:`Address`,browserAddressPlaceholder:`Type an address and press Enter`,browserFind:`Find in page`,browserFindPlaceholder:`Find in page`,browserFindNone:`No results`,browserFindPrev:`Previous match`,browserFindNext:`Next match`,browserFindClose:`Close find`,draftFindPlaceholder:`Find in draft…`,draftFindNone:`No results`,draftFindPrev:`Previous match`,draftFindNext:`Next match`,draftFindClose:`Close find`,browserZoomOut:`Zoom out`,browserZoomIn:`Zoom in`,browserZoomReset:`Reset to 100%`,browserAnnotate:`Annotate a page element`,browserAnnotateExit:`Stop annotating`,browserBookmark:`Bookmark this page`,browserLibrary:`History and bookmarks`,browserHistory:`History`,browserBookmarks:`Bookmarks`,browserClearHistory:`Clear history`,browserEmptyHistory:`Nothing visited yet`,browserEmptyBookmarks:`Nothing saved yet`,browserSplit:`Docked column`,browserFloat:`Floating window`,browserHide:`Hide the browser`,browserDrag:`Move the window`,browserFailTitle:`This page did not load`,browserRetry:`Retry`,browserRebuild:`Rebuild the page`,browserPendingChoose:`Annotation kept — choose where it goes:`,browserPendingComposer:`Annotation kept: it can go into the composer back on the board`,browserPendingDrop:`Discard`,browserPendingShot:`with screenshot`,browserNoticeOk:`Got it`,browserGoTo:`Open this address`,browserComposer:`composer`,browserReplyTarget:`the reply box on “{title}”`,annotatorNotePlaceholder:`Describe the change and press Enter…`,annotatorShot:`Attach an element screenshot`,annotatorSubmit:`Add to conversation`,annotatorCancel:`Cancel`,loadFailed:`Failed to read data: {message}`,mentionSessions:`Sessions`,mentionWorkspaces:`Workspaces`,mentionFiles:`Files`,mentionCommands:`Commands`,mentionSkills:`Skills`,mentionNoFiles:`No matching files`,mentionNoCommands:`No matching commands or skills`,mentionNoWorkspace:`Pick a workspace first`,mentionLoading:`Loading…`,mentionUp:`Up one level`,mentionSkillUserOnly:`user only`,commandModelHint:`Pick a model`,commandFileHint:`Add attachments`,commandAttachmentsUnsupported:`This command does not accept attachments`,commandNeedsWorkspace:`Pick a workspace first`,commandUnavailable:`The command service is unavailable`,commandFailed:`Command failed: {message}`,commandDone:`Command executed`,modelUnavailable:`No model catalog is available`,workspacesZone:`Workspaces`,workspacePickHint:`Click a card to filter · the icon sets the dispatch target`,wsTargetSet:`Set as dispatch target`,wsTargetClear:`Clear dispatch target`,workspaceFilterEmptyTitle:`Select a workspace to view tasks`,workspaceFilterEmptyBody:`Click a workspace card above to choose which tasks to view`,workspaceTagNeedsInput:`Needs input`,workspaceTagRunning:`Running`,workspaceTagFailed:`Failed`,workspaceTagDone:`Done`,workspaceTagStopped:`Stopped`,workspaceTagEmpty:`No unfiled tasks yet`,workspaceTagIdle:`No tasks`,wsOrderTitle:`All workspaces`,wsOrderHint:`Drag the handle to reorder`,wsOrderManualHint:`Custom order · drag to adjust`,wsOrderManual:`Custom order`,wsOrderReset:`Reset to automatic`,wsOrderResetHint:`Sort by recent use and frequency again`,wsOrderDrag:`Drag to reorder`,wsFilterAll:`Select all`,wsFilterClear:`Clear`,wsFilterPanel:`Filter workspaces by status`,wsFilterPanelHint:`Pick which workspaces to view tasks for, grouped by status`,wsFilterPanelTitle:`Filter workspaces`,wsFilterPanelSub:`Grouped by highest status`,wsFilterSelected:`{selected} of {total} selected`,wsFilterResize:`Resize workspace tag area`,wsFilterScroll:`Scroll workspace tags horizontally`,filedZone:`Filed away`,filedHint:`Finished tasks you filed with 收纳 land here`,folderCount:`{n} tasks`,folderSummary:`{n} tasks · {matched} matched`,folderSearch:`Search the original prompt…`,searchClear:`Clear search`,folderSearchEmpty:`No filed task matches`,pagePrev:`Previous`,pageNext:`Next`,pageOf:`Page {page} / {total}`,fileAway:`File away`,fileAwayHint:`File into the "{title}" folder`,fileBlocked:`The task has not finished: wait for it, or stop this turn before filing`,stopTurn:`Stop turn`,stopTurnHint:`Interrupt the current turn; the session is kept and can continue`,backToBoard:`Back to dispatch board`,returnFailed:`Could not return to the dispatch board: {message}`,returnUnavailable:`This shell has no layout service, so the board cannot be shown again`,clearWorkspace:`Clear the workspace`,clearSession:`Clear the session (keep the workspace, switch to New)`,tasksZone:`Tasks`,collapseAll:`Collapse all`,collapseAllHint:`Fold every task card’s reply`,expandAll:`Expand all`,expandAllHint:`Unfold every task card’s reply`,layoutList:`Card list`,layoutGrid:`Small cards`,layoutToggleHint:`Switch the task card layout`,feedOrderHint:`Drag the handle to move a card`,handoffChip:`Handoff · "{title}"`,handoffPick:`Pick a handoff`,handoffClear:`Clear the handoff`,handoffSources:`Sessions to hand off`,handoffSearch:`Search session titles…`,handoffCount:`{n} sessions to hand off`,handoffMatched:`{n} / {total} matched`,handoffSearchEmpty:`No matching session`,handoffEmpty:`No session to hand off yet`,handoffEmptySession:`This session has nothing to carry over yet`,handoffMenuHint:`Pick a session to bring its progress into this new session`,handoffMeta:`{workspace} · {time}`,handoffGenerating:`Building the handoff…`,handoffGeneratingHint:`Reading "{title}"`,handoffFailed:`Handoff failed`,handoffFailedHint:`{message}`,handoffRetry:`Retry`,handoffPreview:`Preview`,handoffPreviewTitle:`Handoff preview · "{title}"`,handoffPreviewHint:`This text goes in front of the new session's first message; the task you write follows it. Edit it freely.`,handoffPreviewReset:`Rebuild from the source session`,handoffNeedReady:`The handoff is not ready yet, so this cannot be sent`,targetAuto:`Auto · {title}`,targetAutoEmpty:`Auto (no continuation in this workspace yet)`,targetPick:`Pick the session to continue`,targetSearch:`Search session titles…`,targetSearchEmpty:`No matching session`,targetCount:`{n} sessions to continue`,targetHidden:`{n} empty sessions hidden`,targetMatched:`{n} / {total} matched`,targetMore:`Load more ({n} left)`,targetSearchClear:`Clear search`,targetHintContinue:`Continues "{title}" ({time})`,targetHintFork:`Forks a new session from "{title}"`,needsApproval:`Needs approval`,approvalTitle:`Tool "{tool}" asks for approval`,allowOnce:`Allow once`,reject:`Reject`,needsAnswer:`Needs your answer`,answerSubmit:`Submit answer`,answerOpen:`Answer in session`,pendingWaiting:`The session is blocked on your input; the task will not continue by itself`,pendingCountdown:`{time} left`,headerPending:`{n} awaiting you`,railPending:`{n} awaiting`,noTarget:`No session to continue`,attachAdd:`Attach`,attachRemove:`Remove attachment`,previewOpen:`Open full screen`,attachHint:`Paste a screenshot or drop files`,attachTooLarge:`"{name}" is {size}, over the {limit} per-image limit; compress it first`,attachFailed:`Could not read the attachment: {message}`,stepPrev:`Previous`,stepNext:`Next`,stepProgress:`{index} / {total}`,answerCustom:`Type your answer`,pendingElsewhere:`This session is answered on the "{title}" card`,attachmentsLabel:`{n} attachments`,taskSearch:`Search tasks…`,taskFilter:`Filter by status`,statusAll:`All statuses`,workspaceSearch:`Search workspaces…`,filedSearch:`Search filed tasks…`,searchEmptyTasks:`No task matches`,searchEmptyWorkspaces:`No workspace matches`,searchEmptyFiled:`No filed task matches`,restore:`Restore`,restoreHint:`Put this card back into the task feed`,restored:`Restored to the task feed`,modelPick:`Model`,modelDefault:`Default model`,modelHint:`Model this dispatch runs on; shows the session’s current model, and only a pick changes it`,modelSearch:`Search models…`,modelSearchEmpty:`No matching model`,modelHasEffort:`adjustable`,effortPick:`Reasoning effort`,effortProviderDefault:`Default`,effortProviderDefaultHint:`Leave it to the model's own default`,agentPick:`Agent mode`,agentDefault:`Default`,agentDefaultMeta:`Deployment default`,agentDefaultHint:`New sessions use the deployment default Agent mode`,agentTagHint:`Agent preset: {name}`,agentFollowSession:`From session`,agentFollowHint:`Continue/fork keeps the session’s existing Agent mode`,agentEmpty:`No Agent presets are available`,pickerEsc:`Esc to close`,"permission.read-only":`Read only`,"permission.workspace-write":`Workspace write`,"permission.danger-full-access":`Full access`,"permission.auto":`Auto review (no sandbox)`,"agent.standard":`Standard mode`,"agent.ptc":`PTC tool calling`,"agent.minimal":`Minimal mode`,"agent.cordis":`Creator mode (Cordis)`,permissionPick:`Permission`,permissionUnavailable:`This deployment has no permission command available`,permissionUnknown:`Unknown permission preset "{name}"`,permissionFailed:`Could not switch the permission preset`,previewMissing:`This card predates attachment previews`,previewMissingHint:`Dispatch once more to preview screenshots`,jobsBadge:`Background jobs`,jobsTitle:`Background jobs: {running} running · {done} finished`,jobsPanelTitle:`Background jobs ({n})`,jobsEmpty:`No background jobs`,jobsRunning:`Running`,jobsStopping:`Stopping`,jobsDone:`Finished`,jobsKilled:`Stopped`,jobsFailed:`Failed`,jobsStop:`Stop`,jobsStopAll:`Stop all`,jobsStopAllHint:`Stop every running background job in this session`,jobsStopFailed:`Could not stop the background job: {message}`,jobsExpandOutput:`Output`,jobsCollapseOutput:`Hide output`,jobsNoOutput:`(no output yet)`,jobsElapsed:`Running for {time}`,filePreviewLoading:`Reading the file…`,filePreviewFailed:`Could not open this file: {message}`,filePreviewMore:`Load more`,filePreviewContent:`Content`,filePreviewDiff:`This turn`,filePreviewNoDiff:`This turn recorded no change to this file`,filePreviewUnknownWindow:`The log window does not reach this turn, so a change cannot be ruled out`,filePreviewDiffFailed:`Could not read this turn’s changes`,filePreviewDiffHint:`Switch to Content to see the file as it is now`,filePreviewDiffN:`This turn · {n}`,filePreviewTried:`Tried: {paths}`,filePreviewWorkspace:`Session workspace: {cwd}`,filePreviewBinary:`Binary file: it cannot be previewed here`,filePreviewTooLarge:`The file is too large; only its text is shown`,filePreviewLines:`{n} lines`,filePreviewClose:`Close preview`,filePreviewListTitle:`This turn: {n} files`,filePreviewChangeNav:`Change positions`,filePreviewChangePrev:`Previous change`,filePreviewChangeNext:`Next change`,viewFindPlaceholder:`Find in file`,viewFindNone:`No results`,viewFindPrev:`Previous match`,viewFindNext:`Next match`,viewFindClose:`Close find`,turnChangesTitle:`This turn: {n} files`,turnChangesTally:`+{added} −{deleted}`,viewSwitch:`Views`,viewDispatch:`Dispatch`,viewTodo:`Todos`,todoTitle:`Todos`,todoRefresh:`Refresh`,todoNew:`New todo`,todoRetry:`Retry`,todoLoading:`Loading todos…`,todoEmptyTitle:`No todos yet`,todoEmptyBody:`In any session, say “add X to the dispatch board todos”, or use “New todo” to capture the first one.`,todoFilterEmpty:`No todos in this filter`,todoFilterAll:`All`,todoStageOpen:`Open`,todoStageDone:`Done`,todoStageDropped:`Dropped`,todoStateIdle:`Not started`,todoStateRunning:`Implementing`,todoStateWaiting:`Needs input`,todoStateFailed:`Failed`,todoStateImplemented:`Implemented`,todoStateCancelled:`Cancelled`,todoStateDone:`Done`,todoStateDropped:`Dropped`,todoRunQueued:`Queued`,todoRunRunning:`Running`,todoRunNeedsInput:`Needs input`,todoRunSucceeded:`Succeeded`,todoRunFailed:`Failed`,todoRunCancelled:`Cancelled`,todoSourceSession:`Session`,todoSourceManual:`Manual`,todoSourceIm:`IM`,todoNotReady:`Not ready`,todoDefault:`Default`,todoDefaultWith:`Default ({name})`,todoDefaultMark:`default`,todoStageMeta:`Stage: {stage}`,todoSourceMeta:`Source: {source}`,todoCreatedMeta:`Created {time}`,todoDueMeta:`Due {time}`,todoRerunnable:`Rerunnable`,todoOnce:`Not rerunnable`,todoEdit:`Edit`,todoLaunch:`Implement`,todoLaunching:`Starting…`,todoLaunchHint:`Start a new Session with the todo policy and implementation prompt`,todoPreview:`Preview in composer`,todoPreviewHint:`Load the composed prompt and policy into the dispatch composer to edit before sending`,todoReopen:`Reopen`,todoComplete:`Mark complete`,todoCompleteHint:`Only you mark a todo complete; a successful run does not`,todoDrop:`Drop`,todoDropHint:`Keep the history and reopen later`,todoBriefDetails:`Show the full brief`,todoContextLabel:`Context`,todoProhibitionsLabel:`Prohibitions`,todoAcceptanceLabel:`Acceptance`,todoWorkspacePathLabel:`Workspace path`,todoNone:`(not set)`,todoPolicyModel:`Model: {value}`,todoPolicyAgent:`Agent preset: {value}`,todoPolicyPermission:`Permission: {value}`,todoReportOn:`Report: on ({name})`,todoReportOff:`Report: off ({name})`,todoRunsTitle:`Runs: {n}`,todoRunTriggerManual:`Manual`,todoRunLaunchDirect:`Direct`,todoRunLaunchComposer:`Composer preview`,todoViewProcess:`View process`,todoRunReport:`Show report snapshot`,todoRunNoReport:`No final reply snapshot yet`,todoLinkPrefix:`Todo: `,todoUnlink:`Remove todo link`,todoLinkMissing:`The todo linked to this draft no longer exists; remove the todo link before sending.`,todoNoProcess:`No thread or Session is available for this run`,todoStorageUnavailable:`The dispatch board todo store is unavailable (the Host todo routes are not ready or unreachable). Todos never fall back to local storage; restart DSH or retry shortly.`,todoErrGeneric:`Request failed`,todoErrNotFound:`Todo or run not found (it may have been removed)`,todoErrActiveRun:`This todo has an active run. Wait for it to finish or stop it first.`,todoErrNotRerunnable:`This todo already ran successfully and is not rerunnable; edit it to allow another run.`,todoErrThreadTaken:`This thread already carries a todo run. A thread belongs to one todo only; start a new Session instead.`,todoErrNotOpen:`Reopen this todo before implementing it again.`,todoErrNoWorkspace:`No workspace selected, so the todo is not ready: pick one in Edit.`,todoErrWorkspaceGone:`The selected workspace is no longer registered; pick another one in Edit.`,todoErrModelMissing:`Model “{name}” is not in the current catalog; pick another one.`,todoErrEffortMissing:`Reasoning effort “{name}” is unavailable; pick another one.`,todoErrPermissionMissing:`Permission “{name}” is unavailable; pick another one.`,todoErrAgentMissing:`Agent preset “{name}” is unavailable; pick another one.`,todoErrGoalRequired:`A goal is required.`,todoErrDueInvalid:`The due date format is invalid.`,todoDialogNew:`New todo`,todoDialogEdit:`Edit todo`,todoDialogHint:`Goal is required; an empty title is derived from its first line`,todoCreate:`Create`,todoSave:`Save`,todoCreated:`Todo added`,todoSaved:`Todo saved`,todoFieldTitle:`Title`,todoFieldTitlePlaceholder:`Leave empty to derive from the goal`,todoFieldWorkspace:`Workspace`,todoWorkspaceNone:`None (not ready)`,todoWorkspaceUnavailable:`no longer registered`,todoFieldWorkspaceHint:`A todo without a workspace cannot run; one created in a Session defaults to that workspace`,todoWorkspaceSearchEmpty:`No matching workspace`,todoFieldGoal:`Goal`,todoRequired:`required`,todoFieldGoalPlaceholder:`One sentence on what should be achieved`,todoFieldContext:`Context`,todoFieldContextPlaceholder:`Key background, files, or constraints the implementer needs (only known facts)`,todoFieldProhibitions:`Prohibitions`,todoFieldProhibitionsPlaceholder:`Things that must not be done`,todoFieldAcceptance:`Acceptance`,todoFieldAcceptancePlaceholder:`What counts as done`,todoFieldDueAt:`Due at`,todoFieldDueHint:`Shown and sorted only; it never triggers a run`,todoFieldFlags:`Switches`,todoFieldRerunnable:`Allow another run after success`,todoFieldReport:`Ask for the report template ({name})`,todoFieldModel:`Model`,todoFieldEffort:`Reasoning effort`,todoFieldAgent:`Agent preset`,todoFieldPermission:`Permission`,todoOptionUnavailable:`unavailable`,todoFormNote:`Empty model, preset, and permission fields keep the dispatch defaults; permission uses the native DSH presets and manual runs keep native approvals.`,todoAutoSection:`Automatic runs`,todoAutoScheduleAt:`Run at`,todoAutoScheduleHint:`Runs once. If DSH is not running then, the next start within 24h catches up; later it is marked missed.`,todoAutoScheduleNone:`Leave empty to turn automatic runs off.`,todoAutoSetupHint:`The Host creates a fresh Session at the scheduled time even when this panel is closed.`,todoAutoUnavailable:`Automatic runs are unavailable: the Host Session services are not ready. Scheduling is disabled; manual runs still work.`,todoAutoRetry:`Automatic retries`,todoAutoRetrySuffix:`times`,todoAutoRetryHint:`0 means no retry; each retry is a new run record.`,todoAutoTimeout:`Run timeout (minutes)`,todoAutoTimeoutHint:`A timeout cancels the turn and records a timeout; it is not retried.`,todoAutoAllowHigh:`Allow this permission at unattended time`,todoAutoAllowHighHint:`Auto review and Full access bypass the default safe tiers; check this again after changing permission.`,todoAutoArmed:`Scheduled`,todoAutoFired:`Fired`,todoAutoMissed:`Missed`,todoAutoBlocked:`Blocked`,todoAutoCancelled:`Cancelled`,todoAutoAt:`Auto run: {time}`,todoAutoRemainingMinutes:`in about {n} min`,todoAutoRemainingHours:`in about {n} h`,todoAutoCancel:`Cancel schedule`,todoAutoReschedule:`Reschedule`,todoAutoNextRetry:`Next automatic retry: {time}`,todoAutoRetryMeta:`retry #{n}`,todoAutoRunTriggerSchedule:`Scheduled`,todoAutoRunTriggerRetry:`Auto retry`,todoAutoWorkspaceBusy:`Another automatic task is running in this workspace; manual runs are not blocked.`,todoAutoMissedHint:`More than 24h past its time, so it was not run; a manual run is still possible.`,todoAutoFiredHint:`Fired on schedule; see the run history below.`,todoAutoCancelHint:`Cancelling stops the automatic run; a manual run is still possible.`,todoAutoTimeoutFailure:`Automatic run timed out`,todoAutoNeedsHuman:`Needed human input; automation stopped`,todoAutoInterrupted:`The turn stopped after a Host restart`,todoAutoSteps:`Key steps`,todoAutoStepsHint:`Only a bounded excerpt of key steps is kept; open the Session for the full process.`,todoErrRetryInvalid:`Automatic retries must be an integer from 0 to 20.`,todoErrTimeoutInvalid:`Run timeout must be an integer from 1 to 1440 minutes.`,todoErrScheduleNeedsWorkspace:`Choose a workspace before scheduling an automatic run.`,todoErrSchedulePast:`The run time must be in the future.`,todoReasonTodoMissing:`The todo no longer exists; the plan cannot run.`,todoReasonNotOpen:`The todo is not open; the plan cannot run.`,todoReasonWorkspace:`The workspace is not ready (unset or removed from the registry).`,todoReasonPermission:`The permission preset is unavailable.`,todoReasonHighPermission:`Check “Allow this permission at unattended time” first.`,todoReasonAutoReview:`Auto review is unavailable, so the auto permission cannot be used.`,todoReasonNotRerunnable:`This todo already succeeded; enable rerunnable first.`,todoReasonMissed:`More than 24h past its time; it was missed.`,todoReasonRetryLimit:`The automatic retry limit was reached.`,todoReasonSuperseded:`A newer run has superseded this retry.`,todoReasonGeneric:`The plan cannot run.`},Tm={en:wm,zh:Cm,ja:wm,es:wm,fr:wm,de:wm,ru:wm,pt:wm};function Em(){return`session-${Dm()}`}function Dm(){try{return crypto.randomUUID()}catch{return`t-${Date.now()}-${Math.random().toString(16).slice(2)}`}}function Om(e){return new Promise(t=>{window.setTimeout(t,e)})}function km(e){if(e==null)return`unknown error`;if(typeof e==`string`)return e;let t=e.rpcError;return t&&typeof t.message==`string`?t.message:typeof e.message==`string`?e.message:String(e)}function Am(e,t){let n=e.split(`
`).map(e=>e.trim()).find(e=>e.length>0)??e;return n.length>t?`${n.slice(0,t)}…`:n}function jm(e){let t=e?.title?.trim();return t!==void 0&&t.length>0?t:void 0}function Mm(e){let t=e?.projectionValues?.contextPressure;if(!t)return null;let n=typeof t.projectedTokens==`number`?t.projectedTokens:t.pressureTokens,r=t.contextWindow;return typeof n!=`number`||typeof r!=`number`||r<=0?null:{percent:Math.max(0,Math.min(100,Math.round(n/r*100))),used:n,window:r}}function Nm(e){return e>=80?`var(--dsw-alias-state-error-primary)`:e>=50?`var(--dsw-alias-state-warn-primary)`:`var(--dsw-alias-state-success-primary)`}function Pm(e,t){let n=Date.now()-e;return n<6e4?t(`timeJustNow`):n<36e5?t(`timeMinutes`,{n:Math.floor(n/6e4)}):n<864e5?t(`timeHours`,{n:Math.floor(n/36e5)}):t(`timeDays`,{n:Math.floor(n/864e5)})}function Fm(e){if(e===void 0)return``;let t=Math.max(0,Math.floor((Date.now()-e)/1e3));return t<60?`${t}s`:`${Math.floor(t/60)}m ${String(t%60).padStart(2,`0`)}s`}function Im(e){return e.startedAt??e.createdAt}const Lm=[`image/png`,`image/jpeg`,`image/webp`,`image/gif`],Rm=20*1024*1024;async function zm(e){return await new Promise((t,n)=>{let r=new FileReader;r.onload=()=>{let e=typeof r.result==`string`?r.result:``,n=e.indexOf(`,`);t(n>=0?e.slice(n+1):``)},r.onerror=()=>{n(r.error??Error(`读取图片失败`))},r.readAsDataURL(e)})}function Bm(e){return!Number.isFinite(e)||e<=0?`0 B`:e<1024?`${e} B`:e<1024*1024?`${Math.round(e/1024)} KB`:`${(e/(1024*1024)).toFixed(1)} MB`}function Vm(e){let t=e?.projectionValues?.sessionListMetadata?.lastPromptAt;return typeof t==`number`&&t>0?t:e?.updatedAt??0}function Hm(e){let t=Math.max(0,Math.round(e/1e3));return`${Math.floor(t/60)}:${String(t%60).padStart(2,`0`)}`}function Um(e,t){let n=e?.displayReason;if(n&&typeof n==`object`){try{let e=t?.locale?.resolveText?.(n);if(typeof e==`string`&&e.trim().length>0)return e}catch{}if(typeof n.en==`string`&&n.en.trim().length>0)return n.en}let r=e?.reason;return typeof r==`string`&&r.trim().length>0?r:void 0}function Wm(e){let t=e?.data?.message?.content;return Array.isArray(t)?t.filter(e=>e&&e.type===`text`&&typeof e.text==`string`).map(e=>e.text).join(`
`).trim():``}function Gm(e){let t=e?.data?.message?.content;if(!Array.isArray(t))return{text:``,reasoning:``};let n=[],r=[];for(let e of t)!e||typeof e.text!=`string`||(e.type===`text`?n.push(e.text):e.type===`reasoning`&&r.push(e.text));return{text:n.join(`
`).trim(),reasoning:r.join(`
`).trim()}}const Km={bash:`processToolBash`,pwsh:`processToolBash`,read:`processToolRead`,read_image:`processToolReadImage`,write:`processToolWrite`,edit:`processToolEdit`,apply_patch:`processToolPatch`,grep:`processToolSearch`,glob:`processToolGlob`,web_search:`processToolWebSearch`,web_fetch:`processToolWebFetch`,run_code:`processToolCode`,todo_write:`processToolTodo`,present:`processToolPresent`,ask_user_question:`processToolAsk`,skill:`processToolSkill`,create_goal:`processToolGoalCreate`,get_goal:`processToolGoalView`,update_goal:`processToolGoalUpdate`,schedule_create:`processToolScheduleCreate`,schedule_list:`processToolScheduleList`,schedule_view:`processToolScheduleView`,schedule_edit:`processToolScheduleEdit`,schedule_delete:`processToolScheduleDelete`,schedule_update:`processToolScheduleUpdate`,cordis_package_inspect:`processToolCordisInspect`,cordis_runtime_inspect:`processToolCordisInspect`,cordis_run:`processToolCordisRun`,cordis_stop:`processToolCordisStop`,cordis_undefine:`processToolCordisRemove`,workflow:`processToolWorkflow`,ralph:`processToolRalph`,session_event_read:`processToolReadEvent`,session_event_search:`processToolSearchEvents`,session_event_trace:`processToolTraceEvent`,session_search:`processToolSearchSessions`,session_trace:`processToolTraceSession`,list_subagent_models:`processToolListModels`,subagent:`processToolSubagent`,list_agents:`processToolListAgents`,send_message:`processToolSendMessage`,interrupt_agent:`processToolInterruptAgent`,wait_agent:`processToolWaitAgent`,job_list:`processToolListJobs`,job_output:`processToolReadJob`,job_kill:`processToolKillJob`,terminal_open:`processToolOpenTerminal`,terminal_read:`processToolReadTerminal`,terminal_list:`processToolListTerminals`,terminal_signal:`processToolSignalTerminal`,terminal_close:`processToolCloseTerminal`,lsp:`processToolLsp`,find_definition:`processToolFindDefinition`,find_references:`processToolFindReferences`,find_implementation:`processToolFindImplementation`,hover_symbol:`processToolSymbol`,spawn_teammate:`processToolSpawnTeammate`,team_task_create:`processToolTeamTaskCreate`,team_task_get:`processToolTeamTaskGet`,team_task_update:`processToolTeamTaskUpdate`,team_task_list:`processToolTeamTaskList`};function qm(e,t){if(e.kind===`tool`){let n=Km[e.name];return n===void 0?e.name.startsWith(`mcp__`)||e.name===``?t(`processToolGeneric`):e.name:t(n)}return e.body===`reasoning`?t(`processThink`):e.body===`context`?t(`processContext`):``}function Jm(e){return e.kind===`tool`||e.body===`reasoning`||e.body===`context`}function Ym(e,t){return e.kind===`tool`?e.name===`bash`||e.name===`pwsh`?t(`processDetailCommand`):e.name===`web_fetch`?t(`processDetailUrl`):e.name===`web_search`||e.name===`grep`||e.name===`glob`?t(`processDetailQuery`):e.name===`read`||e.name===`read_image`||e.name===`write`||e.name===`edit`||e.name===`apply_patch`?t(`processDetailPath`):t(`processDetailInput`):t(`processDetailInput`)}function Xm(e){let t=e?.data?.content;return Array.isArray(t)?t.filter(e=>e&&typeof e.text==`string`).map(e=>e.text).join(`
`).trim():``}function Zm(e){let t=[e?.producer?.name,e?.producer?.label,e?.name,e?.label,e?.kind];for(let e of t)if(typeof e==`string`&&e.length>0)return e;return``}function Qm(e,t){if(typeof t!=`string`)return;let n;try{n=JSON.parse(t)}catch{return t}if(typeof n!=`object`||!n||Array.isArray(n))return t;let r=e=>typeof e==`string`&&e.length>0?e:void 0;if(e===`bash`||e===`pwsh`)return r(n.command)??t;if(e===`read`||e===`read_image`||e===`write`||e===`edit`||e===`apply_patch`)return r(n.file_path)??r(n.path)??t;if(e===`grep`||e===`glob`)return r(n.pattern)??r(n.query)??t;if(e===`web_fetch`)return r(n.url)??t;if(e===`web_search`){let e=Array.isArray(n.queries)?n.queries.filter(e=>typeof e==`string`&&e.length>0):[];if(e.length>0)return e.join(`, `)}return JSON.stringify(n,null,2)}function $m(e){let t=e?.data?.message?.content;if(!Array.isArray(t))return;let n=t.filter(e=>e&&typeof e.text==`string`).map(e=>e.text).join(`
`).trim();return n.length>0?n:void 0}function eh(e){return e.replace(/\r\n?/gu,`
`).split(`
`)}function th(e){let t=eh(e.oldText??``),n=eh(e.newText);if(e.oldText===null||e.oldText===``)return{rows:n.slice(0,400).map(e=>({kind:`add`,text:e})),truncated:n.length>400};let r=0;for(;r<t.length&&r<n.length&&t[r]===n[r];)r+=1;let i=t.length,a=n.length;for(;i>r&&a>r&&t[i-1]===n[a-1];)--i,--a;let o=[],s=t.length>600||n.length>600,c=(e,t)=>{if(o.length>=400){s=!0;return}o.push({kind:e,text:t})};for(let e=0;e<r;e+=1)c(`same`,t[e]);for(let e=r;e<Math.min(i,600);e+=1)c(`del`,t[e]);for(let e=r;e<Math.min(a,600);e+=1)c(`add`,n[e]);for(let e=i;e<t.length&&e-i<600;e+=1)c(`same`,t[e]);return{rows:o,truncated:s}}function nh(e,t,n){let r=[],i=Array.isArray(e?.data?.meta?.diffs)?e.data.meta.diffs:[];for(let e of i){let t=typeof e?.path==`string`?e.path:``;t===``||typeof e?.newText!=`string`||r.push({path:t,oldText:typeof e.oldText==`string`?e.oldText:null,newText:e.newText})}if(r.length>0)return r.slice(0,5);if(n!==`write`&&n!==`edit`)return;let a;try{a=typeof t?.data?.arguments==`string`?JSON.parse(t.data.arguments):void 0}catch{return}let o=typeof a?.file_path==`string`?a.file_path:typeof a?.path==`string`?a.path:``;if(o===``)return;if(n===`write`){let e=typeof a?.content==`string`?a.content:typeof a?.file_text==`string`?a.file_text:``;return e===``?void 0:[{path:o,oldText:null,newText:e}]}let s=typeof a?.old_string==`string`?a.old_string:null,c=typeof a?.new_string==`string`?a.new_string:``;if(c!==``)return[{path:o,oldText:s,newText:c}]}function rh(e){let t=!1,n=e=>{if(e!==void 0)return e.length<=om?e:(t=!0,e.slice(0,om))};return{...e.input===void 0?{}:{input:n(e.input)},...e.output===void 0?{}:{output:n(e.output)},...e.text===void 0?{}:{text:n(e.text)},...e.diffs===void 0?{}:{diffs:e.diffs.map(e=>({path:e.path,oldText:e.oldText===null?null:n(e.oldText)??null,newText:n(e.newText)??``}))},...t?{truncated:!0}:{}}}function ih(e,t){let n=String(e).replace(/\s+/g,` `).trim();return n.length>t?`${n.slice(0,t)}…`:n}function ah(e){return e.replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi,`Bearer …`).replace(/\b(token|password|secret|api[_-]?key)\b(\s*[=:]\s*)[^\s,;"']+/gi,`$1$2…`)}function oh(e){let t=[];for(let n of e.split(`
`)){let e=/^\*\*\* (?:Update|Add|Delete) File:\s*(.+)$/u.exec(n)??/^\*\*\* Move to:\s*(.+)$/u.exec(n);e?.[1]!==void 0&&e[1].trim()!==``&&t.push(e[1].trim())}return t}function sh(e,t){if(typeof t!=`string`)return``;let n;try{n=JSON.parse(t)}catch{return ih(ah(t),96)}if(typeof n!=`object`||!n||Array.isArray(n))return``;let r=e=>typeof e==`string`?e:``,i=``;switch(e){case`bash`:i=r(n.description)||r(n.command).split(`
`)[0];break;case`read`:case`write`:case`edit`:case`str_replace_editor`:i=r(n.file_path)||r(n.path);break;case`grep`:case`glob`:i=r(n.pattern);break;case`present`:{let e=Array.isArray(n.files)?n.files:[],t=r(e[0]?.path).split(`/`).pop()??``;i=e.length>1?`${t} +${e.length-1}`:t;break}case`ask_user_question`:{let e=Array.isArray(n.questions)?n.questions[0]:void 0;i=r(e?.header)||r(e?.question);break}case`web_search`:i=(Array.isArray(n.queries)?n.queries:[]).filter(e=>typeof e==`string`&&e!==``).join(`, `);break;case`web_fetch`:i=r(n.url);break;case`apply_patch`:{let e=oh(r(n.input)||r(n.patch)),t=e[0]??``;i=e.length>1?`${t} +${e.length-1}`:t;break}case`skill`:i=r(n.name);break;case`subagent`:i=r(n.description)||r(n.agent)||r(n.prompt);break;case`send_message`:i=[r(n.agent)||r(n.to),r(n.text)||r(n.message)].filter(e=>e!==``).map(e=>ih(e,60)).join(` · `);break;case`list_agents`:case`wait_agent`:case`interrupt_agent`:i=r(n.agent)||r(n.agentId)||r(n.name);break;case`run_code`:i=r(n.description)||r(n.language);break;case`create_goal`:case`get_goal`:case`update_goal`:i=r(n.objective)||r(n.action);break;case`schedule_create`:case`schedule_list`:case`schedule_view`:case`schedule_edit`:case`schedule_delete`:case`schedule_update`:i=r(n.name)||r(n.title)||r(n.id);break;case`job_output`:case`job_kill`:i=r(n.jobId)||r(n.id);break;case`terminal_open`:case`terminal_read`:case`terminal_signal`:case`terminal_close`:i=r(n.sessionId)||r(n.command);break;case`todo_write`:i=Array.isArray(n.todos)?String(n.todos.length):``;break;case`task`:i=r(n.description);break;default:for(let e of Object.values(n))if(typeof e==`string`&&e!==``){i=e;break}}return ih(ah(i),96)}function ch(e,t){if(t===void 0)return``;let n=Math.max(0,t-e)/1e3;return n<10?`${n.toFixed(1)}s`:n<60?`${Math.round(n)}s`:`${Math.floor(n/60)}m ${Math.round(n%60)}s`}function lh(e,t){let n=e.slice(0,t),r=n.lastIndexOf(`
`)+1,i=/^(\s*)\/([^\s/]*)$/.exec(n.slice(r));if(i)return{kind:`/`,start:r+i[1].length,caret:t,query:i[2]};let a=/(^|[\s，。；：、])@"([^"]*)$/.exec(n);if(a)return{kind:`@`,start:t-a[2].length-2,caret:t,query:a[2],quoted:!0};let o=/(^|[\s，。；：、])@([^\s@，。；：、]*)$/.exec(n);if(o)return{kind:`@`,start:t-o[2].length-1,caret:t,query:o[2]};let s=/(^|[\s，。；：、])#([^\s#]*)$/.exec(n);return s?{kind:`#`,start:t-s[2].length-1,caret:t,query:s[2]}:null}function uh(e){return e.replace(/(^|[\s，。；：、])@(?:"[^"\n]*"|[^\s@\n，。；：、]*)/gu,`$1`).replace(/[ \t]+([，。；：、])/gu,`$1`).replace(/[ \t]{2,}/gu,` `).replace(/^[ \t]+|[ \t]+$/gu,``)}function dh(e,t,n){let r=t===`directory`?`${e}/`:e;if(!/[\u0000-\u001f\u007f-\u009f"]/u.test(r))return n||/\s/u.test(r)?t===`directory`?`@"${r}`:`@"${r}"`:`@${r}`}function fh(e,t){if(t.length===0)return 1;let n=e.toLowerCase(),r=t.toLowerCase(),i=0,a=-2,o=0;for(let e of r){let t=n.indexOf(e,i);if(t<0)return-1;o+=t===a+1?4:1,o+=Math.max(0,8-Math.floor(t/16)),a=t,i=t+1}return o}function ph(e){let t=e.split(`
`).map(e=>e.trim()).filter(e=>e.length>0),n=t.find(e=>/^改动[:：]/.test(e));if(n)return n.replace(/^改动[:：]\s*/,``);let r=t.find(e=>/^交接[:：]/.test(e));return r?r.replace(/^交接[:：]\s*/,``):(t[0]??``).replace(/^#{1,6}\s*/,``).replace(/^[>*+-]\s*/,``)}const mh=[`path`,`file_path`,`filePath`,`target`,`file`],hh=[`/usr`,`/opt`,`/Applications`,`/System`,`/bin`,`/sbin`,`/Library`,`/private`,`/etc`,`/var`,`/dev`,`/tmp`];function gh(e){for(let t of hh)if(e===t||e.startsWith(`${t}/`))return!0;return/(^|\/)(node_modules|\.git)(\/|$)/.test(e)}function _h(e,t){let n=e.trim();return n.length<=t?n:`${n.slice(0,Math.max(0,t-1)).trimEnd()}…`}function vh(e){let t=(e?.type===`user/message`?e?.data:e?.data?.message)?.content;return Array.isArray(t)?t.filter(e=>e&&e.type===`text`&&typeof e.text==`string`).map(e=>e.text).join(`
`).trim():``}function yh(e){let t=e,n=t.search(/完成后请在最后一条消息按以下格式汇报[：:]/);n>=0&&(t=t.slice(0,n));let r=t.indexOf(`【上一会话交接】`);if(r>=0){let e=t.indexOf(`任务：`,r);t=e>=0?`${t.slice(0,r)}${t.slice(e+3)}`:t.slice(0,r)}return t=t.replace(/【调度台(?:派单|追问)】/g,``).replace(/^工作区：.*$/gm,``).replace(/^任务：\s*$/gm,``).replace(/^请继续当前任务.*$/gm,``),t.replace(/\n{3,}/g,`

`).trim()}function bh(e,t){let n=new Set,r=[],i=t.replace(/\/+$/,``);for(let t=e.length-1;t>=0;--t){let a=e[t];if(a?.type!==`tool/call`)continue;let o;try{o=JSON.parse(typeof a.data?.arguments==`string`?a.data.arguments:`{}`)}catch{continue}for(let e of mh){let t=o?.[e];if(typeof t!=`string`||t.length===0||!t.includes(`/`)||/^[a-z][a-z0-9+.-]*:\/\//i.test(t)||gh(t))continue;let a=i.length>0&&t.startsWith(`${i}/`)?t.slice(i.length+1):t;if(!n.has(a)&&(n.add(a),r.push(a),r.length>=20))return r}}return r}function xh(e){let t=[],n=[],r=[];for(let i of e.events){if(i?.type===`user/message`){let e=yh(vh(i));if(e.length===0)continue;if(t.length===0){t.push(e);continue}if(n[n.length-1]===e)continue;n.push(e);continue}if(i?.type===`assistant/message`){let e=vh(i);e.length>0&&r.push(e)}}let i=n.slice(-4),a=r.slice(-2),o=bh(e.events,e.workspacePath);if(t.length===0&&i.length===0&&a.length===0&&o.length===0)return``;let s=Math.max(500,e.budget),c=Math.max(120,Math.floor(s*.25)),l=Math.max(80,Math.floor(s*.2)),u=Math.max(200,Math.floor(s*.45)),d=i.length>0?Math.max(60,Math.min(180,Math.floor(l/i.length))):180,f=a.length>0?Math.max(120,Math.floor(u/a.length)):u,p=[`【交接开始｜来自会话「${e.title}」】`,`以下是从上一轮工作带过来的背景，不是本次要做的事。`,``,`来源：${e.workspaceTitle} · ${e.when} · sessionId=${e.sessionId}`];if(t.length>0&&p.push(`目标：${_h(t[0],c)}`),i.length>0){p.push(`后续要求：`);for(let e of i)p.push(`- ${_h(e,d)}`)}if(a.length>0&&(p.push(`最近进展：`),a.forEach((e,t)=>{t>0&&p.push(``),p.push(_h(e,f))})),o.length>0){p.push(`动过的文件：`);for(let e of o)p.push(`- ${_h(e,120)}`)}return e.partial&&p.push(`（这个会话更长，交接只覆盖最近一段）`),p.push(`【交接结束｜以下是本次任务】`),p.join(`
`)}function Sh(e){if(e.title.trim().length>0)return e.title;let t=e.path.split(`/`).filter(Boolean);return t[t.length-1]??e.path}function Ch(e){let t=e.trim();return t.length>0?t.slice(0,1).toUpperCase():`·`}function wh(e,t){if(t.length===0||fh(`${e.title} ${e.workspaceTitle} ${e.sessionTitle??``}`,t)>=0)return!0;let n=t.toLowerCase();return e.turns.some(e=>e.task.toLowerCase().includes(n))}function Th(e){return e.turns[e.turns.length-1]}function Eh(e){for(let t=e.turns.length-1;t>=0;--t){let n=e.turns[t];if(n!==void 0&&n.status!==`queued`)return n}}function Dh(e){return e.status===`running`||e.status===`needs-input`}function Oh(e,t){return t.status!==`queued`||t.startedAt===void 0||e.turns.some(e=>e!==t&&Dh(e))?!1:e.turns.find(e=>e.status===`queued`)===t}function kh(e,t){return t.status!==`queued`||Oh(e,t)}function Ah(e){return e.turns.some(t=>kh(e,t))?e.turns.filter(t=>!kh(e,t)):[]}function jh(e){let t=e.turns.filter(t=>kh(e,t));return t.length===0?e.turns.slice():t}function Mh(e){return e.slice().sort((e,t)=>Number(Dh(t))-Number(Dh(e))||t.createdAt-e.createdAt)}function Nh(e,t){return Oh(e,t)?`running`:t.status}function Ph(e){let t=e.turns;return t.some(e=>e.status===`needs-input`)?`needs-input`:t.some(e=>e.status===`running`)||t.some(t=>Oh(e,t))?`running`:t.some(e=>e.status===`queued`)?`queued`:t.some(e=>e.sessionContinues!==void 0)?`running`:Th(e)?.status??`done`}function Fh(e){return e.turns.find(e=>e.status===`running`||e.status===`needs-input`)}function Ih(e){return e.status===`queued`||e.status===`running`||e.status===`needs-input`}function Lh(e){return e.turns.some(Ih)}function Rh(e){return e.turns.some(e=>e.status===`queued`)}function zh(e){Ih(e)&&(e.status=`failed`,e.error=`这条记录缺少可核对的请求，旧版本没有收尾；会话可能已经结束，请重试`,e.endedAt??=Date.now())}function Bh(e){return e.promptSeq!==void 0||e.agentTurn!==void 0?!0:e.status===`running`||e.status===`needs-input`||e.status===`done`||e.status===`stopped`}function Vh(e){let t=`继续上一轮没做完的部分，从停下的地方接着做；已经完成的步骤不要重做。`,n=(e.error??``).replace(/\s+/gu,` `).trim();return n.length===0?t:`${t}上一轮中断的原因：${n.slice(0,160)}`}function Hh(e){for(;e.turns.length>40;){let t=e.turns.findIndex(e=>!Ih(e));if(t<0)return;e.turns.splice(t,1),e.turnsTrimmed=(e.turnsTrimmed??0)+1}}function Uh(e){let t=JSON.stringify(e),n=2166136261,r=2654435769;for(let e=0;e<t.length;e+=1){let i=t.charCodeAt(e);n=Math.imul(n^i,16777619),r=Math.imul(r^i+e,2246822507)}return`${t.length}:${(n>>>0).toString(36)}${(r>>>0).toString(36)}`}function Wh(e){let t=[],n=[];for(let r of e){let{turns:e,...i}=r;t.push(i),e.forEach((e,t)=>n.push({...e,threadId:r.id,order:t}))}return{threads:t,turns:n}}function Gh(e){let t=new Map;for(let n of e.threads)t.set(`threads:${n.id}`,{signature:Uh(n),table:`threads`,key:n.id,value:n});for(let n of e.turns){let e=`${n.threadId}_${n.id}`;t.set(`turns:${e}`,{signature:Uh(n),table:`turns`,key:e,value:n})}return t}function Kh(e){let t=e.indexOf(`:`);if(t<0)return null;let n=e.slice(0,t),r=e.slice(t+1);return n===`threads`||n===`turns`?[n,r]:null}function qh(e){return!e||typeof e!=`object`||e.kind!==`image`&&e.kind!==`file`||typeof e.name!=`string`||typeof e.bytes!=`number`?null:{kind:e.kind,name:e.name,bytes:e.bytes,...typeof e.thumb==`string`?{thumb:e.thumb}:{}}}function Jh(e){if(!e||typeof e!=`object`||!Array.isArray(e.files)||typeof e.seq!=`number`||typeof e.turn!=`number`)return;let t=[];for(let n of e.files)!n||typeof n.path!=`string`||typeof n.display!=`string`||t.push({path:n.path,display:n.display,added:typeof n.added==`number`?n.added:0,deleted:typeof n.deleted==`number`?n.deleted:0,...n.binary===!0?{binary:!0}:{},...n.oversized===!0?{oversized:!0}:{}});if(t.length!==0)return{seq:e.seq,turn:e.turn,files:t,total:typeof e.total==`number`?e.total:t.length,added:typeof e.added==`number`?e.added:t.reduce((e,t)=>e+t.added,0),deleted:typeof e.deleted==`number`?e.deleted:t.reduce((e,t)=>e+t.deleted,0)}}function Yh(e){let t={};return typeof e.width==`number`&&Number.isFinite(e.width)&&(t.width=e.width),typeof e.height==`number`&&Number.isFinite(e.height)&&(t.height=e.height),typeof e.listWidth==`number`&&Number.isFinite(e.listWidth)&&(t.listWidth=e.listWidth),t}function Xh(e,t){if(!e||typeof e!=`object`||typeof e.task!=`string`||typeof e.status!=`string`)return;let n=e.status===`queued`||e.status===`running`||e.status===`needs-input`||e.status===`done`||e.status===`failed`||e.status===`stopped`?e.status:`done`,r=[];if(Array.isArray(e.attachments))for(let t of e.attachments){let e=qh(t);e&&r.push(e)}let i=Zh(e.steers),a=n!==`queued`&&n!==`running`&&n!==`needs-input`;return{id:typeof e.id==`string`&&e.id.length>0?e.id:`turn-${t+1}`,task:e.task,status:n,createdAt:typeof e.createdAt==`number`?e.createdAt:Date.now(),...r.length>0?{attachments:r}:{},...typeof e.startedAt==`number`?{startedAt:e.startedAt}:{},...typeof e.endedAt==`number`?{endedAt:e.endedAt}:{},...typeof e.report==`string`&&a?{report:e.report}:{},...typeof e.error==`string`?{error:e.error}:{},...typeof e.requestId==`string`?{requestId:e.requestId}:{},...typeof e.agentTurn==`number`?{agentTurn:e.agentTurn}:{},...typeof e.promptSeq==`number`?{promptSeq:e.promptSeq}:{},...e.changes===void 0?{}:{changes:Jh(e.changes)},...typeof e.endReason==`string`?{endReason:e.endReason}:{},...e.steering===!0?{steering:!0}:{},...e.steerAtTurn===null||typeof e.steerAtTurn==`number`?{steerAtTurn:e.steerAtTurn}:{},...i===void 0?{}:{steers:i},...typeof e.sessionContinues?.since==`number`?{sessionContinues:{since:e.sessionContinues.since}}:{}}}function Zh(e){if(!Array.isArray(e))return;let t=[];for(let n of e)!n||typeof n.text!=`string`||n.text.length===0||t.push({text:n.text,at:typeof n.at==`number`?n.at:0});return t.length>0?t:void 0}function Qh(e){if(!e||typeof e.id!=`string`||typeof e.workspaceId!=`string`)return;let t=[];if(Array.isArray(e.turns))for(let[n,r]of e.turns.entries()){let e=Xh(r,n);e&&t.push(e)}if(t.length===0&&typeof e.task==`string`&&typeof e.status==`string`){let n=Xh({id:`${e.id}:1`,task:e.task,status:e.status,createdAt:e.createdAt,startedAt:e.startedAt,endedAt:e.endedAt,report:e.report,error:e.error,attachments:e.attachments},0);n&&(zh(n),t.push(n))}if(t.length===0)return;let n=t[t.length-1],r=t[0],i=typeof e.sessionId==`string`&&e.sessionId.length>0?e.sessionId:void 0,a=typeof e.sessionTitle==`string`&&e.sessionTitle.length>0?e.sessionTitle:void 0;return{id:e.id,workspaceId:e.workspaceId,workspaceTitle:typeof e.workspaceTitle==`string`?e.workspaceTitle:``,title:typeof e.title==`string`&&e.title.length>0?e.title:Am(r.task,72),mode:e.mode===`continue`||e.mode===`fork`?e.mode:`new`,createdAt:typeof e.createdAt==`number`?e.createdAt:r.createdAt,updatedAt:typeof e.updatedAt==`number`?e.updatedAt:n.createdAt,turns:t,...i===void 0?{}:{sessionId:i},...a===void 0?{}:{sessionTitle:a},...e.filed===!0?{filed:!0}:{},...typeof e.filedAt==`number`?{filedAt:e.filedAt}:{},...typeof e.agentPreset==`string`&&e.agentPreset.length>0?{agentPreset:e.agentPreset}:{},...typeof e.turnsTrimmed==`number`&&e.turnsTrimmed>0?{turnsTrimmed:e.turnsTrimmed}:{},...typeof e.pendingKey==`string`&&e.pendingKey.length>0?{pendingKey:e.pendingKey}:{}}}async function $h(e){try{let t=await createImageBitmap(e),n=Math.min(1,480/Math.max(1,t.width)),r=document.createElement(`canvas`);r.width=Math.max(1,Math.round(t.width*n)),r.height=Math.max(1,Math.round(t.height*n));let i=r.getContext(`2d`);return i?(i.drawImage(t,0,0,r.width,r.height),t.close?.(),r.toDataURL(`image/jpeg`,.66)):void 0}catch{return}}function eg(e){let t={};if(typeof e!=`object`||!e)return t;for(let[n,r]of Object.entries(e)){if(!Array.isArray(r))continue;let e=[];for(let t of r){let n=t;typeof n?.path!=`string`||n.path.length===0||e.push({path:n.path,mode:n.mode===`ro`?`ro`:`rw`})}e.length>0&&(t[n]=e)}return t}var tg=class{ctx;listeners=new Set;watches=new Map;queuePolls=new Map;inputPolls=new Map;bootActiveTurns=new Set;recoveringTurns=new Set;idleTimers=new Map;todoLists=new Map;activeTurn=new Map;foreignPrompt=new Map;agentTurns=new Map;processes=new Map;answerText=new Map;liveRev=0;replyOpen=new Map;allTurnsOpen=new Map;awaySince=null;snapshot={threads:[],unread:0,error:null,ready:!1,toast:null,roots:{},rootsSupported:!1,todos:[],todoRuns:[],todoSchedules:[],todoAutoAvailable:!1,todoStorage:`idle`,taskFilterNonce:0};threads=[];roots={};rootsSupported=!1;todos=[];todoRuns=[];todoSchedules=[];todoAutoAvailable=!1;todoStorage=`idle`;todoError=null;todoRev=0;todoRequestSeq=0;todoReconcileTimer=null;todoReconciling=!1;todoReconcilePending=!1;todoReconcileBlockedUntil=0;settings={...gm};ui={workspaceCollapsed:!1,filedCollapsed:!1,selectedWorkspaceId:null,workspaceFilterIds:[],feedLayout:`list`,view:`dispatch`};taskFilterNonce=0;drafts=new Map;unread=0;lastError=null;errorTimer=null;toast=null;toastTimer=null;returnSessionId=void 0;saveTimer=null;lastSignature=``;storageMode=`pending`;storageNotice=null;ledgerFailure=null;ledgerRev=0;persisted=new Map;persistedGlobal=``;writeChain=Promise.resolve();bootingWrites=!1;pendingUnsubscribe=void 0;models=null;modelDefault=null;permissions=null;permissionDefault=``;agents=null;modelsLoaded=!1;modelCatalogSeq=0;modelCatalogRev=0;permissionsLoaded=!1;agentsLoaded=!1;controlCtx=null;agentCtx=null;inputCtx=null;focus=null;focusNonce=0;replyFold=0;repliesFolded=!1;draftSessions=new Map;draftCreating=new Map;disposed=!1;panelOpen=!1;constructor(e){this.ctx=e,this.loadLegacy()}subscribe=e=>(this.listeners.add(e),()=>{this.listeners.delete(e)});getSnapshot=()=>this.snapshot;getSettings(){return this.settings}getUi(){return this.ui}t(e){try{return this.ctx.locale.bind(Q)(e)}catch{return e}}setWorkspaceCollapsed(e){this.ui.workspaceCollapsed!==e&&(this.ui={...this.ui,workspaceCollapsed:e},this.emit(),this.save())}setFeedLayout(e){this.ui.feedLayout!==e&&(this.ui={...this.ui,feedLayout:e},this.emit(),this.save())}reorderFeed(e,t,n){if(e===t)return;let r=this.threads.find(t=>t.id===e);if(r===void 0||!this.threads.some(e=>e.id===t))return;let i=this.threads.filter(t=>t.id!==e),a=i.findIndex(e=>e.id===t);a<0||(i.splice(n?a+1:a,0,r),this.threads=i,this.emit(),this.save())}setFiledCollapsed(e){this.ui.filedCollapsed!==e&&(this.ui={...this.ui,filedCollapsed:e},this.emit(),this.save())}foldReplies(e){this.repliesFolded=e,this.replyFold+=1;for(let t of this.threads)for(let n of t.turns)this.replyOpen.set(this.liveKey(t,n),e);this.emit()}adoptSessionTitle(e,t){e.sessionTitle!==t&&(e.sessionTitle=t,this.emit(),this.save())}selectWorkspace(e){this.ui.selectedWorkspaceId!==e&&(this.ui={...this.ui,selectedWorkspaceId:e},this.emit(),this.save())}toggleWorkspaceFilter(e){let t=this.ui.workspaceFilterIds;this.setWorkspaceFilter(t.includes(e)?Sp(t,[e]):xp(t,e))}setWorkspaceFilter(e){let t=bp(e),n=this.ui.workspaceFilterIds;t.length===n.length&&t.every((e,t)=>e===n[t])||(this.ui={...this.ui,workspaceFilterIds:t},this.emit(),this.save())}pruneWorkspaceFilter(e){let t=new Set(e),n=this.ui.workspaceFilterIds.filter(e=>t.has(e)),r=n.length!==this.ui.workspaceFilterIds.length,i=this.ui.workspaceTagOrder,a=i?.filter(e=>t.has(e)),o=i!==void 0&&a!==void 0&&a.length!==i.length;if(!r&&!o)return;let s={...this.ui,workspaceFilterIds:n};o&&(a.length>0?s.workspaceTagOrder=a:delete s.workspaceTagOrder),this.ui=s,this.emit(),this.save()}setWorkspaceTagWidth(e){let t=wp(e,Cp);this.ui.workspaceTagWidth!==t&&(this.ui={...this.ui,workspaceTagWidth:t},this.emit(),this.save())}setWorkspaceTagOrder(e){let t=e===null?void 0:bp(e),n=this.ui.workspaceTagOrder;if(t===void 0?n===void 0:n!==void 0&&n.length===t.length&&n.every((e,n)=>e===t[n]))return;let r={...this.ui};t===void 0||t.length===0?delete r.workspaceTagOrder:r.workspaceTagOrder=t,this.ui=r,this.emit(),this.save()}resetWorkspaceTagOrder(){this.setWorkspaceTagOrder(null)}revealWorkspaceForDispatch(e){this.ui={...this.ui,workspaceFilterIds:xp(this.ui.workspaceFilterIds,e)},this.taskFilterNonce+=1,this.emit(),this.save()}getThreads(){return this.threads}viewerPrefs(){return this.ui.viewer??{}}setViewerPrefs(e){this.ui={...this.ui,viewer:{...this.ui.viewer,...e}},this.save()}openChoice(e){let t=vm(e);return this.settings.openers.kinds[t]??this.settings.openers.fallback}setOpener(e,t){let n={fallback:this.settings.openers.fallback,kinds:{...this.settings.openers.kinds}};e===null?n.fallback=t:n.kinds[e]=t,this.updateSettings({openers:n})}rememberOpenPath(e,t){this.lastOpenByKind.set(vm(t),{path:t,sessionId:e})}lastOpenOf(e){return e===null?this.lastOpenByKind.values().next().value:this.lastOpenByKind.get(e)}linkRule(){return this.settings.openers.link}linkTarget(e,t){let n=this.settings.openers.link;return n===`system`||!t?`system`:n===`browser`||ym(e)?`browser`:`system`}setLinkRule(e){this.updateSettings({openers:{...this.settings.openers,link:e}})}async applicationsFor(e,t){let n=v_(t).toLowerCase(),r=this.appCache.get(n);if(r!==void 0)return r;let i=await this.probeFileApplications(e,t);return i!==null&&this.appCache.set(n,i),i}async canOpenDesktop(){if(this.desktopOpen!==null)return this.desktopOpen;try{let e=this.desktopFiles(),t=e&&typeof e.canOpen==`function`?await this.call(()=>e.canOpen()):await this.call(()=>this.ctx.remote.session.canOpenWorkspacePath());this.desktopOpen=t===!0}catch{this.desktopOpen=!1}return this.desktopOpen}async probeFileApplications(e,t){if(!await this.canOpenDesktop())return null;try{let n=await this.absolutePathOf(e,t),r=this.desktopFiles(),i=r&&typeof r.applications==`function`?await this.call(()=>r.applications({path:n})):await this.call(()=>this.ctx.remote.session.workspacePathApplications({path:n}));return Array.isArray(i)?i:null}catch{return null}}async openExternally(e,t,n){if(!await this.canOpenDesktop())return{kind:`unsupported`};let r=t;try{r=await this.absolutePathOf(e,t)}catch{}let i=this.desktopFiles(),a=e=>this.call(()=>i&&typeof i.open==`function`?i.open(e):this.ctx.remote.session.openWorkspacePath(e));try{if(n.target===`reveal`)return await a({path:r,action:`reveal`}),{kind:`revealed`};if(n.target===`app`){let i=await this.probeFileApplications(e,t)??[],o=i.find(e=>e?.id===n.appId)??i.find(e=>n.appName!==void 0&&e?.name===n.appName);return o===void 0?(await a({path:r}),{kind:`fallback`}):(await a({path:r,application:o.id}),{kind:`opened`})}return await a({path:r}),{kind:`opened`}}catch(e){return{kind:`failed`,message:km(e)}}}async absolutePathOf(e,t){let n=await this.workspaceFileStat(e,t);return typeof n?.absolutePath==`string`&&n.absolutePath.length>0?n.absolutePath:t}loadLegacy(){try{let e=window.localStorage.getItem(im);if(e){let t=JSON.parse(e);if(t&&Array.isArray(t.threads)){let e=[];for(let n of t.threads){let t=Qh(n);t&&e.push(t)}this.threads=e.slice(0,160)}this.settings=this.normalizeSettings(t?.settings),this.ui=this.normalizeUi(t?.ui)}}catch{this.threads=[],this.settings={...gm},this.ui={workspaceCollapsed:!1,filedCollapsed:!1,selectedWorkspaceId:null,workspaceFilterIds:[],feedLayout:`list`,view:`dispatch`}}this.snapshot={threads:this.threads.slice(),unread:0,error:null,ready:!0,toast:null,roots:this.roots,rootsSupported:this.rootsSupported,todos:[],todoRuns:[],todoSchedules:[],todoAutoAvailable:!1,todoStorage:`idle`,taskFilterNonce:0}}legacyRows(){try{let e=window.localStorage.getItem(im);if(!e)return null;let t=JSON.parse(e),n=[];for(let e of t?.threads??[]){let t=Qh(e);t&&n.push(t)}if(n.length===0)return null;let r=Wh(n.slice(0,160));return{threads:r.threads,turns:r.turns,global:{settings:this.normalizeSettings(t?.settings),ui:this.normalizeUi(t?.ui)}}}catch{return null}}ledgerUrl(e){return new URL(`api/dispatch-board/${e}`,document.baseURI).href}async fetchLedgerState(){try{let e=await fetch(this.ledgerUrl(`state`),{method:`GET`,headers:{accept:`application/json`},signal:AbortSignal.timeout(4e3)});if(!e.ok)return this.ledgerFailure=`HTTP ${e.status}`,null;let t=await e.json();return t?.ok===!0?(this.ledgerFailure=null,t):(this.ledgerFailure=typeof t?.error==`string`?t.error:`state rejected`,null)}catch(e){return this.ledgerFailure=e instanceof Error?e.message:String(e),null}}async ledgerRequest(e,t){try{let n=await fetch(this.ledgerUrl(e),{method:t===void 0?`GET`:`POST`,headers:t===void 0?{accept:`application/json`}:{"content-type":`application/json`},body:t===void 0?void 0:JSON.stringify(t),signal:AbortSignal.timeout(15e3)}),r=await n.json().catch(()=>null);return r===null?{ok:!1,status:n.status}:{...r,status:n.status}}catch{return null}}async bootLedger(){let e=null;for(let t of cm)if(t>0&&await new Promise(e=>window.setTimeout(e,t)),e=await this.fetchLedgerState(),e!==null)break;if(e===null){this.setLedgerOffline(this.t(`storageOffline`));return}if(e.global?.importedAt===void 0||e.global?.importedAt===null){let t=this.legacyRows();if(t!==null){let n=await this.ledgerRequest(`import`,t),r=n?.ok===!0?await this.fetchLedgerState():null,i=r?.global?.importedCounts;if(!(n?.ok===!0&&i?.threads===t.threads.length&&i?.turns===t.turns.length&&Array.isArray(r?.threads)&&r.threads.length===t.threads.length&&Array.isArray(r?.turns)&&r.turns.length===t.turns.length)){this.setLedgerOffline(this.t(`storageImportFailed`));return}e=r}}this.applyLedgerState(e)}applyLedgerState(e){let t=new Map;for(let n of e.turns??[]){let{threadId:e,order:r,...i}=n??{};if(typeof e!=`string`)continue;let a=t.get(e)??[];a.push({order:typeof r==`number`?r:0,turn:i}),t.set(e,a)}let n=[],r=[...e.threads??[]].sort((e,t)=>(t?.updatedAt??0)-(e?.updatedAt??0));for(let e of r){let r=(t.get(e?.id)??[]).sort((e,t)=>e.order-t.order).map(e=>e.turn),i=Qh({...e,turns:r});i&&n.push(i)}this.adoptLedgerThreads(n),this.settings=this.normalizeSettings(e.global?.settings),this.ui=this.normalizeUi(e.global?.ui),this.ledgerRev=typeof e.global?.rev==`number`?e.global.rev:0,this.storageMode=`host`,this.storageNotice=null;let i=Wh(this.threads);this.persisted=new Map([...Gh(i)].map(([e,t])=>[e,t.signature])),this.persistedGlobal=Uh({settings:this.settings,ui:this.ui}),this.emit(),this.bootingWrites&&(this.bootingWrites=!1,this.save())}adoptLedgerThreads(e){let t=new Map(this.threads.map(e=>[e.id,e]));for(let n=0;n<e.length;n+=1){let r=e[n],i=t.get(r.id);if(i===void 0)continue;let a=new Map(i.turns.map(e=>[e.id,e]));for(let e=0;e<r.turns.length;e+=1){let t=r.turns[e],n=a.get(t.id);n!==void 0&&(Object.assign(n,t),r.turns[e]=n)}let o=i;for(let e of Object.keys(o))Object.prototype.hasOwnProperty.call(r,e)||delete o[e];Object.assign(i,r),e[n]=i}this.threads=e}setLedgerOffline(e){this.storageMode=`offline`,this.storageNotice=this.ledgerFailure===null?e:`${e}（${this.ledgerFailure}）`,this.emit()}save(){if(this.storageMode!==`offline`){if(this.storageMode!==`host`){this.bootingWrites=!0;return}this.saveTimer!==null&&window.clearTimeout(this.saveTimer),this.saveTimer=window.setTimeout(()=>{this.saveTimer=null,this.writeChain=this.writeChain.then(()=>this.flushLedger()).catch(()=>void 0)},250)}}async flushLedger(){if(this.storageMode!==`host`)return;let e=Gh(Wh(this.threads)),t=[];for(let[n,r]of e)this.persisted.get(n)!==r.signature&&t.push({table:r.table,key:r.key,value:r.value});for(let n of this.persisted.keys()){if(e.has(n))continue;let r=Kh(n);r!==null&&t.push({table:r[0],key:r[1],del:!0})}let n={settings:this.settings,ui:this.ui},r=Uh(n),i=r!==this.persistedGlobal;if(t.length===0&&!i)return;let a=new Map(this.persisted);for(let r=0;r<Math.max(t.length,1);r+=400){let o=t.slice(r,r+400),s=await this.ledgerRequest(`write`,{baseRev:this.ledgerRev,ops:o,...i&&r===0?{global:n}:{}});if(s===null||s.ok!==!0){if(s?.error===`rev-conflict`){let e=await this.fetchLedgerState();e!==null&&(this.applyLedgerState(e),this.notify(this.t(`storageConflict`)));return}this.setLedgerOffline(this.t(`storageWriteFailed`));return}typeof s.rev==`number`&&(this.ledgerRev=s.rev);for(let t of o){let n=`${t.table}:${t.key}`,r=e.get(n)?.signature;t.del===!0||r===void 0?a.delete(n):a.set(n,r)}}this.persisted=a,i&&(this.persistedGlobal=r)}normalizeUi(e){return{workspaceCollapsed:e?.workspaceCollapsed===!0,filedCollapsed:e?.filedCollapsed===!0,selectedWorkspaceId:typeof e?.selectedWorkspaceId==`string`&&e.selectedWorkspaceId.length>0?e.selectedWorkspaceId:null,workspaceFilterIds:bp(e?.workspaceFilterIds),...typeof e?.workspaceTagWidth==`number`?{workspaceTagWidth:wp(e.workspaceTagWidth,Cp)}:{},...Array.isArray(e?.workspaceTagOrder)&&bp(e.workspaceTagOrder).length>0?{workspaceTagOrder:bp(e.workspaceTagOrder)}:{},feedLayout:e?.feedLayout===`grid`?`grid`:`list`,view:e?.view===`todo`?`todo`:`dispatch`,...typeof e?.liveHeight==`number`?{liveHeight:ng(e.liveHeight,57,480,84)}:{},...e?.viewer&&typeof e.viewer==`object`?{viewer:Yh(e.viewer)}:{}}}normalizeSettings(e){let t={...gm,...e??{}};delete t.reportFormat;let n=t;return n.defaultMode!==`new`&&n.defaultMode!==`continue`&&n.defaultMode!==`fork`&&(n.defaultMode=`new`),n.suggestNewAbove=ng(n.suggestNewAbove,50,95,75),n.maxHandoffChars=ng(n.maxHandoffChars,500,8e3,mm),n.openers=xm(n.openers),n}emit(){let e=`${this.liveRev}|${this.focus?.threadId??``}/${this.focus?.nonce??0}|${this.replyFold}|${+!!this.repliesFolded}|${this.unread}|${this.lastError??``}|${this.storageNotice??``}|${this.toast?.id??``}|${this.returnSessionId??``}|${+!!this.ui.workspaceCollapsed}|${+!!this.ui.filedCollapsed}|${this.ui.feedLayout}|${this.ui.view}|${this.ui.selectedWorkspaceId??``}|${this.ui.workspaceFilterIds.join(`,`)}|${this.ui.workspaceTagWidth??``}|${this.ui.workspaceTagOrder?.join(`,`)??``}|${this.taskFilterNonce}|${this.settings.defaultMode}|${this.settings.suggestNewAbove}|${this.settings.maxHandoffChars}|${JSON.stringify(this.settings.openers)}|${this.models?.length??-1}|${this.modelCatalogRev}|${this.modelDefault===null?``:`${this.modelDefault.provider}/${this.modelDefault.model}/${this.modelDefault.reasoningEffort??``}`}|${this.permissions?.length??-1}|${this.permissionDefault}|${this.agents?.length??-1}|${+!!this.rootsSupported}|${JSON.stringify(this.roots)}|${this.todoRev}|${this.todoStorage}|${this.todoError??``}|${this.threads.map(e=>{let t=Th(e);return`${e.id}:${e.turns.length}:${t?.status??``}:${t?.sessionContinues===void 0?``:`c`}:${e.pendingKey??``}:${+!!e.filed}:${e.updatedAt}:${t?.report?.length??0}:${t?.error?.length??0}:${e.turnsTrimmed??0}:${e.sessionTitle??``}:${e.turns.reduce((e,t)=>e+(t.changes?.total??0),0)}`}).join(`;`)}`;if(e!==this.lastSignature){this.lastSignature=e,this.snapshot={threads:this.threads.slice(),unread:this.unread,error:this.lastError,ready:!0,toast:this.toast,...this.storageNotice===null?{}:{storageNotice:this.storageNotice},...this.returnSessionId===void 0?{}:{returnSessionId:this.returnSessionId},...this.models===null?{}:{models:this.models},...this.modelDefault===null?{}:{modelDefault:this.modelDefault},...this.agents===null?{}:{agents:this.agents},...this.permissions===null?{}:{permissions:this.permissions},...this.permissionDefault.length===0?{}:{permissionDefault:this.permissionDefault},...this.focus===null?{}:{focus:this.focus},...this.replyFold===0?{}:{replyFold:this.replyFold},...this.repliesFolded?{repliesFolded:!0}:{},taskFilterNonce:this.taskFilterNonce,roots:this.roots,rootsSupported:this.rootsSupported,todos:this.todos,todoRuns:this.todoRuns,todoSchedules:this.todoSchedules,todoAutoAvailable:this.todoAutoAvailable,todoStorage:this.todoStorage,...this.todoError===null?{}:{todoError:this.todoError}};for(let e of this.listeners)try{e()}catch{}this.todoStorage===`ready`&&this.todoRuns.length>0&&this.scheduleTodoReconcile()}}setError(e){this.lastError=e,this.emit(),this.errorTimer!==null&&window.clearTimeout(this.errorTimer),this.errorTimer=window.setTimeout(()=>{this.errorTimer=null,this.lastError=null,this.emit()},6e3)}notify(e){this.toast={id:Date.now(),text:e},this.toastTimer!==null&&window.clearTimeout(this.toastTimer),this.toastTimer=window.setTimeout(()=>{this.toastTimer=null,this.toast=null,this.emit()},3200),this.emit()}openSessionFromBoard(e){try{this.ctx.uiWorkspace.openSession(e)}catch(e){this.setError(km(e));return}this.returnSessionId=e,this.emit()}layoutOf(){try{let e=this.ctx.layout;if(typeof e?.selectPanel==`function`)return e}catch{}try{return this.ctx.get?.(`layout`)}catch{return}}backToBoard(){let e=this.layoutOf();if(typeof e?.selectPanel!=`function`){this.setError(this.ctx.locale.bind(Q)(`returnUnavailable`));return}try{e.selectPanel(rm)}catch(e){this.setError(this.ctx.locale.bind(Q)(`returnFailed`,{message:km(e)}));return}this.returnSessionId=void 0,this.emit()}enterBoard(){this.panelOpen=!0,this.markSeen(),this.modelsLoaded&&this.refreshModels(),this.returnSessionId!==void 0&&(this.returnSessionId=void 0,this.emit())}markSeen(){this.unread!==0&&(this.unread=0,this.emit())}updateSettings(e){this.settings=this.normalizeSettings({...this.settings,...e}),this.save(),this.emit()}resetSettings(){this.settings=this.normalizeSettings({}),this.save(),this.emit()}setView(e){this.ui.view!==e&&(this.ui={...this.ui,view:e},this.emit(),this.save(),e===`todo`&&this.loadTodos())}bumpTodo(){this.todoRev+=1,this.emit()}setTodoStorage(e,t=null){this.todoStorage===e&&this.todoError===t||(this.todoStorage=e,this.todoError=t,this.bumpTodo())}async loadTodos(){if(this.disposed)return;let e=++this.todoRequestSeq;this.todoStorage===`idle`&&this.setTodoStorage(`loading`);let t=await this.ledgerRequest(`todos`);if(this.disposed||e!==this.todoRequestSeq)return;if(t===null||t.ok!==!0||!Array.isArray(t.todos)||!Array.isArray(t.runs)){let e=t===null?null:typeof t.detail==`string`?t.detail:typeof t.error==`string`?t.error:null;this.setTodoStorage(`unavailable`,e);return}this.todos=t.todos.map(zp).filter(e=>e!==void 0),this.todoRuns=t.runs.map(Vp).filter(e=>e!==void 0),this.todoSchedules=Array.isArray(t.schedules)?t.schedules.map(Hp).filter(e=>e!==void 0):[],this.todoAutoAvailable=t.auto?.available===!0,this.todoStorage=`ready`,this.todoError=null,this.todoRev+=1,this.emit();let n=this.todoRuns.map(e=>e.threadId).filter(e=>typeof e==`string`&&!this.threads.some(t=>t.id===e));if(n.length>0){let e=this.storageMode===`host`;this.fetchLedgerState().then(t=>{if(this.disposed||t===null||(this.applyLedgerState(t),!e))return;let r=n.map(e=>this.threads.find(t=>t.id===e)?.workspaceId).filter(e=>typeof e==`string`&&e.length>0);if(r.length>0){let e=this.ui.workspaceFilterIds;for(let t of r)e=xp(e,t);this.ui={...this.ui,workspaceFilterIds:e},this.taskFilterNonce+=1,this.emit(),this.save()}}).catch(()=>void 0)}}todoErrorText(e){switch(e?.error){case`active-run`:return this.t(`todoErrActiveRun`);case`not-rerunnable`:return this.t(`todoErrNotRerunnable`);case`thread-taken`:return this.t(`todoErrThreadTaken`);case`not-found`:return this.t(`todoErrNotFound`);case`storage-unavailable`:return this.t(`todoStorageUnavailable`);default:return typeof e?.detail==`string`&&e.detail.length>0?e.detail:typeof e?.error==`string`&&e.error.length>0?e.error:this.t(`todoErrGeneric`)}}async todoCall(e,t){let n=await this.ledgerRequest(e,t);if(n===null)throw this.setTodoStorage(`unavailable`,null),Error(this.t(`todoStorageUnavailable`));if(n.ok!==!0)throw n.status===503&&this.setTodoStorage(`unavailable`,typeof n.error==`string`?n.error:null),Error(this.todoErrorText(n));return(this.todoStorage!==`ready`||this.todoError!==null)&&this.setTodoStorage(`ready`),n}applyTodo(e){let t=this.todos.findIndex(t=>t.id===e.id);if(t<0)this.todos=[e,...this.todos];else{let n=this.todos.slice();n[t]=e,this.todos=n}return this.todoRev+=1,this.emit(),e}applyTodoRun(e){let t=this.todoRuns.findIndex(t=>t.id===e.id);if(t<0)this.todoRuns=[e,...this.todoRuns];else{let n=this.todoRuns.slice();n[t]=e,this.todoRuns=n}return this.todoRev+=1,this.emit(),e}async addTodo(e){let t=zp((await this.todoCall(`todos`,{op:`add`,...e})).todo);if(t===void 0)throw Error(this.t(`todoErrGeneric`));return this.applyTodo(t)}async updateTodo(e,t){let n=zp((await this.todoCall(`todos`,{op:`update`,id:e,patch:t})).todo);if(n===void 0)throw Error(this.t(`todoErrGeneric`));let r=this.applyTodo(n);return this.loadTodos().catch(()=>void 0),r}async stageTodo(e,t){let n=zp((await this.todoCall(`todos`,{op:`stage`,id:e,stage:t})).todo);if(n===void 0)throw Error(this.t(`todoErrGeneric`));let r=this.applyTodo(n);return this.loadTodos().catch(()=>void 0),r}applyTodoSchedule(e){let t=this.todoSchedules.findIndex(t=>t.todoId===e.todoId);if(t<0)this.todoSchedules=[...this.todoSchedules,e];else{let n=this.todoSchedules.slice();n[t]=e,this.todoSchedules=n}return this.todoRev+=1,this.emit(),e}async scheduleTodo(e,t){let n=await this.todoCall(`todos`,{op:`schedule`,id:e,at:t});if(n.todo!==void 0){let e=zp(n.todo);e!==void 0&&this.applyTodo(e)}let r=Hp(n.schedule);if(r===void 0)throw Error(this.t(`todoErrGeneric`));return this.applyTodoSchedule(r)}async unscheduleTodo(e){let t=Hp((await this.todoCall(`todos`,{op:`unschedule`,id:e})).schedule);if(t===void 0)throw Error(this.t(`todoErrGeneric`));return this.applyTodoSchedule(t)}async createTodoRun(e){let t=Vp((await this.todoCall(`todo-runs`,{op:`create`,...e})).run);if(t===void 0)throw Error(this.t(`todoErrGeneric`));let n=this.applyTodoRun(t);return this.loadTodos().catch(()=>void 0),n}async updateTodoRun(e,t){let n=Vp((await this.todoCall(`todo-runs`,{op:`update`,id:e,patch:t})).run);if(n===void 0)throw Error(this.t(`todoErrGeneric`));return this.applyTodoRun(n)}todoById(e){return this.todos.find(t=>t.id===e)}todoRunsOf(e){return this.todoRuns.filter(t=>t.todoId===e).slice().sort((e,t)=>t.createdAt-e.createdAt)}threadHasTodoRun(e,t){return this.todoRuns.some(n=>e!==void 0&&n.threadId===e||t!==void 0&&n.sessionId===t)}scheduleTodoReconcile(){this.disposed||this.todoReconcileTimer!==null||Date.now()<this.todoReconcileBlockedUntil||(this.todoReconcileTimer=window.setTimeout(()=>{this.todoReconcileTimer=null,this.reconcileTodoRuns()},0))}async reconcileTodoRuns(){if(!(this.disposed||this.todoStorage!==`ready`)){if(this.todoReconciling){this.todoReconcilePending=!0;return}this.todoReconciling=!0;try{for(let e of this.todoRuns.slice()){if(e.trigger!==`manual`||e.threadId===void 0)continue;let t=this.threads.find(t=>t.id===e.threadId);if(t===void 0)continue;let n=qp(e,{status:Ph(t),...t.sessionId===void 0?{}:{sessionId:t.sessionId},turns:t.turns});if(n!==null)try{await this.updateTodoRun(e.id,n)}catch{this.todoReconcileBlockedUntil=Date.now()+5e3;return}}}finally{this.todoReconciling=!1,this.todoReconcilePending&&(this.todoReconcilePending=!1,this.scheduleTodoReconcile())}}}showTodoRunProcess(e){let t=e.threadId===void 0?void 0:this.threads.find(t=>t.id===e.threadId);if(this.ui.view!==`dispatch`&&(this.ui={...this.ui,view:`dispatch`},this.save()),t!==void 0&&!t.filed){let n=e.startTurnId!==void 0&&t.turns.some(t=>t.id===e.startTurnId)?e.startTurnId:void 0;this.focus={threadId:t.id,nonce:this.focusNonce+=1,...n===void 0?{}:{turnId:n}},this.emit();return}let n=e.sessionId??t?.sessionId;if(n!==void 0&&n.length>0){this.openSessionFromBoard(n);return}this.notify(this.t(`todoNoProcess`))}start(){this.bootLedger().catch(()=>void 0),this.loadTodos().catch(()=>void 0),window.setTimeout(()=>{if(!this.disposed){try{this.ctx.sessions.refresh().catch(()=>void 0)}catch{}this.watchPendingInteractions(),this.loadModels(),this.loadPermissions(),this.loadAgents(),this.resumeAll(),this.reconcileBootTurns(),this.reconcileIdleTurns()}},800)}watchPendingInteractions(){try{let e=this.statusTable();if(!e||typeof e.subscribe!=`function`)return;this.pendingUnsubscribe=e.subscribe(()=>{this.reconcilePending(),this.reconcileSessionContinues(),this.reconcileIdleTurns()}),this.reconcilePending(),this.reconcileSessionContinues()}catch{}}statusTable(){try{let e=this.ctx.get?.(`uiSession.sessionStatus`);if(e!=null)return e}catch{}try{return this.ctx.uiSession?.sessionStatus}catch{return}}reconcileSessionContinues(){if(this.disposed)return;let e=!1;for(let t of this.threads){let n=t.sessionId,r=Th(t);if(n===void 0||r===void 0)continue;let i=this.sessionRunning(n);if(r.sessionContinues!==void 0){if(i)continue;delete r.sessionContinues,t.updatedAt=Date.now(),e=!0;continue}if(!i||Lh(t)||r.endReason!==`error`)continue;let a=r.endedAt??r.createdAt;Date.now()-a>18e5||(r.sessionContinues={since:a},t.updatedAt=Date.now(),e=!0)}e&&(this.emit(),this.save())}async loadModels(){this.disposed||this.modelsLoaded||(this.modelsLoaded=!0,await this.refreshModels())}async refreshModels(){if(this.disposed)return;let e=++this.modelCatalogSeq;try{let t=await this.call(()=>{let e=this.remoteOf(`models`,this.ctx);return e&&typeof e.catalog==`function`?e.catalog():this.ctx.remote.session.modelCatalog()});if(this.disposed||e!==this.modelCatalogSeq)return;let n=[],r=t?.default;this.modelDefault=r!=null&&typeof r.provider==`string`&&typeof r.model==`string`?{provider:r.provider,model:r.model,...typeof r.reasoningEffort==`string`&&r.reasoningEffort.length>0?{reasoningEffort:r.reasoningEffort}:{}}:null;for(let e of t?.groups??[]){let t=String(e.id),r=String(e.name??e.id);for(let i of e.models??[]){let e=(i.reasoning?.efforts??[]).map(e=>({id:String(e.id),name:String(e.name??e.id)})),a=i.reasoning?.defaultEffort,o=dm(i.badge);n.push({value:`${t}/${i.id}`,name:String(i.name??i.id),provider:r,providerId:t,path:`${t}/${i.id}`,...e.length===0?{}:{efforts:e},...typeof a==`string`&&a.length>0?{defaultEffort:a}:{},...o===void 0?{}:{badge:o}})}}this.models=n,this.modelCatalogRev+=1,this.emit()}catch{if(this.disposed||e!==this.modelCatalogSeq)return;this.models===null&&(this.modelDefault=null)}}async loadPermissions(){if(this.disposed||this.permissionsLoaded)return;let e=this.remoteOf(`permissionPresets`);if(!(!e||typeof e.catalog!=`function`)){this.permissionsLoaded=!0;try{let t=await this.call(()=>e.catalog());this.permissionDefault=typeof t?.defaultPreset==`string`?t.defaultPreset:``,this.permissions=(t?.options??[]).map(e=>({value:String(e.value),name:String(e.name??e.value),...typeof e.description==`string`&&e.description.length>0?{description:e.description}:{}})).filter(e=>e.value.length>0),this.emit()}catch{this.permissions=null,this.permissionDefault=``,this.permissionsLoaded=!1}}}async loadAgents(){if(this.disposed||this.agentsLoaded)return;let e=this.remoteOf(`agentPresets`,this.agentCtx)??this.remoteOf(`agentPresets`);if(!(!e||typeof e.list!=`function`)){this.agentsLoaded=!0;try{let t=await this.call(()=>e.list()),n=Array.isArray(t?.presets)?t.presets:[];this.agents=n.filter(e=>e&&typeof e.id==`string`&&e.id.length>0&&e.broken===void 0).map(e=>({id:e.id,name:String(e.name??e.id),...typeof e.description==`string`&&e.description.length>0?{description:e.description}:{},...e.isDefault===!0?{isDefault:!0}:{}})),this.emit()}catch{this.agents=null,this.agentsLoaded=!1}}}refreshAgents(){this.disposed||(this.agentsLoaded=!1,this.loadAgents())}attachAgentRemotes(e){this.agentCtx=e,this.agents=null,this.agentsLoaded=!1,this.emit(),e!==null&&this.loadAgents()}attachControlRemotes(e){this.controlCtx=e,this.permissions=null,this.permissionDefault=``,this.permissionsLoaded=!1,this.emit(),e!==null&&(this.loadPermissions(),this.loadAgents())}attachInputRemotes(e){this.inputCtx=e}remoteOf(e,t=this.controlCtx){let n=t;if(n){try{let t=n.remote?.[e];if(t!=null)return t}catch{}try{return n.get?.(`remote.${e}`)}catch{return}}}desktopFiles(){return this.remoteOf(`desktopFiles`,this.ctx)}getModels(){return this.models}ensureProjections(e){if(e&&this.sessionList().byId[e]?.projectionValues?.modelSelection===void 0&&!this.projectionRequested.has(e)){this.projectionRequested.add(e);try{let t=this.ctx.sessions?.refreshProjections?.(e);t&&typeof t.catch==`function`&&t.catch(()=>{this.projectionRequested.delete(e)})}catch{this.projectionRequested.delete(e)}}}ensureContext(e){if(e&&this.sessionList().byId[e]?.projectionValues?.contextPressure===void 0&&!this.contextRequested.has(e)){this.contextRequested.add(e);try{let t=this.ctx.sessions?.refreshProjections?.(e);t&&typeof t.catch==`function`&&t.catch(()=>{this.contextRequested.delete(e)})}catch{this.contextRequested.delete(e)}}}getPermissions(){return this.permissions}getAgents(){return this.agents}async applyControls(e,t){if(t){if(t.model.length>0){let n=t.model.indexOf(`/`);if(n>0){let r=t.model.slice(0,n),i=t.model.slice(n+1),a=await this.call(()=>this.ctx.remote.session.selectModel({sessionId:e,provider:r,model:i,...t.effort.length>0?{reasoningEffort:t.effort}:{}}));this.adoptDefaultModel(a?.selected)}}if(t.permission.length>0){let n=this.remoteOf(`commands`);if(!n||typeof n.execute!=`function`)throw Error(this.ctx.locale.bind(Q)(`permissionUnavailable`));let r=await this.call(()=>n.execute(e,`/permission ${t.permission}`,[]));if(r==null)throw Error(this.ctx.locale.bind(Q)(`permissionUnknown`,{name:t.permission}));let i=r.result??r;if(i&&i.kind===`error`)throw Error(String(i.text??this.ctx.locale.bind(Q)(`permissionFailed`)))}}}adoptDefaultModel(e){typeof e!=`object`||!e||typeof e.provider!=`string`||typeof e.model!=`string`||(this.modelDefault={provider:e.provider,model:e.model,...typeof e.reasoningEffort==`string`&&e.reasoningEffort.length>0?{reasoningEffort:e.reasoningEffort}:{}},this.modelCatalogSeq+=1,this.emit())}async setSessionControls(e,t){let n={model:t.model??``,effort:t.effort??``,permission:t.permission??``};if(n.model.length===0&&n.permission.length===0)return!0;try{return await this.applyControls(e,n),!0}catch(e){return this.notify(this.ctx.locale.bind(Q)(`cardSetupFailed`,{message:km(e)})),!1}}sessionCwd(e){if(!e)return;let t=this.sessionList().byId[e];return typeof t?.cwd==`string`&&t.cwd.length>0?t.cwd:void 0}sessionRunning(e){if(!e)return!1;try{return(this.statusTable()?.getSnapshot?.())?.get?.(e)?.running===!0}catch{return!1}}jobsOnce=null;contextRequested=new Set;projectionRequested=new Set;diffCache=new Map;changesCache=new Map;desktopOpen=null;lastOpenByKind=new Map;appCache=new Map;jobsService(){if(this.jobsOnce===null){let e;try{e=this.ctx.get?.(`jobs`)??void 0}catch{e=void 0}this.jobsOnce={service:e}}return this.jobsOnce.service}async stopJob(e,t){let n=this.jobsService();if(!(!n||typeof n.kill!=`function`))try{let r=await n.kill(e,t);if(r?.ok===!1)throw Error(r.error?.message??r.error?.code??`kill failed`)}catch(e){this.notify(this.ctx.locale.bind(Q)(`jobsStopFailed`,{message:km(e)}))}}async stopJobs(e,t){for(let n of t)l_(n)&&await this.stopJob(e,String(n.id))}async workspaceFileStat(e,t,n){let r=this.remoteOf(`workspaceFiles`)??this.remoteOf(`workspaceFiles`,this.ctx);if(!r||typeof r.stat!=`function`)throw Error(`workspace-files-unavailable`);let i;for(let a of vg(t,this.sessionCwd(e)))try{return await this.call(()=>r.stat(e,a,n))}catch(e){if(n?.aborted===!0)throw e;i=e}throw i}async workspaceFilePage(e,t,n,r){let i=this.remoteOf(`workspaceFiles`)??this.remoteOf(`workspaceFiles`,this.ctx);if(!i||typeof i.read!=`function`)throw Error(`workspace-files-unavailable`);let a;for(let o of vg(t,this.sessionCwd(e)))try{return await this.call(()=>i.read(e,o,{offset:n},r))}catch(e){if(r?.aborted===!0)throw e;a=e}throw a}async turnDiffs(e,t,n){let r=`${e}:${t??`-`}:${n??`-`}`,i=this.diffCache.get(r);if(i!==void 0)return i;let{events:a,complete:o}=await this.readTurnEvents(e,n),s=new Map;for(let e of a){if(e?.type!==`tool/result`||t!==void 0&&e.data?.turn!==t)continue;let n=Array.isArray(e.data?.meta?.diffs)?e.data.meta.diffs:[];for(let e of n){let t=String(e?.path??``);if(typeof e?.newText!=`string`||t.length===0)continue;let n=s.get(t)??[];n.push({path:t,oldText:typeof e.oldText==`string`?e.oldText:null,newText:e.newText}),s.set(t,n)}}let c={files:s,complete:o};return this.diffCache.set(r,c),c}async readJsonRoute(e){let t=await fetch(e,{headers:{accept:`application/json`},credentials:`same-origin`});if(!t.ok)throw Error(`changes-route-${t.status}`);return t.json()}async readTurnChanges(e,t,n){let r=`summary:${e}:${t}`;if(this.changesCache.has(r))return this.changesCache.get(r)??void 0;let i;try{i=await this.readJsonRoute(`api/changes.summary?${new URLSearchParams({sessionId:e,seq:String(t)})}`)}catch{this.changesCache.set(r,null);return}let a=[];if(Array.isArray(i?.files))for(let e of i.files)typeof e?.path!=`string`||typeof e?.display!=`string`||a.push({path:e.path,display:e.display,added:typeof e.added==`number`?e.added:0,deleted:typeof e.deleted==`number`?e.deleted:0,...e.binary===!0?{binary:!0}:{},...e.oversized===!0?{oversized:!0}:{}});if(a.length===0){this.changesCache.set(r,null);return}let o={seq:t,turn:n,files:a,total:typeof i?.total==`number`?i.total:a.length,added:typeof i?.added==`number`?i.added:a.reduce((e,t)=>e+t.added,0),deleted:typeof i?.deleted==`number`?i.deleted:a.reduce((e,t)=>e+t.deleted,0)};return this.changesCache.set(r,o),o}async readChangesDiff(e,t,n){let r=`diff:${e}:${t}:${n}`;if(this.changesCache.has(r))return this.changesCache.get(r)??void 0;let i;try{i=await this.readJsonRoute(`api/changes.diff?${new URLSearchParams({sessionId:e,seq:String(t),index:String(n)})}`)}catch{this.changesCache.set(r,null);return}return this.changesCache.set(r,i),i}async readTurnEvents(e,t,n=12){let r=[],i;for(let a=0;a<n;a+=1){let n=await this.call(()=>this.ctx.remote.session.events({address:{kind:`session`,sessionId:e},...i===void 0?{}:{beforeSeq:i},maxMessages:120})),a=(Array.isArray(n?.records)?n.records:[]).map(e=>e?.event).filter(Boolean);if(a.length===0)return{events:r,complete:!0};r.unshift(...a);let o=a[0]?.seq;if(typeof o!=`number`||o<=0||t!==void 0&&o<=t||n?.hasMore!==!0)return{events:r,complete:!0};i=o}return{events:r,complete:!1}}async readProcessBody(e,t){let n=e.sessionId,r=t.resultSeq??t.callSeq??t.bodySeq;if(!n||r===void 0)return null;try{let e=await this.readProcessEvents(n,r,t.callSeq),i=this.processBodyFrom(t,e);return i===null?null:rh(i)}catch{return null}}async readProcessEvents(e,t,n){let r=[],i=t+1;for(let t=0;t<3;t+=1){let t=await this.call(()=>this.ctx.remote.session.events({address:{kind:`session`,sessionId:e},beforeSeq:i,maxMessages:120})),a=(Array.isArray(t?.records)?t.records:[]).map(e=>e?.event).filter(Boolean);if(a.length===0)break;r.unshift(...a);let o=a[0]?.seq;if(typeof o!=`number`||o<=0||n===void 0||o<=n||t?.hasMore!==!0)break;i=o}return r}processBodyFrom(e,t){if(e.kind===`tool`){let n=t.find(t=>t?.type===`tool/call`&&t.data?.callId===e.id),r=t.find(t=>t?.type===`tool/result`&&t.data?.message?.toolCallId===e.id),i=n===void 0?void 0:Qm(e.name,n.data?.arguments),a=r===void 0?void 0:$m(r),o=r===void 0?void 0:nh(r,n,e.name);return i===void 0&&a===void 0&&o===void 0?null:{...i===void 0?{}:{input:i},...a===void 0?{}:{output:a},...o===void 0?{}:{diffs:o}}}let n=t.find(t=>t?.seq===e.bodySeq);if(n===void 0)return null;if(e.body===`reasoning`){let e=Gm(n);return e.reasoning===``?null:{text:e.reasoning}}if(e.body===`context`){let e=Xm(n);return e===``?null:{text:e}}return null}pendingOf(e){if(e)try{return(this.statusTable()?.getSnapshot?.())?.get?.(e)?.pendingInteraction}catch{return}}ownerOf(e){if(!e)return;let t=this.threads.filter(t=>t.sessionId===e);if(t.length===0)return;let n=t.filter(e=>Lh(e)),r=n.length>0?n:t;return r.reduce((e,t)=>t.createdAt>e.createdAt?t:e,r[0])}pendingFor(e){if(!e.sessionId)return;let t=this.pendingOf(e.sessionId);if(t!==void 0&&(typeof t?.sessionId==`string`?t.sessionId:e.sessionId)===e.sessionId)return this.ownerOf(e.sessionId)?.id===e.id?t:void 0}pendingElsewhere(e){if(!e.sessionId||this.pendingOf(e.sessionId)===void 0||this.pendingFor(e)!==void 0)return!1;let t=this.ownerOf(e.sessionId);return t!==void 0&&t.id!==e.id&&this.pendingFor(t)!==void 0}reconcilePending(){if(this.disposed)return;let e=!1;for(let t of this.threads){if(!t.sessionId)continue;let n=this.pendingOf(t.sessionId),r=typeof n?.key==`string`?n.key:void 0,i=Fh(t)??Th(t);if(i===void 0)continue;let a=r!==void 0&&Ih(i)&&this.ownerOf(t.sessionId)?.id===t.id;if(a&&t.pendingKey!==r){t.pendingKey=r,i.status!==`needs-input`&&(i.status=`needs-input`,t.updatedAt=Date.now()),this.panelOpen||(this.unread+=1),e=!0;continue}!a&&t.pendingKey!==void 0&&(t.pendingKey=void 0,e=!0,i.status===`needs-input`&&(i.status=`running`,i.startedAt??=i.createdAt,t.updatedAt=Date.now(),this.ensureTracking(t)))}e&&(this.emit(),this.save())}dispose(){if(this.disposed=!0,this.pendingUnsubscribe){try{this.pendingUnsubscribe()}catch{}this.pendingUnsubscribe=void 0}for(let e of this.watches.values())e.cancelled=!0,e.abort.abort();this.watches.clear();for(let e of this.queuePolls.values())window.clearTimeout(e);this.queuePolls.clear();for(let e of this.inputPolls.values())window.clearTimeout(e);this.inputPolls.clear();for(let e of this.idleTimers.values())window.clearTimeout(e);this.idleTimers.clear(),this.bootActiveTurns.clear(),this.recoveringTurns.clear(),this.saveTimer!==null&&window.clearTimeout(this.saveTimer),this.todoReconcileTimer!==null&&window.clearTimeout(this.todoReconcileTimer),this.todoReconcileTimer=null,this.errorTimer!==null&&window.clearTimeout(this.errorTimer),this.toastTimer!==null&&window.clearTimeout(this.toastTimer),this.save()}resumeAll(){for(let e of this.threads){let t=e.turns.find(e=>e.status===`queued`&&e.requestId===void 0);if(t&&(t.status=`failed`,t.error=`上一轮没有完成派发；请重试`,t.endedAt=Date.now()),e.sessionId===void 0){for(let t of e.turns)Ih(t)&&(t.status=`failed`,t.error=`上一轮没有完成派发；请重试`,t.endedAt=Date.now());continue}for(let t of e.turns)t.requestId===void 0&&t.agentTurn===void 0&&zh(t);Lh(e)&&this.ensureTracking(e),e.pendingKey!==void 0&&this.pollInput(e)}this.bootActiveTurns.clear();for(let e of this.threads)for(let t of e.turns)(t.status===`running`||t.status===`needs-input`)&&this.bootActiveTurns.add(this.liveKey(e,t));this.reconcileSessionContinues(),this.emit(),this.save()}async reconcileBootTurns(){if(this.disposed)return;let e=[];for(let t of this.threads){let n=Fh(t);n===void 0||!Ih(n)||this.bootActiveTurns.has(this.liveKey(t,n))&&e.push({thread:t,turn:n})}await Promise.all(e.map(({thread:e,turn:t})=>this.recoverBootTurn(e,t))),this.reconcileIdleTurns()}async recoverBootTurn(e,t){let n=e.sessionId;if(!n||t.promptSeq===void 0||t.status===`needs-input`&&this.pendingOf(n)!==void 0)return;let r=this.liveKey(e,t);if(!this.recoveringTurns.has(r)){this.recoveringTurns.add(r);try{let{events:r,complete:i}=await this.readTurnEvents(n,t.promptSeq,40);if(!i||this.disposed||!Ih(t))return;let a=hp(t,r,Wm);if(a===void 0||!Ih(t))return;this.settleTurnFromOutcome(e,t,a)}catch{}finally{this.recoveringTurns.delete(r)}}}reconcileIdleTurns(){if(!this.disposed)for(let e of this.threads){let t=Fh(e),n=e.sessionId;if(t===void 0||t.status!==`running`||n===void 0||!this.bootActiveTurns.has(this.liveKey(e,t))||this.recoveringTurns.has(this.liveKey(e,t))||this.sessionRunning(n)||this.pendingOf(n)!==void 0||Rh(e)){this.clearIdleTimer(e);continue}this.scheduleIdleSettle(e,t)}}scheduleIdleSettle(e,t){if(this.idleTimers.has(e.id))return;let n=window.setTimeout(()=>{this.idleTimers.delete(e.id),!this.disposed&&this.settleIfIdle(e,t)},3e3);this.idleTimers.set(e.id,n)}async settleIfIdle(e,t){let n=e.sessionId,r=Fh(e);if(!(this.disposed||r===void 0||r.id!==t.id||n===void 0)&&!(!Ih(r)||!this.bootActiveTurns.has(this.liveKey(e,r)))&&!this.recoveringTurns.has(this.liveKey(e,r))&&!(this.sessionRunning(n)||this.pendingOf(n)!==void 0||Rh(e))){if(!this.statusKnown(n)){let r=!0;try{r=(await this.call(()=>this.ctx.remote.session.state({sessionId:n})))?.running===!0}catch{r=!1}if(r)return;let i=Fh(e);if(this.disposed||i===void 0||i.id!==t.id||!Ih(i))return}await this.recoverBootTurn(e,r),!(this.disposed||!Ih(r)||Fh(e)!==r)&&(this.sessionRunning(n)||this.pendingOf(n)!==void 0||Rh(e)||this.settleIdleTurn(e,r))}}clearIdleTimer(e){let t=this.idleTimers.get(e.id);t!==void 0&&(window.clearTimeout(t),this.idleTimers.delete(e.id))}statusKnown(e){try{return(this.statusTable()?.getSnapshot?.())?.has?.(e)===!0}catch{return!1}}settleTurnFromOutcome(e,t,n){this.forgetLive(e,t),t.endReason=n.reason,t.endedAt=n.endedAt,n.reason===`aborted`?(t.status=`stopped`,n.answer.length>0&&(t.report=n.answer)):n.reason===`error`?(t.status=`failed`,n.answer.length>0&&(t.report=n.answer),t.error=n.error??this.ctx.locale.bind(Q)(`turnFailed`)):(t.status=`done`,t.report=n.answer.length>0?n.answer:this.ctx.locale.bind(Q)(`noOutput`)),t.status!==`stopped`&&!this.panelOpen&&(this.unread+=1),this.activeTurn.delete(e.id),e.updatedAt=Date.now(),this.bootActiveTurns.delete(this.liveKey(e,t)),this.emit(),this.save(),this.reconcileSessionContinues(),Lh(e)?this.ensureQueuePoll(e):this.releaseTracking(e)}settleIdleTurn(e,t){this.forgetLive(e,t),t.status=`stopped`,t.error=this.ctx.locale.bind(Q)(`trackingLost`),t.endedAt=Date.now(),this.activeTurn.delete(e.id),e.updatedAt=Date.now(),this.bootActiveTurns.delete(this.liveKey(e,t)),this.emit(),this.save(),this.reconcileSessionContinues(),Lh(e)||this.releaseTracking(e)}workspace(e){if(e)return(this.ctx.workspaces.list.getSnapshot()?.items??[]).find(t=>t.workspaceId===e)}workspaceRoots(e){return this.roots[e]??[]}workspaceIdByPath(e){return(this.ctx.workspaces.list.getSnapshot()?.items??[]).find(t=>t.path===e)?.workspaceId??null}grantsSupported(){return this.rootsSupported}async loadWorkspaceRoots(){let e=await this.ledgerRequest(`roots`);if(e===null||e.ok!==!0){this.rootsSupported&&(this.rootsSupported=!1,this.emit());return}this.roots=eg(e.roots),this.rootsSupported=e.supported===!0,this.emit()}async pickDirectory(){try{let e=await this.ctx.uiWorkspace.pickDirectory();return typeof e==`string`&&e.length>0?{ok:!0,path:e}:{ok:!1,reason:`cancelled`}}catch{return{ok:!1,reason:`unavailable`}}}async createWorkspace(e){let t=e.path.trim();if(t.length===0)return{ok:!1,code:`invalid-path`,message:this.t(`errInvalidPath`)};let n,r=!0;try{let e=this.workspaceRemote();if(e!==void 0&&typeof e.create==`function`){let i=await e.create({path:t});if(i?.ok!==!0)return this.workspaceFailure(i?.error);n=i.value?.workspace,r=i.value?.created===!0}else if(typeof this.ctx.workspaces?.create==`function`)n=await this.ctx.workspaces.create({path:t});else return{ok:!1,code:`unsupported`,message:this.t(`wsUnsupported`)}}catch(e){return this.workspaceFailure(e)}if(n===void 0||typeof n.path!=`string`)return{ok:!1,code:`invalid-path`,message:this.t(`errInvalidPath`)};let i=e.title.trim();if(i.length>0&&i!==n.title){let e=await this.renameWorkspace(n.workspaceId,i);if(!e.ok)return e}if(e.roots.length>0){let t=await this.saveWorkspaceRoots(n.path,e.roots);if(!t.ok)return{ok:!1,code:`roots`,message:t.message,workspaceId:n.workspaceId,workspacePath:n.path}}return{ok:!0,workspaceId:n.workspaceId,path:n.path,created:r}}async renameWorkspace(e,t){let n=t.trim();if(n.length===0)return{ok:!1,code:`empty-title`,message:this.t(`wsNameRequired`)};try{let t=this.workspaceRemote();if(t!==void 0&&typeof t.rename==`function`){let r=await t.rename({workspaceId:e,title:n});if(r?.ok!==!0)return this.workspaceFailure(r?.error)}else if(typeof this.ctx.workspaces?.rename==`function`)await this.ctx.workspaces.rename(e,n);else return{ok:!1,code:`unsupported`,message:this.t(`wsUnsupported`)};return{ok:!0}}catch(e){return this.workspaceFailure(e)}}async removeWorkspace(e){try{let t=this.workspaceRemote();if(t!==void 0&&typeof t.delete==`function`){let n=await t.delete({workspaceId:e});if(n?.ok!==!0)return this.workspaceFailure(n?.error)}else if(typeof this.ctx.workspaces?.delete==`function`)await this.ctx.workspaces.delete(e);else return{ok:!1,code:`unsupported`,message:this.t(`wsUnsupported`)}}catch(e){return this.workspaceFailure(e)}this.draftSessions.delete(e),this.draftCreating.delete(e);let t=this.ui.workspaceFilterIds.filter(t=>t!==e);return(this.ui.selectedWorkspaceId===e||t.length!==this.ui.workspaceFilterIds.length)&&(this.ui={...this.ui,...this.ui.selectedWorkspaceId===e?{selectedWorkspaceId:null}:{},workspaceFilterIds:t},this.save()),this.emit(),{ok:!0}}async saveWorkspaceRoots(e,t){let n=await this.ledgerRequest(`roots`,{path:e,roots:t.map(e=>({path:e.path,mode:e.mode}))});if(n===null)return{ok:!1,code:`host-unavailable`,message:this.t(`wsHostUnavailable`)};if(n.ok!==!0){let e=typeof n.detail==`string`&&n.detail.length>0?`：${n.detail}`:``;return{ok:!1,code:String(n.error??`bad-root`),message:`${this.t(`errBadRoot`)}${e}`}}return this.roots=eg(n.roots),this.rootsSupported=n.supported===!0,this.emit(),{ok:!0}}workspaceRemote(){try{return this.ctx.get?.(`remote.workspace`)}catch{return}}workspaceFailure(e){let t=typeof e?.rpcError?.code==`string`?e.rpcError.code:typeof e?.code==`string`?e.code:String(e?.message??e);return t.includes(`name-conflict`)?{ok:!1,code:t,message:this.t(`errNameConflict`)}:t.includes(`invalid-path`)?{ok:!1,code:t,message:this.t(`errInvalidPath`)}:t.includes(`not-found`)?{ok:!1,code:t,message:this.t(`errNotFound`)}:{ok:!1,code:t,message:String(e?.message??e)}}sessionList(){return this.ctx.sessions.list.getSnapshot()}inputSessions(){return this.inputCtx?.sessions??this.ctx.sessions}async ensureDraftSession(e){if(!e)return null;let t=this.draftSessions.get(e);if(t!==void 0){let n=this.sessionList().byId[t];if(n!==void 0&&n.blank)return t;this.draftSessions.delete(e)}let n=this.draftCreating.get(e);if(n!==void 0)return n;let r=(async()=>{try{let t=this.workspace(e),n=this.sessionList(),r=(t?.sessionIds??[]).map(e=>n.byId[e]).find(e=>e!==void 0&&e.blank);if(r!==void 0)return this.draftSessions.set(e,r.id),r.id;let i=await this.ctx.sessions.create({workspaceId:e});return this.draftSessions.set(e,i),i}catch{return null}finally{this.draftCreating.delete(e)}})();return this.draftCreating.set(e,r),r}async commandSessionId(e,t){return e?t||this.ensureDraftSession(e):null}draftSessionIdFor(e){let t=this.draftSessions.get(e);if(t!==void 0)return this.sessionList().byId[t]?.blank===!0?t:void 0}async loadFileReferences(e,t,n,r){if(!e||this.inputCtx===null)return[];let i=this.remoteOf(`fileReferences`,this.inputCtx);if(!i||typeof i.list!=`function`)return[];let a=await this.ensureDraftSession(e);if(!a)return[];let o=r??new AbortController().signal;try{return await this.inputSessions().using(a,{source:`dispatchBoard`,signal:o},async()=>{let e=await i.list(a,t,o);return!e||e.ok!==!0||!Array.isArray(e.value)?[]:e.value.filter(e=>e&&typeof e.path==`string`&&(e.kind===`file`||e.kind===`directory`)).slice(0,60).map(e=>({kind:`file`,path:e.path,fileKind:e.kind}))})}catch{return o.aborted||this.draftSessions.delete(e),[]}}async loadCommandsAndSkills(e,t,n){if(!e||this.inputCtx===null)return{commands:[],skills:[]};let r=await this.commandSessionId(e,t);if(!r)return{commands:[],skills:[]};let i=this.remoteOf(`commands`,this.inputCtx),a=this.remoteOf(`skills`,this.inputCtx),o=n??new AbortController().signal;try{return await this.inputSessions().using(r,{source:`dispatchBoard`,signal:o},async()=>{let[e,t]=await Promise.all([i&&typeof i.list==`function`?i.list(r).catch(()=>null):Promise.resolve(null),a&&typeof a.list==`function`?a.list({sessionId:r},o).catch(()=>null):Promise.resolve(null)]),n=e?.ok===!0&&Array.isArray(e.value)?e.value:[],s=t?.ok===!0&&Array.isArray(t.value?.skills)?t.value.skills:[];return{commands:n.filter(e=>e&&typeof e.name==`string`&&e.name.length>0).map(e=>({kind:`command`,name:e.name,...typeof e.description==`string`&&e.description.length>0?{description:e.description}:{},...typeof e.input?.hint==`string`&&e.input.hint.length>0?{hint:e.input.hint}:{},attachments:e.input?.attachments===!0})),skills:s.filter(e=>e&&typeof e.name==`string`&&e.name.length>0).map(e=>({kind:`skill`,name:e.name,...typeof e.description==`string`&&e.description.length>0?{description:e.description}:{},modelInvocable:e.modelInvocable!==!1}))}})}catch{return{commands:[],skills:[]}}}async executeCommand(e,t,n=[]){let r=this.remoteOf(`commands`,this.inputCtx)??this.remoteOf(`commands`);if(!r||typeof r.execute!=`function`)throw Error(this.ctx.locale.bind(Q)(`commandUnavailable`));let i=await r.execute(e,t,n);if(i==null)throw Error(this.ctx.locale.bind(Q)(`commandFailed`,{message:t}));let a=i.result??i;if(a&&a.kind===`error`)throw Error(String(a.text??this.ctx.locale.bind(Q)(`commandFailed`,{message:t})));return a&&typeof a.text==`string`?a.text.trim():``}latestSessionId(e){let t=this.workspace(e),n=this.sessionList();return(t?.sessionIds??[]).map(e=>n.byId[e]).filter(e=>e!==void 0&&!e.blank).sort((e,t)=>t.updatedAt-e.updatedAt)[0]?.id}async readSessionEvents(e){let t=[],n,r=!0;for(let i=0;i<6;i+=1){let i=await this.call(()=>this.ctx.remote.session.events({address:{kind:`session`,sessionId:e},...n===void 0?{}:{beforeSeq:n},maxMessages:120})),a=(Array.isArray(i?.records)?i.records:[]).map(e=>e?.event).filter(Boolean);if(a.length===0)break;t.unshift(...a);let o=a[0]?.seq;if(typeof o!=`number`||o<=0){r=!1;break}if(i?.hasMore!==!0){r=!1;break}n=o}return{events:t,partial:r}}canFile(e){return Lh(e)?!1:Th(e)?.sessionContinues===void 0}file(e){e.filed||!this.canFile(e)||(e.filed=!0,e.filedAt=Date.now(),e.updatedAt=Date.now(),this.clearDraft(`reply:${e.id}`),this.emit(),this.save())}restore(e){e.filed&&(e.filed=!1,e.filedAt=void 0,e.updatedAt=Date.now(),this.threads=[e,...this.threads.filter(t=>t.id!==e.id)],this.revealWorkspaceForDispatch(e.workspaceId),this.focusThread(e),this.emit(),this.save(),this.notify(this.ctx.locale.bind(Q)(`restored`)))}async dispatch(e){this.revealWorkspaceForDispatch(e.workspaceId);let t=Date.now();if(e.mode===`continue`&&e.sessionId!==void 0){let t=this.cardForSession(e.sessionId);if(t){let n=await this.appendTurn(t,e);return{thread:n.thread,turnId:n.turn.id}}}let n={id:Dm(),workspaceId:e.workspaceId,workspaceTitle:e.workspaceTitle,title:e.displayTitle!==void 0&&e.displayTitle.trim().length>0?e.displayTitle.trim():Am(e.task,72),mode:e.mode,sessionId:e.mode===`new`?void 0:e.sessionId,...e.agentPreset===void 0||e.agentPreset.length===0?{}:{agentPreset:e.agentPreset},createdAt:t,updatedAt:t,turns:[this.createTurn(e.task,e)]};this.threads=[n,...this.threads].slice(0,160);let r=n.turns[0];if(r!==void 0&&this.stampStart(n,r),this.focusThread(n,r===void 0?void 0:{turnId:r.id}),this.emit(),this.save(),r!==void 0&&e.onThread!==void 0)try{await e.onThread(n,r)}catch(e){throw this.failTurn(n,r,e),e}return await this.run(n,e),{thread:n,turnId:r?.id}}createTurn(e,t){let n=[];for(let e of t.attachments??[])n.push({kind:e.kind,name:e.name,bytes:e.bytes,...e.thumb===void 0?{}:{thumb:e.thumb}});return{id:Dm(),task:e,status:`queued`,createdAt:Date.now(),...n.length>0?{attachments:n}:{}}}cardForSession(e){let t=this.threads.filter(t=>t.sessionId===e);if(t.length===0)return;let n=t.filter(e=>!e.filed),r=n.length>0?n:t,i=r.reduce((e,t)=>t.updatedAt>e.updatedAt?t:e,r[0]);return i.filed&&(i.filed=!1,i.filedAt=void 0),i}moveToTop(e,t){this.threads=[e,...this.threads.filter(t=>t.id!==e.id)],this.focusThread(e,t)}focusThread(e,t){this.focus={threadId:e.id,nonce:this.focusNonce+=1,...t?.turnId===void 0?{}:{turnId:t.turnId},...t?.queue===!0?{queue:!0}:{}}}focusTurnOf(e,t){return this.startsNext(e,t)?{turnId:t.id}:{queue:!0}}startsNext(e,t){return!e.turns.some(e=>e!==t&&(Dh(e)||e.status===`queued`))}stampStart(e,t){t.startedAt===void 0&&this.startsNext(e,t)&&(t.startedAt=Date.now())}async appendTurn(e,t){let n=this.createTurn(t.task,t);e.turns.push(n),Hh(e),this.stampStart(e,n),e.updatedAt=Date.now(),this.moveToTop(e,this.focusTurnOf(e,n)),this.emit(),this.save();try{if(!e.sessionId)throw Error(`没有可用的会话`);t.onThread!==void 0&&await t.onThread(e,n),await this.startTurn(e,n,t)}catch(t){throw this.failTurn(e,n,t),t}return{thread:e,turn:n}}async run(e,t){let n=Th(e);if(n)try{let r=e.sessionId;if(t.mode===`new`){let e=Em(),n=t.reuseSessionId??e;try{r=await this.ctx.sessions.create({workspaceId:t.workspaceId,sessionId:n,...t.agentPreset===void 0||t.agentPreset.length===0?{}:{agentPreset:t.agentPreset}})}catch(n){if(t.reuseSessionId===void 0)throw n;this.draftSessions.delete(t.workspaceId),r=await this.ctx.sessions.create({workspaceId:t.workspaceId,sessionId:e,...t.agentPreset===void 0||t.agentPreset.length===0?{}:{agentPreset:t.agentPreset}})}t.reuseSessionId!==void 0&&this.draftSessions.delete(t.workspaceId)}else if(t.mode===`fork`){if(r||=this.latestSessionId(t.workspaceId),!r)throw Error(`没有可用的会话`);r=await this.ctx.sessions.fork({sessionId:r})}else if(!r&&(r=this.latestSessionId(t.workspaceId),!r))throw Error(`没有可用的会话`);if(!r)throw Error(`没有可用的会话`);if(this.disposed)return;e.sessionId=r,e.sessionTitle=jm(this.sessionList().byId[r])??e.sessionTitle,e.updatedAt=Date.now(),this.emit(),this.save(),await this.startTurn(e,n,t)}catch(t){throw this.failTurn(e,n,t),t}}async startTurn(e,t,n){let r=e.sessionId;if(!r)throw Error(`没有可用的会话`);await this.applyControls(r,n.controls);let i=this.composeDispatch({task:n.task,handoff:n.handoff}),a=await this.promptContent(r,i,n.attachments),o=Dm(),s=this.startsNext(e,t)&&!this.sessionRunning(r);t.requestId=o,t.status=`queued`,t.report=void 0,t.error=void 0,t.startedAt=s?t.startedAt??Date.now():void 0,t.endedAt=void 0,e.updatedAt=Date.now(),this.emit(),this.save(),await this.call(()=>this.ctx.remote.session.prompt({sessionId:r,requestId:o,mode:`queue`,content:a})),e.updatedAt=Date.now(),this.emit(),this.save(),this.ensureTracking(e)}composeDispatch(e){return e.handoff?[e.handoff.text,``,e.task].join(`
`):e.task}async promptContent(e,t,n){let r=[{type:`text`,text:t}];for(let t of n??[]){if(t.kind===`image`&&typeof t.data==`string`&&t.data.length>0){r.push({type:`image`,mediaType:t.mediaType??`image/png`,data:t.data,...t.name.length>0?{name:t.name}:{}});continue}if(!t.blob)throw Error(`附件「${t.name}」没有内容`);let n=this.ctx.get?.(`fileUpload`);if(!n||typeof n.upload!=`function`)throw Error(`当前 DSH 版本不支持文件附件；图片仍可直接发送`);let i=await this.call(()=>n.upload(e,t.blob,t.name));if(i?.receiptId===void 0)throw Error(`附件「${t.name}」上传失败`);r.push({type:`file`,receiptId:i.receiptId})}return r}async reply(e,t,n){let r=t.trim();if(!e.sessionId){this.setError(`这条记录还没有会话`);return}if(r.length===0&&(n??[]).length===0)return;this.revealWorkspaceForDispatch(e.workspaceId);let i=this.createTurn(r.length===0?`请看附件。`:r,{attachments:n});e.turns.push(i),Hh(e),this.stampStart(e,i),e.updatedAt=Date.now(),this.moveToTop(e,this.focusTurnOf(e,i)),this.emit(),this.save();try{await this.startTurn(e,i,{task:i.task,attachments:n})}catch(t){this.failTurn(e,i,t)}}async answerApproval(e,t,n){await this.settlePending(e,()=>t.answer(n))}async answerQuestion(e,t,n){await this.settlePending(e,()=>t.answer({answers:n}))}async settlePending(e,t){try{await t()}catch(e){this.setError(km(e));return}e.pendingKey=void 0;let n=Fh(e)??Th(e);n&&(n.status=`running`,n.startedAt??=n.createdAt),e.updatedAt=Date.now(),this.emit(),this.save(),this.ensureTracking(e)}stop(e){let t=Fh(e),n=Th(e)?.sessionContinues!==void 0,r=t!==void 0||n;t&&(t.status=`stopped`,t.endedAt=Date.now()),n&&delete Th(e)?.sessionContinues,e.pendingKey=void 0,e.updatedAt=Date.now(),this.emit(),this.save(),this.dropQueuedTurns(e),r&&e.sessionId&&this.ctx.remote.session.cancel({sessionId:e.sessionId}).catch(()=>void 0)}cancelQueuedTurn(e,t){t.status===`queued`&&this.dropTurns(e,[t])}async steerQueuedTurn(e,t){let n=e.sessionId;if(t.status!==`queued`||t.steering===!0||n===void 0)return;if(Fh(e)===void 0){this.notify(this.ctx.locale.bind(Q)(`steerUnavailable`));return}let r=(await this.readQueue(n))?.find(e=>t.requestId!==void 0&&e.rpcId===t.requestId);if(r===void 0){this.notify(this.ctx.locale.bind(Q)(`steerGone`));return}t.steering=!0,t.steerAtTurn=this.agentTurns.get(e.id)??null,e.updatedAt=Date.now(),this.emit(),this.save();try{await this.call(()=>this.ctx.remote.session.updateQueue({sessionId:n,itemId:r.id,action:{kind:`steer`}}))}catch{e.turns.includes(t)&&(t.steering=!1,t.steerAtTurn=void 0,e.updatedAt=Date.now(),this.emit(),this.save(),this.notify(this.ctx.locale.bind(Q)(`steerUnavailable`)));return}}async dropQueuedTurns(e){await this.dropTurns(e,e.turns.filter(e=>e.status===`queued`))}async dropTurns(e,t){if(t.length===0){Lh(e)||this.releaseTracking(e);return}let n=e.sessionId===void 0?null:await this.readQueue(e.sessionId),r=new Set;for(let i of t){let t=n?.find(e=>i.requestId!==void 0&&e.rpcId===i.requestId);if(t!==void 0&&e.sessionId!==void 0)try{await this.call(()=>this.ctx.remote.session.updateQueue({sessionId:e.sessionId,itemId:t.id,action:{kind:`remove`}})),r.add(i);continue}catch(e){i.error=km(e)}i.status=`stopped`,i.endedAt=Date.now()}if(r.size>0){let t=e.turns.filter(e=>!r.has(e));if(t.length===0){this.remove(e);return}e.turns=t}e.updatedAt=Date.now(),this.emit(),this.save(),Lh(e)||this.releaseTracking(e)}async readQueue(e){try{let t=await this.call(()=>this.ctx.remote.session.state({sessionId:e}));return Array.isArray(t?.queue)?t.queue:null}catch{return null}}retry(e){let t=Eh(e);if(t){if(e.sessionId!==void 0&&this.sessionRunning(e.sessionId)){this.notify(this.ctx.locale.bind(Q)(`retryWhileRunning`));return}if(this.revealWorkspaceForDispatch(e.workspaceId),!e.sessionId){let n=e.mode,r={workspaceId:e.workspaceId,workspaceTitle:e.workspaceTitle,task:t.task,mode:n,sessionId:e.sessionId,...e.agentPreset===void 0?{}:{agentPreset:e.agentPreset}};this.remove(e),this.dispatch(r).catch(()=>void 0);return}if(Bh(t)){let n=this.createTurn(Vh(t),{});n.resumeOf=t.id,e.turns.push(n),Hh(e),this.stampStart(e,n),e.updatedAt=Date.now(),this.moveToTop(e,{turnId:n.id}),this.emit(),this.save(),this.startTurn(e,n,{task:n.task}).catch(t=>this.failTurn(e,n,t));return}(t.attachments?.length??0)>0&&this.notify(this.ctx.locale.bind(Q)(`retryAttachmentsLost`)),t.status=`queued`,t.report=void 0,t.error=void 0,t.requestId=void 0,t.agentTurn=void 0,t.startedAt=void 0,t.endedAt=void 0,e.pendingKey=void 0,e.updatedAt=Date.now(),this.emit(),this.save(),this.startTurn(e,t,{task:t.task}).catch(n=>this.failTurn(e,t,n))}}remove(e){this.releaseTracking(e);for(let t of e.turns)this.forgetLive(e,t),this.replyOpen.delete(this.liveKey(e,t));this.allTurnsOpen.delete(e.id);let t=this.inputPolls.get(e.id);t!==void 0&&window.clearTimeout(t),this.inputPolls.delete(e.id),this.clearDraft(`reply:${e.id}`),this.threads=this.threads.filter(t=>t.id!==e.id),this.emit(),this.save()}draftOf(e){return this.drafts.get(e)}saveDraft(e,t){this.drafts.set(e,{...t,attachments:[...t.attachments]})}clearDraft(e){this.drafts.delete(e)}async call(e){let t=await e();if(t&&t.ok===!1){let e=t.error;throw Error(e?.message??e?.code??`remote call failed`)}return t&&t.ok===!0?t.value:t}ensureTracking(e){if(!(this.disposed||e.sessionId===void 0)){if(!Lh(e)){this.releaseTracking(e);return}this.watches.has(e.id)||this.followEvents(e).catch(()=>void 0),this.ensureQueuePoll(e)}}releaseTracking(e){let t=this.watches.get(e.id);t&&(t.cancelled=!0,t.abort.abort()),this.watches.delete(e.id);let n=this.queuePolls.get(e.id);n!==void 0&&window.clearTimeout(n),this.queuePolls.delete(e.id),this.activeTurn.delete(e.id),this.foreignPrompt.delete(e.id),this.agentTurns.delete(e.id)}async followEvents(e){let t=e.sessionId;if(!t)return;let n={cancelled:!1,abort:new AbortController};this.watches.set(e.id,n);let r=0;try{for(;!this.disposed&&!n.cancelled;){let i=!1;try{let r=this.ctx.remote.session.follow({address:{kind:`session`,sessionId:t},activate:!0,maxMessages:500,turnWindow:{minMessages:1,minTurns:4}},n.abort.signal);for await(let t of r){if(this.disposed||n.cancelled)return;if(t?.type===`snapshot`){let n=Array.isArray(t.records)?t.records:[];for(let t of n)this.consumeTurnEvent(e,t?.event);continue}t?.type===`event`&&this.consumeTurnEvent(e,t.event)}i=!0}catch(e){if(this.disposed||n.cancelled)return;if(r+=1,r>3)throw e}if(i||await Om(500*r),!Lh(e))return;if(r+=1,r>3)throw Error(`会话事件流已断开`);await Om(500*r)}}catch(t){!n.cancelled&&!this.disposed&&this.markStreamFailed(e,t)}finally{this.watches.get(e.id)===n&&this.watches.delete(e.id)}}liveKey(e,t){return`${e.id}:${t.id}`}processOf(e,t){let n=this.liveKey(e,t),r=this.processes.get(n);if(r!==void 0)return r;let i={rows:[],byId:new Map,rev:0,dropped:0};return this.processes.set(n,i),i}notePanelShown(){this.awaySince=null}notePanelHidden(){this.awaySince=Date.now()}finishedWhileAway(e){return this.awaySince!==null&&e.endedAt!==void 0&&e.endedAt>this.awaySince}liveHeight(){return this.ui.liveHeight??84}setLiveHeight(e){let t=I_(e);t!==this.ui.liveHeight&&(this.ui={...this.ui,liveHeight:t},this.save())}replyOpenOf(e,t){return this.replyOpen.get(this.liveKey(e,t))}setReplyOpen(e,t,n){this.replyOpen.set(this.liveKey(e,t),n)}allTurnsOf(e){return this.allTurnsOpen.get(e.id)}setAllTurns(e,t){this.allTurnsOpen.set(e.id,t)}processView(e,t){let n=this.processes.get(this.liveKey(e,t));return n===void 0?{rows:[],rev:0,dropped:0}:{rows:n.rows,rev:n.rev,dropped:n.dropped,...n.activityAt===void 0?{}:{activityAt:n.activityAt}}}pendingContext(e,t){let n=this.answerText.get(this.liveKey(e,t));if(n===void 0||n.size===0)return``;let r=[...n.entries()].sort((e,t)=>e[0]-t[0]).map(([,e])=>e.trim()).filter(e=>e.length>0),i=r.at(-1);if(i===void 0)return``;let a=r.length>1?r.at(-2):void 0;return i.length<120&&a!==void 0&&a.length>i.length?`${a}\n\n${i}`:i}turnOfLiveEvent(e,t){let n=this.turnOfEvent(e,t);if(n===void 0||!Ih(n))return;let r=typeof t?.seq==`number`?t.seq:void 0;if(r!==void 0&&typeof n.promptSeq==`number`&&r<=n.promptSeq)return;let i=t?.data?.turn;if(typeof i==`number`&&typeof n.agentTurn==`number`&&i!==n.agentTurn&&typeof n.promptSeq!=`number`){let e=typeof t?.time==`number`?t.time:void 0;if(e===void 0||e<Im(n))return}return n}appendProcessRow(e,t){e.rows.push(t),e.byId.set(t.id,t),e.rev+=1,e.rows.length>300&&(e.rows.shift(),e.dropped+=1)}foldToolCall(e,t){let n=this.turnOfLiveEvent(e,t);if(n===void 0||!Ih(n))return;let r=t?.data??{},i=typeof r.callId==`string`?r.callId:``,a=typeof r.name==`string`?r.name:``;if(i===``||a===``)return;let o=this.processOf(e,n);o.byId.has(i)||(this.appendProcessRow(o,{id:i,kind:`tool`,name:a,summary:a===`todo_write`?this.todoCallSummary(e,r.arguments):sh(a,r.arguments),status:`running`,startedAt:typeof t.time==`number`?t.time:Date.now(),...typeof t.seq==`number`?{callSeq:t.seq}:{}}),o.activityAt=typeof t.time==`number`?t.time:Date.now(),this.liveRev+=1,this.emit())}todoCallSummary(e,t){let n;try{n=typeof t==`string`?JSON.parse(t):void 0}catch{return sh(`todo_write`,t)}let r=Array.isArray(n?.todos)?n.todos.filter(e=>typeof e==`object`&&!!e):[];if(r.length===0)return sh(`todo_write`,t);let i=r.map(e=>({content:typeof e.content==`string`?e.content.trim():``,status:typeof e.status==`string`?e.status:`pending`})).filter(e=>e.content!==``);if(i.length===0)return sh(`todo_write`,t);let a=this.ctx.locale.bind(Q),o=i.filter(e=>e.status===`completed`).length,s=i.find(e=>e.status===`in_progress`),c=a(`processTodoProgress`,{done:o,total:i.length}),l=s===void 0?c:`${c} · ${ih(s.content,60)}`,u=this.todoLists.get(e.id),d=[];if(u!==void 0&&u.length>0){let e=new Map(u.map(e=>[e.content,e.status])),t=new Set,n=0,r=0;for(let a of i){t.add(a.content);let i=e.get(a.content);i===void 0?n+=1:i!==a.status&&(r+=1)}let o=0;for(let e of u)t.has(e.content)||(o+=1);n>0&&d.push(a(`processTodoAdded`,{n})),r>0&&d.push(a(`processTodoUpdated`,{n:r})),o>0&&d.push(a(`processTodoRemoved`,{n:o}))}return this.todoLists.set(e.id,i),ih(`${l}${d.length>0?` · ${d.join(` · `)}`:``}`,192)}foldToolResult(e,t){let n=t?.data??{},r=typeof n.message?.toolCallId==`string`?n.message.toolCallId:``;if(r===``)return;let i=this.turnOfLiveEvent(e,t),a=i===void 0?void 0:this.processes.get(this.liveKey(e,i));if(a===void 0){for(let[t,n]of this.processes)if(!(!t.startsWith(`${e.id}:`)||!n.byId.has(r))){a=n;break}}if(a===void 0)return;let o=a.byId.get(r);if(o!==void 0){if(o.status=n.message?.isError===!0?`error`:`ok`,o.endedAt=typeof t.time==`number`?t.time:Date.now(),typeof t.seq==`number`&&(o.resultSeq=t.seq),o.kind===`tool`&&o.summary===``){let e=Array.isArray(n.meta?.diffs)?n.meta.diffs:[],t=[...new Set(e.map(e=>typeof e?.path==`string`?e.path:``))].filter(e=>e!==``);t.length>0&&(o.summary=ih(t.length>1?`${t[0]} +${t.length-1}`:t[0],96))}a.activityAt=o.endedAt,a.rev+=1,this.liveRev+=1,this.emit()}}foldAnswerText(e,t){let n=Wm(t);if(n===``)return;let r=this.turnOfLiveEvent(e,t);if(r===void 0||!Ih(r))return;let i=typeof t.seq==`number`?t.seq:-1,a=this.liveKey(e,r),o=this.answerText.get(a);if(o===void 0&&(o=new Map,this.answerText.set(a,o)),i>=0&&o.has(i))return;i>=0?o.set(i,n):o.set(o.size,n);let s=this.processOf(e,r),c=`note:${i>=0?i:`x${s.rows.length}`}`;s.byId.has(c)||this.appendProcessRow(s,{id:c,kind:`note`,name:``,summary:ih(n,192),status:`ok`,startedAt:typeof t.time==`number`?t.time:Date.now()}),s.activityAt=typeof t.time==`number`?t.time:Date.now(),this.liveRev+=1,this.emit()}foldAssistantMessage(e,t){let n=Gm(t);n.reasoning!==``&&this.foldReasoning(e,t,n.reasoning),n.text!==``&&this.foldAnswerText(e,t)}foldReasoning(e,t,n){let r=this.turnOfLiveEvent(e,t);if(r===void 0||!Ih(r))return;let i=typeof t.seq==`number`?t.seq:-1,a=this.processOf(e,r),o=`note:r:${i>=0?i:`x${a.rows.length}`}`;a.byId.has(o)||(this.appendProcessRow(a,{id:o,kind:`note`,name:``,summary:ih(n,192),status:`ok`,startedAt:typeof t.time==`number`?t.time:Date.now(),...i>=0?{bodySeq:i}:{},body:`reasoning`}),a.activityAt=typeof t.time==`number`?t.time:Date.now(),this.liveRev+=1,this.emit())}foldContextRow(e,t){let n=Fh(e),r=typeof t.seq==`number`?t.seq:-1;if(n===void 0||!Ih(n)||r<0)return;let i=this.processOf(e,n),a=`ctx:${r}`;if(i.byId.has(a))return;let o=Xm(t),s=Zm(t.data?.source);this.appendProcessRow(i,{id:a,kind:`context`,name:``,summary:s===``?ih(o,192):s,status:`ok`,startedAt:typeof t.time==`number`?t.time:Date.now(),bodySeq:r,body:`context`}),i.activityAt=typeof t.time==`number`?t.time:Date.now(),this.liveRev+=1,this.emit()}collectAnswer(e,t){let n=this.answerText.get(this.liveKey(e,t));return n===void 0||n.size===0?``:mp(n)}forgetLive(e,t){let n=this.liveKey(e,t);this.processes.delete(n)&&(this.liveRev+=1),this.answerText.delete(n)}consumeTurnEvent(e,t){if(!(!t||typeof t.type!=`string`)){if(t.type===`turn/start`){let n=t.data?.turn;typeof n==`number`&&this.agentTurns.set(e.id,n);return}if(t.type===`user/message`){let n=t.data?.source,r=n?.rpcId,i=typeof r==`string`?e.turns.find(e=>e.requestId===r&&e.steering===!0):void 0;if(i!==void 0&&i.steerAtTurn===(this.agentTurns.get(e.id)??null)){let n=Fh(e);if(n!==void 0&&n!==i){n.steers=[...n.steers??[],{text:i.task,at:typeof t.time==`number`?t.time:Date.now()}],e.turns=e.turns.filter(e=>e!==i),e.updatedAt=Date.now(),this.emit(),this.save();return}}let a=typeof r==`string`?e.turns.find(e=>e.requestId===r):void 0;if(!a){n?.kind===`user`?(this.activeTurn.set(e.id,null),typeof t.seq==`number`&&this.foreignPrompt.set(e.id,t.seq)):this.foldContextRow(e,t);return}if(!Ih(a))return;a.steering===!0&&(a.steering=!1,a.steerAtTurn=void 0),this.activeTurn.set(e.id,a.id),typeof t.seq==`number`&&(a.promptSeq=t.seq),a.status=`running`,a.startedAt??=typeof t.time==`number`?t.time:Date.now();let o=this.agentTurns.get(e.id);typeof o==`number`&&(a.agentTurn=o),e.updatedAt=Date.now(),this.emit(),this.save();return}if(t.type===`tool/call`){this.foldToolCall(e,t);return}if(t.type===`tool/result`){this.foldToolResult(e,t);return}if(t.type===`assistant/message`){this.foldAssistantMessage(e,t);return}if(t.type===`workspace/changes`){let n=t.data?.turn,r=t.seq;if(typeof n!=`number`||typeof r!=`number`)return;let i=e.turns.find(e=>e.agentTurn===n)??e.turns[e.turns.length-1];if(i===void 0||i.changes?.seq===r)return;this.loadTurnChanges(e,i,r,n);return}if(t.type===`turn/end`){let n=this.turnOfEvent(e,t);if(!n||!Ih(n))return;this.finishTurn(e,n,t)}}}async loadTurnChanges(e,t,n,r){let i=e.sessionId;if(!i)return;let a=await this.readTurnChanges(i,n,r);a!==void 0&&(t.changes=a,t.agentTurn??=r,e.updatedAt=Date.now(),this.emit(),this.save())}turnOfEvent(e,t){let n=this.activeTurn.get(e.id);if(n){let t=e.turns.find(e=>e.id===n);if(t)return t}let r=t.data?.turn;if(typeof r==`number`){let t=e.turns.find(e=>e.agentTurn===r&&Ih(e));if(t)return t}let i=typeof t.seq==`number`?t.seq:void 0;if(i===void 0)return;let a=typeof t.time==`number`?t.time:void 0,o=this.foreignPrompt.get(e.id),s=e.turns.filter(e=>!Ih(e)||e.requestId===void 0||e.status===`queued`||a!==void 0&&a<Im(e)?!1:e.promptSeq===void 0?o===void 0:e.promptSeq<i&&(o===void 0||e.promptSeq>o));return s.length===1?s[0]:void 0}finishTurn(e,t,n){let r=n.data?.reason,i=typeof r?.kind==`string`?r.kind:`completed`,a=this.collectAnswer(e,t);if(this.forgetLive(e,t),t.endReason=i,t.endedAt=typeof n.time==`number`?n.time:Date.now(),i===`aborted`)t.status=`stopped`,a.length>0&&(t.report=a);else if(i===`error`){t.status=`failed`,a.length>0&&(t.report=a);let e=r?.error?.message;t.error=typeof e==`string`&&e.length>0?e:this.ctx.locale.bind(Q)(`turnFailed`)}else t.status=`done`,t.report=a.length>0?a:this.ctx.locale.bind(Q)(`noOutput`);t.status!==`stopped`&&!this.panelOpen&&(this.unread+=1),this.activeTurn.delete(e.id),e.updatedAt=Date.now(),this.emit(),this.save(),this.reconcileSessionContinues(),Lh(e)?this.ensureQueuePoll(e):this.releaseTracking(e)}markStreamFailed(e,t){let n=e.turns.find(e=>e.status===`running`||e.status===`needs-input`)??Th(e);!n||!Ih(n)||(n.status=`failed`,n.error=km(t),n.endedAt=Date.now(),e.updatedAt=Date.now(),this.emit(),this.save())}failTurn(e,t,n){t&&(t.status=`failed`,t.error=km(n),t.endedAt=Date.now(),e.updatedAt=Date.now(),this.panelOpen||(this.unread+=1),this.emit(),this.save(),Lh(e)||this.releaseTracking(e))}ensureQueuePoll(e){if(this.disposed||this.queuePolls.has(e.id))return;let t=e.sessionId;if(!t||!Rh(e))return;let n=async()=>{if(this.queuePolls.delete(e.id),this.disposed)return;if(!Rh(e)){Lh(e)||this.releaseTracking(e);return}let r;try{r=await this.call(()=>this.ctx.remote.session.state({sessionId:t}))}catch{}if(r!==void 0){if((Array.isArray(r.queue)?r.queue:null)===null){for(let t of e.turns)t.status===`queued`&&(t.status=`stopped`,t.error=this.ctx.locale.bind(Q)(`queueLost`),t.endedAt=Date.now());e.updatedAt=Date.now()}this.emit(),this.save()}Rh(e)?this.queuePolls.set(e.id,window.setTimeout(n,am)):Lh(e)||this.releaseTracking(e)};this.queuePolls.set(e.id,window.setTimeout(n,am))}pollInput(e){if(this.disposed||this.inputPolls.has(e.id))return;let t=Date.now(),n=async()=>{if(this.inputPolls.delete(e.id),this.disposed)return;let r=e.turns.find(e=>e.status===`needs-input`);if(!r||Date.now()-t>1800*1e3)return;if(this.pendingOf(e.sessionId)!==void 0){let t=window.setTimeout(n,5e3);this.inputPolls.set(e.id,t);return}try{if((await this.call(()=>this.ctx.remote.session.state({sessionId:e.sessionId})))?.running){r.status=`running`,r.startedAt??=r.createdAt,e.updatedAt=Date.now(),this.emit(),this.save(),this.ensureTracking(e);return}}catch{}let i=window.setTimeout(n,5e3);this.inputPolls.set(e.id,i)};this.inputPolls.set(e.id,window.setTimeout(n,4e3))}redispatch(e,t){let n=Eh(e)?.task??e.title;this.dispatch({workspaceId:e.workspaceId,workspaceTitle:e.workspaceTitle,task:n,mode:t,sessionId:e.sessionId,...e.agentPreset===void 0?{}:{agentPreset:e.agentPreset}}).catch(()=>void 0)}async handoffNew(e){let t=this.ctx.locale.bind(Q),n=e.sessionId;if(!n)return;let r=this.sessionList().byId[n],i;try{let a=await this.readSessionEvents(n);i=xh({sessionId:n,title:r?.displayTitle??e.sessionTitle??e.title,workspaceTitle:e.workspaceTitle,when:Pm(Vm(r),t),events:a.events,workspacePath:this.workspace(e.workspaceId)?.path??``,budget:this.getSettings().maxHandoffChars,partial:a.partial})}catch(e){this.notify(t(`handoffFailedHint`,{message:km(e)}));return}if(i.length===0){this.notify(t(`handoffEmptySession`));return}let a=r?.projectionValues?.modelSelection,o=a?.next??a?.lastUsed??null;this.dispatch({workspaceId:e.workspaceId,workspaceTitle:e.workspaceTitle,task:Eh(e)?.task??e.title,mode:`new`,handoff:{text:i},...e.agentPreset===void 0?{}:{agentPreset:e.agentPreset},controls:{model:o===null?``:`${o.provider}/${o.model}`,effort:o?.reasoningEffort??``,permission:Rg(this.sessionList(),n)??``}}).catch(()=>void 0)}};function ng(e,t,n,r){let i=typeof e==`number`?e:Number(e);return Number.isFinite(i)?Math.min(n,Math.max(t,Math.round(i))):r}function rg(){return`
.db-root {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font-size: 13.5px;
  line-height: 1.55;
}
/* The board is a row once the browser takes the right column: the task column
   keeps its own vertical flow, and the slot only reserves the space the
   body-level container aligns to. */
.db-body { display: flex; flex: 1 1 auto; min-width: 0; min-height: 0; }
.db-main { display: flex; flex-direction: column; flex: 1 1 auto; min-width: 0; min-height: 0; }
/* Narrow windows get the floating form from the toolbar instead; the column
   keeps a floor so cards stay readable when the split is on. */
.db-slot { flex: 0 0 clamp(340px, 42%, 760px); min-width: 280px; min-height: 0; margin: 10px 12px 10px 0; border-radius: 10px; background: var(--dsw-alias-bg-layer-1); }
.db-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 22px 28px 14px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}
.db-title { margin: 0; font-size: 20px; font-weight: 600; letter-spacing: -0.01em; }
.db-sub { margin-top: 4px; color: var(--dsw-alias-label-tertiary); font-size: 12.5px; }
.db-head-actions { display: flex; gap: 8px; }
.db-zone { flex: none; padding: 0 28px; }
.db-zone + .db-zone { border-top: 1px solid var(--dsw-alias-border-l1); }
.db-zone-head { display: flex; align-items: center; gap: 8px; min-width: 0; padding: 9px 0 7px; }
.db-zone-head .db-control { flex: none; }
.db-zone-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding: 3px 7px 3px 4px;
  margin-left: -4px;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.db-zone-toggle:hover { background: var(--dsw-alias-interactive-bg-hover); }
.db-zone-toggle:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; }
.db-zone-title { font-size: 13px; font-weight: 500; white-space: nowrap; }
.db-zone-glyph { display: inline-flex; flex: none; color: var(--dsw-alias-label-tertiary); }
.db-zone-head.is-static { cursor: default; }
.db-zone-static {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding: 3px 7px 3px 4px;
  margin-left: -4px;
}
.db-zone-count {
  flex: none;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-secondary);
  font-size: 10.5px;
  line-height: 16px;
}
.db-zone-note { min-width: 0; color: var(--dsw-alias-label-tertiary); font-size: 11px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* A control that acts on the whole list sits beside the count, not with the
   right-edge search and filter: it belongs to the items, not to finding one. */
.db-zone-lead { display: inline-flex; flex: 0 1 auto; min-width: 0; align-items: center; }
/* The fold action and the layout tabs are one control group: same height, one
   short gap, and the header's own gap separates the group from the title. */
.db-zone-actions {
  display: inline-flex;
  align-items: center;
  flex: 0 1 auto;
  min-width: 0;
  gap: 6px;
}
.db-fold-all {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: none;
  box-sizing: border-box;
  height: 22px;
  padding: 0 8px 0 6px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11px;
  line-height: 16px;
  cursor: pointer;
  transition: border-color .16s ease, background .16s ease, color .16s ease;
}
.db-fold-all:hover:not(:disabled) { border-color: var(--dsw-alias-border-l4); background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-fold-all:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; }
.db-fold-all:disabled { opacity: .5; cursor: default; }
.db-fold-all svg { flex: none; opacity: .85; }
/* Two layouts, one segmented control beside the fold action. */
.db-layout-tabs {
  display: inline-flex;
  align-items: center;
  flex: none;
  box-sizing: border-box;
  height: 22px;
  gap: 2px;
  padding: 1px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-1);
}
.db-layout-tab {
  display: grid;
  place-items: center;
  width: 24px;
  height: 18px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  cursor: pointer;
  transition: background .16s ease, color .16s ease;
}
.db-layout-tab:hover { color: var(--dsw-alias-label-primary); background: var(--dsw-alias-interactive-bg-hover); }
.db-layout-tab.is-active {
  background: var(--dsw-alias-state-business-tertiary, var(--dsw-alias-interactive-bg-hover));
  color: var(--dsw-alias-state-business-primary);
}
.db-layout-tab:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; }
/* Workspace filter rail: one shell, one baseline. Tags, quiet actions and the
   grouped entrance all live in this single bordered control. The tag viewport
   owns the maximum width; it scrolls sideways (slim bar below, never over the
   chips) and its right edge is a draggable grip. */
.db-wsstrip {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 0;
  min-width: 0;
  flex: 0 1 auto;
  box-sizing: border-box;
  min-height: 26px;
  padding: 2px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 9px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font-size: 11px;
  line-height: 1;
  transition: border-color .16s ease, background-color .16s ease;
}
.db-wsstrip-label {
  flex: none;
  padding: 0 4px 0 5px;
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
  line-height: 16px;
  white-space: nowrap;
  user-select: none;
}
.db-wsstrip-tagbox {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 0 1 auto;
  align-self: center;
  min-width: 0;
  max-width: 400px;
}
.db-wsstrip-tags {
  display: flex;
  align-items: center;
  gap: 2px;
  width: 100%;
  min-width: 0;
  overflow-x: auto;
  overflow-y: hidden;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
}
.db-wsstrip-tags::-webkit-scrollbar { display: none; }
.db-wsstrip-scroll {
  position: relative;
  display: block;
  flex: none;
  width: 100%;
  height: 5px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-label-tertiary) 22%, transparent);
  cursor: pointer;
  touch-action: none;
  outline: none;
}
.db-wsstrip-scroll-thumb {
  position: absolute;
  top: 0;
  left: 0;
  display: block;
  height: 100%;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-label-tertiary) 78%, transparent);
  cursor: grab;
  transition: background-color .14s ease;
}
.db-wsstrip-scroll:active .db-wsstrip-scroll-thumb { background: var(--dsw-alias-label-secondary); cursor: grabbing; }
@media (hover: hover) {
  .db-wsstrip-scroll:hover .db-wsstrip-scroll-thumb { background: var(--dsw-alias-label-secondary); }
}
.db-wsstrip-scroll:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 2px; }
.db-wsstrip-resize {
  flex: none;
  display: grid;
  place-items: center;
  width: 10px;
  height: 20px;
  margin-left: 1px;
  border-radius: 5px;
  color: var(--dsw-alias-label-tertiary);
  cursor: col-resize;
  touch-action: none;
  user-select: none;
  outline: none;
}
.db-wsstrip-resize::before {
  content: "";
  width: 2px;
  height: 12px;
  border-radius: 999px;
  background: currentColor;
  box-shadow: 3px 0 0 currentColor;
  opacity: .65;
}
@media (hover: hover) {
  .db-wsstrip-resize:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-secondary); }
}
.db-wsstrip-resize:focus-visible { background: var(--dsw-alias-interactive-bg-hover); outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: -2px; }
.db-wsstrip.is-resizing .db-wsstrip-resize { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-wsstrip.is-resizing .db-wsstrip-resize::before { opacity: 1; }
.db-wsstrip-empty { flex: none; color: var(--dsw-alias-label-tertiary); font-size: 11px; line-height: 16px; white-space: nowrap; }
.db-wsstrip-btn,
.db-wsstrip-more {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  height: 20px;
  padding: 0 6px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11px;
  line-height: 1;
  cursor: pointer;
  transition: background-color .14s ease, color .14s ease;
}
.db-wsstrip-btn:hover:not(:disabled),
.db-wsstrip-more:hover {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
.db-wsstrip-btn:disabled { color: var(--dsw-alias-label-tertiary); opacity: .5; cursor: default; }
.db-wsstrip-btn:focus-visible,
.db-wsstrip-more:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: -2px; }
.db-wsstrip-rule { flex: none; width: 1px; height: 12px; margin: 0 3px; background: var(--dsw-alias-border-l2); }
.db-wsstrip-morewrap { position: relative; display: inline-flex; flex: none; margin-left: 1px; }
.db-wsstrip-more { gap: 4px; padding: 0 5px 0 4px; }
.db-wsstrip-count { color: var(--dsw-alias-label-tertiary); font-size: 11px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.db-wsstrip-chevron { flex: none; width: 12px; height: 12px; transition: transform .16s ease; }
.db-wsstrip.is-open .db-wsstrip-more {
  background: var(--dsw-alias-state-business-tertiary, var(--dsw-alias-interactive-bg-hover));
  color: var(--dsw-alias-state-business-primary);
}
.db-wsstrip.is-open .db-wsstrip-count { color: inherit; }
.db-wsstrip.is-open .db-wsstrip-chevron { transform: rotate(180deg); }
/* One workspace tag. Colour tells the workspace's highest unfiled-task status;
   selected = the same multi-select filter the workspace cards toggle. */
.db-wstag {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 20px;
  box-sizing: border-box;
  padding: 0 5px 0 6px;
  border: 1px solid var(--dsw-alias-border-l3);
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11px;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color .14s ease, color .14s ease, border-color .14s ease;
}
.db-wstag.is-needs-input { --ws-tag-tone: var(--dsw-alias-state-warn-primary); }
.db-wstag.is-running { --ws-tag-tone: var(--dsw-alias-state-business-primary); }
.db-wstag.is-failed { --ws-tag-tone: var(--dsw-alias-state-error-primary); }
.db-wstag.is-done { --ws-tag-tone: var(--dsw-alias-state-success-primary); }
.db-wstag.is-stopped {
  --ws-tag-tone: var(--dsw-alias-label-secondary);
  border-color: color-mix(in srgb, var(--dsw-alias-label-tertiary) 42%, var(--dsw-alias-border-l2));
  background: color-mix(in srgb, var(--dsw-alias-label-tertiary) 9%, transparent);
}
/* Stopped is a terminal state, not an empty placeholder: its dot is a
   square "stop" mark and the tag spells the state out. The quiet no-task
   tag stays dashed, so the two never read as the same thing. */
.db-wstag.is-stopped .db-dot { border-radius: 2px; }
.db-wstag.is-stopped:not(.is-selected) .db-dot {
  background: var(--ws-tag-tone);
  box-shadow: none;
  opacity: .7;
}
.db-wstag-state {
  flex: none;
  margin-left: 1px;
  padding-left: 4px;
  border-left: 1px solid var(--dsw-alias-border-l3);
  color: var(--dsw-alias-label-tertiary);
  font-size: 9.5px;
  font-weight: 400;
  line-height: 1;
  white-space: nowrap;
}
.db-wstag.is-idle {
  --ws-tag-tone: var(--dsw-alias-label-tertiary);
  border-style: dashed;
  border-color: var(--dsw-alias-border-l2);
  color: var(--dsw-alias-label-tertiary);
  background: transparent;
}
.db-wstag.is-idle .db-dot { width: 6px; height: 6px; opacity: .55; }
.db-wstag .db-dot { width: 7px; height: 7px; background: var(--ws-tag-tone); }
.db-wstag .db-dot.is-running { animation: none; }
.db-wstag:not(.is-selected) .db-dot {
  background: transparent;
  box-shadow: inset 0 0 0 1.5px var(--ws-tag-tone);
}
.db-wstag-check { flex: none; font-size: 10px; line-height: 1; opacity: 0; }
.db-wstag.is-selected {
  border-color: color-mix(in srgb, var(--ws-tag-tone) 30%, transparent);
  background: color-mix(in srgb, var(--ws-tag-tone) 15%, transparent);
  color: var(--dsw-alias-label-primary);
  font-weight: 500;
}
.db-wstag.is-selected .db-wstag-check { opacity: 1; }
@media (hover: hover) {
  .db-wstag:hover { border-color: var(--dsw-alias-border-l4); background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
  .db-wstag.is-selected:hover { background: color-mix(in srgb, var(--ws-tag-tone) 21%, transparent); }
}
.db-wstag:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: -2px; }
/* Grouped workspace filter panel: the same quiet rail language, now with a
   titled header, neutral group names and one scroller for the five blocks. */
.db-wsdrop {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 44;
  display: flex;
  flex-direction: column;
  width: 344px;
  max-width: calc(100vw - 32px);
  max-height: min(58vh, 476px);
  overflow: hidden;
  border: 1px solid var(--dsw-alias-border-l3);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-1));
  box-shadow: var(--dsw-elevation-prominent, 0 8px 24px rgba(0, 0, 0, .16));
  backdrop-filter: var(--dsw-menu-backdrop-filter, blur(24px) saturate(150%));
  -webkit-backdrop-filter: var(--dsw-menu-backdrop-filter, blur(24px) saturate(150%));
  color: var(--dsw-alias-label-primary);
  font-size: 11px;
  line-height: 1.4;
  text-align: left;
  transform-origin: top right;
  animation: db-popup-in .18s cubic-bezier(.2,.8,.2,1) both;
}
.db-wsdrop-headbar { display: flex; align-items: center; gap: 8px; flex: none; padding: 12px 10px 10px 14px; }
.db-wsdrop-headtitle { color: var(--dsw-alias-label-primary); font-size: 13px; font-weight: 500; line-height: 1.3; }
.db-wsdrop-headsub { min-width: 0; color: var(--dsw-alias-label-tertiary); font-size: 11px; white-space: nowrap; }
.db-wsdrop-close {
  flex: none;
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  margin-left: auto;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  cursor: pointer;
  transition: background-color .14s ease, color .14s ease;
}
.db-wsdrop-close:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-wsdrop-close:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: -2px; }
.db-wsdrop-close svg { width: 13px; height: 13px; }
.db-wsdrop-scroll { flex: 1 1 auto; min-height: 0; overflow: auto; padding: 0 8px 6px; }
.db-wsdrop-group { padding: 8px 0 10px; }
.db-wsdrop-group + .db-wsdrop-group { border-top: 1px solid var(--dsw-alias-border-l1); }
.db-wsdrop-head { display: flex; align-items: center; gap: 4px; min-height: 22px; padding: 0 2px 4px 6px; }
.db-wsdrop-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  color: var(--dsw-alias-label-primary);
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
}
.db-wsdrop-title .db-dot.is-running { animation: none; }
.db-wsdrop-count {
  flex: none;
  min-width: 16px;
  padding: 0 4px;
  border-radius: 999px;
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
  font-weight: 400;
  line-height: 16px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}
.db-wsdrop-act {
  flex: none;
  height: 20px;
  padding: 0 5px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11px;
  line-height: 1;
  cursor: pointer;
  transition: background-color .14s ease, color .14s ease;
}
.db-wsdrop-act:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-wsdrop-act:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: -2px; }
.db-wsdrop-act:disabled { color: var(--dsw-alias-label-tertiary); opacity: .4; cursor: default; }
/* All-workspaces ordering module inside the dropdown. A single column makes
   before/after unambiguous; only the grip starts a drag, so the tag keeps
   its click for filtering. */
.db-wsorder {
  padding: 8px 0 10px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}
.db-wsorder-head { display: flex; align-items: center; gap: 6px; min-height: 22px; padding: 0 2px 2px 6px; }
.db-wsorder-title { color: var(--dsw-alias-label-primary); font-size: 11px; font-weight: 500; white-space: nowrap; }
.db-wsorder-count {
  flex: none;
  min-width: 16px;
  padding: 0 4px;
  border-radius: 999px;
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
  font-weight: 400;
  line-height: 16px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}
.db-wsorder-hint { margin: 0 0 6px; padding: 0 6px; color: var(--dsw-alias-label-tertiary); font-size: 10.5px; line-height: 1.35; }
.db-wsorder-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-height: 168px;
  margin: 0;
  padding: 1px 2px;
  overflow: auto;
  overscroll-behavior: contain;
  list-style: none;
}
.db-wsorder-row { display: flex; align-items: center; gap: 2px; min-width: 0; border-radius: 5px; }
.db-wsorder-row.is-drop-before { box-shadow: inset 0 2px 0 var(--dsw-alias-state-business-primary); }
.db-wsorder-row.is-drop-after { box-shadow: inset 0 -2px 0 var(--dsw-alias-state-business-primary); }
.db-wsorder-row.is-dragging { opacity: .45; }
.db-wsorder-grip {
  flex: none;
  display: grid;
  place-items: center;
  width: 16px;
  height: 22px;
  border-radius: 4px;
  color: var(--dsw-alias-label-tertiary);
  cursor: grab;
}
.db-wsorder-grip:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-wsorder-grip:active { cursor: grabbing; }
.db-wstag.is-order {
  flex: 1 1 auto;
  min-width: 0;
  height: auto;
  min-height: 20px;
  padding-top: 2px;
  padding-bottom: 2px;
  justify-content: flex-start;
  text-align: left;
}
.db-wstag.is-order .db-wstag-name { line-height: 1.25; white-space: normal; overflow-wrap: anywhere; }
.db-wsdrop-list {
  display: flex;
  flex-wrap: wrap;
  gap: 3px 2px;
  max-height: 146px;
  overflow: auto;
  padding: 1px 2px;
}
.db-wsdrop-empty { padding: 14px 10px; color: var(--dsw-alias-label-tertiary); font-size: 11.5px; }
.db-wsdrop-foot {
  flex: none;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 7px 8px 7px 14px;
  border-top: 1px solid var(--dsw-alias-border-l1);
}
.db-wsdrop-total { color: var(--dsw-alias-label-tertiary); font-size: 11px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.db-wsdrop-footbtn {
  flex: none;
  height: 20px;
  padding: 0 6px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11px;
  line-height: 1;
  cursor: pointer;
  transition: background-color .14s ease, color .14s ease;
}
.db-wsdrop-footbtn:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-wsdrop-footbtn:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: -2px; }
.db-wsdrop-footbtn:disabled { color: var(--dsw-alias-label-tertiary); opacity: .4; cursor: default; }
@media (prefers-reduced-motion: reduce) {
  .db-wsstrip, .db-wsstrip-btn, .db-wsstrip-more, .db-wsstrip-chevron, .db-wstag, .db-wsdrop, .db-wsdrop-close, .db-wsdrop-act, .db-wsdrop-footbtn { transition: none; }
  .db-wsdrop { animation: none; }
}
/* Drag ordering: the grip is the only thing that starts a drag, so selecting
   text inside a card still works. */
.db-drag-handle {
  display: grid;
  place-items: center;
  flex: none;
  width: 16px;
  height: 18px;
  margin: -1px 0 -1px -6px;
  padding: 0;
  border: 0;
  border-radius: 3px;
  background: transparent;
  color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary));
  cursor: grab;
  opacity: .45;
  transition: opacity .14s ease, background .14s ease;
}
.db-card:hover .db-drag-handle { opacity: .9; }
.db-drag-handle:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-drag-handle:active { cursor: grabbing; }
.db-card.is-dragging, .db-tile.is-dragging { opacity: .45; }
/* Where the dragged card would land: one rule painted over the feed at the
   target's edge, full width between list cards and full height between grid
   columns. It is fixed-positioned, so nothing reflows while the pointer moves. */
.db-drop-indicator {
  position: fixed;
  z-index: 45;
  pointer-events: none;
  border-radius: 2px;
  background: var(--dsw-alias-state-business-primary);
  box-shadow: 0 0 0 1px var(--dsw-alias-state-business-primary), 0 0 10px 0 var(--dsw-alias-state-business-primary);
  animation: db-drop-line-in .12s ease both;
}
.db-drop-indicator.is-horizontal { height: 2px; }
.db-drop-indicator.is-vertical { width: 2px; }
@keyframes db-drop-line-in { from { opacity: 0 } to { opacity: 1 } }
/* Search and filter controls sit at the right edge of every zone header, so
   the three sections read as one column of the same header. */
.db-search {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex: none;
  width: 188px;
  padding: 2px 6px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-tertiary);
  transition: border-color .16s ease, width .18s ease;
}
.db-search:focus-within { border-color: var(--dsw-alias-state-business-primary); }
.db-search svg { flex: none; opacity: .8; }
.db-search input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 11.5px;
}
.db-search input::placeholder { color: var(--dsw-alias-label-tertiary); }
.db-search button {
  flex: none;
  padding: 0 1px;
  border: 0;
  background: none;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 12px;
  line-height: 1;
  cursor: pointer;
}
.db-search button:hover { color: var(--dsw-alias-label-primary); }
.db-chevron { display: block; flex: none; color: var(--dsw-alias-label-tertiary); transition: transform .22s ease; }
.db-chevron.is-collapsed { transform: rotate(-90deg); }
.db-zone-body { display: grid; grid-template-rows: 1fr; transition: grid-template-rows .26s cubic-bezier(.2,.7,.3,1), opacity .18s ease; }
.db-zone.is-collapsed .db-zone-body { grid-template-rows: 0fr; opacity: 0; }
.db-zone-inner { min-height: 0; overflow: hidden; }
.db-ws-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(196px, 1fr)); gap: 8px; max-height: 176px; overflow: auto; padding: 0 0 11px; }
.db-ws-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  box-sizing: border-box;
  min-width: 0;
  padding: 8px 10px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-layer-1);
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color .16s ease, background .16s ease, transform .16s ease, box-shadow .16s ease;
}
.db-ws-card:hover { border-color: var(--dsw-alias-border-l4); background: var(--dsw-alias-interactive-bg-hover); transform: translateY(-1px); box-shadow: var(--dsw-elevation-soft); }
.db-ws-card:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; }
.db-ws-card.is-selected { border-color: var(--dsw-alias-state-business-primary); background: var(--dsw-alias-state-business-tertiary); }
/* A workspace with a running task carries a red ring that travels around the
   card edge; the ring lives on a masked pseudo-element so the card's own
   border, radius, and hover/selected colors stay untouched. */
@property --db-ring-angle {
  syntax: '<angle>';
  inherits: false;
  initial-value: 0deg;
}
.db-ws-card.is-busy { position: relative; overflow: hidden; }
.db-ws-card.is-busy::after {
  content: '';
  position: absolute;
  inset: 0;
  padding: 1.5px;
  border-radius: inherit;
  background: conic-gradient(
    from var(--db-ring-angle),
    transparent 0turn,
    transparent 0.56turn,
    var(--dsw-alias-state-error-primary) 0.7turn,
    #ffe3e3 0.82turn,
    var(--dsw-alias-state-error-primary) 0.9turn,
    transparent 0.97turn
  );
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  mask-composite: exclude;
  animation: db-ring-spin 2.6s linear infinite;
  pointer-events: none;
}
@keyframes db-ring-spin { to { --db-ring-angle: 360deg; } }
@media (prefers-reduced-motion: reduce) {
  .db-ws-card.is-busy::after { animation: none; background: var(--dsw-alias-state-error-primary); opacity: .55; }
  /* A pulse the eye cannot track still marks the destination: one steady ring. */
  .db-card.is-focus-flash, .db-turn.is-focus-flash, .db-queue.is-focus-flash {
    animation: none;
    outline-color: var(--dsw-alias-state-business-primary);
  }
}
.db-ws-head { display: flex; align-items: center; gap: 6px; min-width: 0; }
.db-ws-avatar {
  display: grid;
  place-items: center;
  flex: none;
  width: 20px;
  height: 20px;
  border-radius: var(--dsw-radius-xs, 3px);
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-secondary);
  font-size: 10.5px;
  font-weight: 600;
}
.db-ws-card.is-selected .db-ws-avatar { background: var(--dsw-alias-state-business-primary); color: #fff; }
.db-ws-name { min-width: 0; font-size: 12.5px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-ws-live { display: inline-flex; align-items: center; gap: 3px; flex: none; color: var(--dsw-alias-label-tertiary); font-size: 10px; }
.db-ws-check { flex: none; color: var(--dsw-alias-state-business-primary); font-size: 11px; font-weight: 700; }
.db-ws-path { color: var(--dsw-alias-label-tertiary); font-size: 10.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-ws-foot { display: flex; align-items: center; gap: 6px; color: var(--dsw-alias-label-tertiary); font-size: 10.5px; }
.db-ws-wait { color: var(--dsw-alias-state-warn-label); }
.db-ws-empty { padding: 0 0 11px; color: var(--dsw-alias-label-tertiary); font-size: 12px; }
.db-ws-empty { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; }
.db-ws-cell { position: relative; display: flex; min-width: 0; }
.db-ws-cell .db-ws-card { flex: 1; min-width: 0; }
.db-ws-add, .db-ws-manage {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 22px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11.5px;
  cursor: pointer;
}
.db-ws-add { width: 22px; padding: 0; }
.db-ws-manage { padding: 0 7px; }
.db-ws-add:hover, .db-ws-manage:hover {
  background: var(--dsw-alias-interactive-bg-hover);
  border-color: var(--dsw-alias-border-l4);
  color: var(--dsw-alias-label-primary);
}
/* The dispatch-target toggle: an independent icon to the left of the card's
   avatar. It stays separate from the card body, which filters the task feed. */
.db-ws-target {
  display: grid;
  place-items: center;
  flex: none;
  width: 19px;
  height: 19px;
  margin-left: -2px;
  padding: 0;
  border: 0;
  border-radius: var(--dsw-radius-xs, 3px);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  cursor: pointer;
  transition: background .14s ease, color .14s ease, box-shadow .14s ease;
}
.db-ws-target:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-ws-target.is-target {
  background: var(--dsw-alias-state-business-tertiary);
  color: var(--dsw-alias-state-business-primary);
  box-shadow: inset 0 0 0 1px var(--dsw-alias-state-business-primary);
}
.db-ws-target:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; }
.db-ws-more {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 20px;
  height: 20px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
  opacity: 0;
  pointer-events: none;
  transition: opacity .12s ease;
}
.db-ws-cell:hover .db-ws-more, .db-ws-cell:focus-within .db-ws-more { opacity: 1; pointer-events: auto; }
.db-ws-more:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-ws-cell:hover .db-ws-check { opacity: 0; }
@media (hover: none) {
  .db-ws-more { opacity: 1; pointer-events: auto; }
  /* Touch has no hover to reveal the corner control, so the selection cue
     (border, background, aria-pressed) carries the state instead of the glyph. */
  .db-ws-check { display: none; }
}
.db-ws-dirs { color: var(--dsw-alias-state-business-primary); }
.db-ws-modal { max-width: min(560px, calc(100vw - 24px)); }
.db-ws-form { display: flex; flex-direction: column; gap: 14px; padding: 14px 16px 16px; max-height: min(70vh, 560px); overflow: auto; }
.db-field-row { display: flex; align-items: center; gap: 6px; }
.db-field-row .db-text-input { flex: 1; min-width: 0; }
.db-text-input {
  height: 30px;
  padding: 0 9px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12.5px;
  outline: none;
}
.db-text-input:focus { border-color: var(--dsw-alias-state-business-primary); }
.db-field-hint { color: var(--dsw-alias-label-tertiary); font-size: 10.5px; line-height: 1.5; }
.db-field-hints { display: flex; flex-direction: column; gap: 2px; margin-top: 2px; }
.db-dir-list { display: flex; flex-direction: column; gap: 6px; }
.db-dir-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 9px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md, 6px);
  background: var(--dsw-alias-bg-layer-2);
}
.db-dir-row:hover { border-color: var(--dsw-alias-border-l3); }
.db-dir-glyph { flex: none; display: inline-flex; color: var(--dsw-alias-label-tertiary); }
.db-dir-row:hover .db-dir-glyph { color: var(--dsw-alias-label-secondary); }
.db-dir-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.db-dir-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--dsw-alias-label-primary);
  font-family: var(--dsw-font-mono, ui-monospace, monospace);
  font-size: 12px;
  font-weight: 500;
  line-height: 1.35;
}
.db-dir-path {
  direction: rtl;
  text-align: left;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--dsw-alias-label-tertiary);
  font-family: var(--dsw-font-mono, ui-monospace, monospace);
  font-size: 10.5px;
  line-height: 1.4;
}
.db-dir-modes {
  flex: none;
  display: inline-flex;
  gap: 2px;
  padding: 2px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
}
.db-dir-mode {
  min-width: 30px;
  padding: 2px 7px;
  border: 0;
  border-radius: 3px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 10.5px;
  line-height: 1.5;
  cursor: pointer;
}
.db-dir-mode:hover { color: var(--dsw-alias-label-primary); }
.db-dir-mode.is-active {
  background: var(--dsw-alias-interactive-bg-active);
  color: var(--dsw-alias-label-primary);
  font-weight: 500;
}
.db-dir-mode:focus-visible, .db-dir-add-btn:focus-visible, .db-dir-remove:focus-visible {
  outline: 2px solid var(--dsw-alias-state-business-primary);
  outline-offset: 1px;
}
.db-dir-remove {
  flex: none;
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 15px;
  line-height: 1;
  cursor: pointer;
}
.db-dir-remove:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-state-error-primary); }
.db-dir-add { display: flex; }
.db-dir-add-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  width: 100%;
  padding: 6px 9px;
  border: 1px dashed var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md, 6px);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 11.5px;
  cursor: pointer;
}
.db-dir-add-btn:hover {
  border-color: var(--dsw-alias-border-l4);
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
.db-ws-form-error { color: var(--dsw-alias-state-error-primary); font-size: 11.5px; line-height: 1.5; }
.db-ws-confirm-text { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 12.5px; line-height: 1.6; }
.db-ws-confirm-risk { margin: 8px 0 0; color: var(--dsw-alias-state-error-primary); font-size: 12px; font-weight: 600; }
.db-ws-confirm-note { margin: 8px 0 0; color: var(--dsw-alias-label-tertiary); font-size: 11px; }
.db-manage-list { display: flex; flex-direction: column; }
.db-manage-row { display: flex; align-items: center; gap: 10px; padding: 9px 2px; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.db-manage-row:last-child { border-bottom: 0; }
.db-manage-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.db-manage-name { font-size: 12.5px; font-weight: 600; }
.db-manage-meta { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-tertiary); font-size: 10.5px; }
.db-manage-actions { flex: none; display: flex; align-items: center; gap: 2px; }
.db-wsmenu .db-openmenu-row { flex: none; width: 100%; }
.db-wsmenu .db-openmenu-row.is-danger:hover { color: var(--dsw-alias-state-error-primary); }
.db-btn.is-danger-solid { background: var(--dsw-alias-state-error-primary); border-color: var(--dsw-alias-state-error-primary); color: #fff; }
.db-folders .db-zone-inner { padding-bottom: 1px; }
.db-folder-row { display: flex; gap: 8px; padding: 0 0 10px; overflow-x: auto; }
.db-folder {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex: none;
  max-width: 250px;
  padding: 6px 10px 6px 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-layer-1);
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color .16s ease, background .16s ease, transform .16s ease;
  animation: db-folder-in .26s cubic-bezier(.2,.7,.3,1) both;
}
.db-folder:hover { border-color: var(--dsw-alias-state-warn-secondary); background: var(--dsw-alias-state-warn-tertiary); transform: translateY(-1px); }
.db-folder-main { display: flex; flex-direction: column; min-width: 0; }
.db-folder-name { font-size: 12px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-folder-sub { color: var(--dsw-alias-label-tertiary); font-size: 10.5px; white-space: nowrap; }
.db-folder-count {
  flex: none;
  min-width: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-secondary);
  font-size: 10.5px;
  line-height: 16px;
  text-align: center;
  animation: db-pop .3s cubic-bezier(.2,.7,.3,1);
}
@keyframes db-folder-in { from { opacity: 0; transform: translateY(4px) scale(.98) } to { opacity: 1; transform: none } }
@keyframes db-pop { 0% { transform: scale(.7) } 60% { transform: scale(1.12) } 100% { transform: scale(1) } }
/* The task list is the panel's only scrolling region, so its header is a
   sibling of that region instead of its first row: the title, counts, search,
   and filter stay put while the cards move. */
.db-feedzone {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  border-top: 1px solid var(--dsw-alias-border-l1);
}
.db-feedzone > .db-zone-head { flex: none; padding: 9px 28px 7px; }
.db-feed {
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: auto;
  padding: 10px 28px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
/* The small-card layout: four to a row, and as many rows as the feed holds. */
.db-feed-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  align-content: start;
}
@media (max-width: 1500px) { .db-feed-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 1120px) { .db-feed-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 760px) { .db-feed-grid { grid-template-columns: minmax(0, 1fr); } }
.db-tile {
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
  padding: 11px 13px 12px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-layer-1);
  box-shadow: 0 1px 2px rgba(0, 0, 0, .04);
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color .16s ease, transform .16s ease, box-shadow .16s ease;
}
.db-tile:hover {
  border-color: var(--dsw-alias-state-business-primary);
  transform: translateY(-1px);
  box-shadow: var(--dsw-elevation-soft);
}
.db-tile:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; }
.db-tile[data-status='running'] { border-color: var(--dsw-alias-state-business-secondary, var(--dsw-alias-border-l2)); }
.db-tile[data-status='needs-input'] { border-color: var(--dsw-alias-state-warn-secondary, var(--dsw-alias-border-l2)); }
.db-tile-head { display: flex; align-items: center; gap: 6px; min-width: 0; }
.db-tile-head .db-badge { max-width: 60%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-tile-title {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  word-break: break-word;
  font-size: 12.5px;
  font-weight: 500;
  line-height: 1.45;
  min-height: 2.9em;
}
.db-error {
  margin-bottom: 4px;
  padding: 8px 12px;
  border: 1px solid var(--dsw-alias-state-error-secondary, var(--dsw-alias-border-l2));
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-state-error-tertiary, transparent);
  color: var(--dsw-alias-state-error-primary);
  font-size: 12px;
}
.db-card {
  position: relative;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-lg);
  background: var(--dsw-alias-bg-layer-1);
  padding: 13px 16px 12px;
  transition: opacity .18s ease, transform .18s ease;
}
.db-card.is-filing { animation: db-file-away .26s cubic-bezier(.4,0,.6,1) forwards; pointer-events: none; }
@keyframes db-file-away { to { opacity: 0; transform: translateY(-10px) scale(.97) } }
/* The card or turn the panel just scrolled to pulses three times. It paints as
   an outline so a running or waiting turn keeps the border colour its status
   owns, and adds no layout of its own. */
@keyframes db-focus-flash {
  0%, 100% { outline-color: transparent; }
  50% { outline-color: var(--dsw-alias-state-business-primary); }
}
.db-card.is-focus-flash, .db-turn.is-focus-flash, .db-queue.is-focus-flash {
  outline: 2px solid transparent;
  outline-offset: 1px;
  animation: db-focus-flash .42s ease-in-out 3;
}
.db-file-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: none;
  padding: 2px 7px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
  transition: border-color .16s ease, background .16s ease, color .16s ease;
}
.db-file-btn:hover { border-color: var(--dsw-alias-state-warn-secondary); background: var(--dsw-alias-state-warn-tertiary); color: var(--dsw-alias-label-primary); }
.db-file-btn:disabled { opacity: .5; cursor: default; }
/* The head stays one line: context, status, time, and 收纳 keep their place,
   and a long title gives up width (ellipsis) before anything wraps. */
.db-card-head { display: flex; align-items: center; gap: 8px; flex-wrap: nowrap; }
/* The head names the work with the Session's own title, so a card and the
   Session it reports on never read as two different tasks. Shrink factor 1000:
   the title stack gives up nearly all of the width before the workspace tag
   starts truncating. */
.db-card-titles { display: flex; flex-direction: column; gap: 1px; flex: 0 1000 auto; min-width: 0; }
.db-card-title { color: var(--dsw-alias-state-business-primary); font-weight: 600; font-size: 14px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* The preset tag rides beside the title rather than in the head row: the title
   keeps its truncation and the tag keeps its own width. */
.db-card-title-row { display: flex; align-items: center; gap: 6px; min-width: 0; }
.db-card-title-row .db-card-title { flex: 0 1 auto; }
/* The Agent preset is fixed once the Session runs, so it is a label, not a
   control. A filled amber pill separates it from the soft workspace capsule at
   a glance and stays legible in both themes. */
.db-agent-tag {
  flex: none;
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--dsw-static-amber-500);
  color: var(--dsw-static-neutral-900);
  font-size: 10.5px;
  font-weight: 600;
  line-height: 1.5;
  max-width: 128px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* The title is the way into its Session: a plain-looking heading that clicks
   through to the same place the 打开会话 action does. */
.db-card-title.is-link {
  border: 0;
  padding: 0;
  background: none;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
}
.db-card-title.is-link:hover { text-decoration: underline; text-underline-offset: 2px; }
.db-card-title.is-link:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 2px; border-radius: 3px; }
.db-card-ask { color: var(--dsw-alias-label-tertiary); font-size: 11.5px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-badge {
  flex: none;
  padding: 1px 7px;
  border-radius: 999px;
  border: 1px solid var(--dsw-alias-border-l2);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11px;
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}
.db-badge:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
/* Narrow-panel fallback: only after the title collapses does the workspace tag
   give up its own width. */
.db-badge.is-workspace {
  flex: 0 1 auto;
  min-width: 0;
  border-color: transparent;
  background: var(--dsw-alias-state-business-tertiary);
  color: var(--dsw-alias-state-business-primary);
  font-weight: 600;
}
.db-badge.is-workspace:hover { background: var(--dsw-alias-button-ghost-active-hover, var(--dsw-alias-state-business-tertiary)); }
/* File viewer: the folder dialog's chrome, sized for code, diffs, and media. */
.db-modal-icon.is-file { background: var(--dsw-alias-state-business-tertiary); color: var(--dsw-alias-state-business-primary); }
/* The dialog's size and position come from its own drag state, so it is placed
   by style instead of the mask's centring. */
.db-modal.db-view { position: absolute; max-width: none; max-height: none; }
.db-view-tabs {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
}
.db-view-tab {
  padding: 2px 9px;
  border: 0;
  border-radius: calc(var(--dsw-radius-sm) - 1px);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11.5px;
  white-space: nowrap;
  cursor: pointer;
}
.db-view-tab:hover { color: var(--dsw-alias-label-primary); }
.db-view-tab.is-active { background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); box-shadow: var(--dsw-elevation-soft); }
/* Changed-file rail: the turn's files beside the one being read. */
.db-view-main { display: flex; flex: 1; min-height: 0; }
.db-view-files {
  flex: none;
  display: flex;
  flex-direction: column;
  min-height: 0;
  border-right: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-2);
}
.db-view-files-head {
  padding: 7px 10px 3px;
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.db-view-files-list { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; }
.db-view-file {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 1px 8px;
  width: 100%;
  padding: 5px 10px;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.db-view-file:hover { background: var(--dsw-alias-interactive-bg-hover); }
.db-view-file.is-active { background: var(--dsw-alias-state-business-tertiary); color: var(--dsw-alias-label-primary); }
.db-view-file-name { grid-column: 1; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-view-file-path {
  grid-column: 1;
  font-size: 10.5px;
  color: var(--dsw-alias-label-tertiary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  direction: rtl;
  text-align: left;
}
.db-view-file-counts {
  grid-column: 2;
  grid-row: 1 / span 2;
  align-self: center;
  display: inline-flex;
  gap: 5px;
  font-size: 10.5px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.db-view-file-counts .is-add { color: var(--dsw-alias-state-success-primary); }
.db-view-file-counts .is-del { color: var(--dsw-alias-state-error-primary); }
.db-view-list-grip { flex: none; width: 5px; margin: 0 -2px; cursor: col-resize; }
.db-view-list-grip:hover { background: var(--dsw-alias-state-business-tertiary); }
.db-view-body { flex: 1; min-height: 0; overflow: auto; background: var(--dsw-alias-bg-base); }
.db-view-find {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 2px 8px 3px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}
.db-view-find input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: none;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 12.5px;
  padding: 2px 4px;
}
.db-view-find-count {
  flex: none;
  padding: 0 2px;
  font-size: 11.5px;
  color: var(--dsw-alias-label-tertiary);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.db-view-find-btn {
  flex: none;
  width: 22px;
  height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
}
.db-view-find-btn:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-view-find-btn:disabled { opacity: .4; cursor: default; }
.db-view-nav { display: inline-flex; align-items: center; gap: 1px; flex: none; }
.db-view-nav-count { font-size: 10.5px; color: var(--dsw-alias-label-tertiary); font-variant-numeric: tabular-nums; white-space: nowrap; }
/* The line a link or the change arrows jumped to marks itself once. */
.db-view-body .line.is-view-line { background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 22%, transparent); border-radius: 2px; }
/* Resize grips sit on the dialog's edges; the body never receives their press. */
.db-view-resize { position: absolute; z-index: 4; }
/* The dialog clips its own overflow, so the grips sit inside its edges; a grip
   outside them would be unclickable and the mask would take the press. */
.db-view-resize.is-n { top: 0; left: 14px; right: 14px; height: 5px; cursor: ns-resize; }
.db-view-resize.is-s { bottom: 0; left: 14px; right: 14px; height: 5px; cursor: ns-resize; }
.db-view-resize.is-e { right: 0; top: 14px; bottom: 14px; width: 5px; cursor: ew-resize; }
.db-view-resize.is-w { left: 0; top: 14px; bottom: 14px; width: 5px; cursor: ew-resize; }
.db-view-resize.is-ne { right: 0; top: 0; width: 14px; height: 14px; cursor: nesw-resize; }
.db-view-resize.is-nw { left: 0; top: 0; width: 14px; height: 14px; cursor: nwse-resize; }
.db-view-resize.is-se { right: 0; bottom: 0; width: 14px; height: 14px; cursor: nwse-resize; }
.db-view-resize.is-sw { left: 0; bottom: 0; width: 14px; height: 14px; cursor: nesw-resize; }
.db-view-note { padding: 18px 16px; color: var(--dsw-alias-label-tertiary); font-size: 12px; }
.db-view-media { display: block; margin: 0 auto; }
.db-view-body img.db-view-media { max-width: 100%; max-height: 100%; padding: 16px; box-sizing: border-box; }
.db-view-body video.db-view-media { width: 100%; max-height: 100%; padding: 16px; box-sizing: border-box; }
.db-view-code { margin: 0 !important; border: 0 !important; border-radius: 0 !important; min-height: 100%; }
.db-view-hint { display: block; margin-top: 6px; color: var(--dsw-alias-label-tertiary); font-size: 11px; }
.db-view-note strong { font-weight: 600; color: var(--dsw-alias-label-secondary); }
/* The turn's own change: one block per recorded hunk, +/- rows aligned like the
   native diff card, and the reader lands on the first changed line. */
.db-diff {
  font-family: var(--dsw-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 12px;
  line-height: 1.55;
}
.db-diff-hunk + .db-diff-hunk { border-top: 1px solid var(--dsw-alias-border-l1); }
.db-diff-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 10px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-tertiary);
  font-size: 10.5px;
}
.db-diff-head span:first-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-diff-rows { padding: 2px 0; }
.db-diff-row { display: flex; gap: 8px; padding: 0 10px; white-space: pre-wrap; word-break: break-word; }
.db-diff-mark { flex: none; width: 9px; text-align: center; color: var(--dsw-alias-label-tertiary); user-select: none; }
.db-diff-text { flex: 1; min-width: 0; }
.db-diff-row.is-same .db-diff-text { color: var(--dsw-alias-label-secondary); }
.db-diff-row.is-add { background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 12%, transparent); }
.db-diff-row.is-del { background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 12%, transparent); }
.db-diff-row.is-add .db-diff-mark { color: var(--dsw-alias-state-success-primary); }
.db-diff-row.is-del .db-diff-mark { color: var(--dsw-alias-state-error-primary); }

/* Background-job badge: the header tally's dot grammar, sized for the card
   head beside the context meter. */
.db-jobs-wrap { display: inline-flex; flex: none; }
.db-jobs {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 1px 7px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
}
.db-jobs:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-jobs.is-open { border-color: var(--dsw-alias-state-business-primary); color: var(--dsw-alias-label-primary); }
.db-jobs-count { display: inline-flex; align-items: center; gap: 4px; line-height: 1; }
.db-jobs-pop { width: min(420px, calc(100vw - 24px)); }
.db-jobs-pop-head { display: flex; align-items: center; gap: 8px; padding: 6px 8px 4px; }
.db-jobs-pop-title { font-size: 11px; color: var(--dsw-alias-label-secondary); }
.db-jobs-stop-all {
  flex: none;
  padding: 1px 8px;
  white-space: nowrap;
  border: 1px solid var(--dsw-alias-state-error-secondary, var(--dsw-alias-border-l2));
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-state-error-primary);
  font: inherit;
  font-size: 10.5px;
  cursor: pointer;
}
.db-jobs-stop-all:hover { background: var(--dsw-alias-state-error-tertiary); }
.db-jobs-list { margin: 0; padding: 0; list-style: none; min-height: 0; overflow: auto; overscroll-behavior: contain; }
.db-job { padding: 6px 8px; border-top: 1px solid var(--dsw-alias-border-l1); }
.db-job:first-child { border-top: 0; }
.db-job-head { display: flex; align-items: center; gap: 6px; }
.db-job-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; color: var(--dsw-alias-label-primary); }
.db-job-status { flex: none; font-size: 10.5px; color: var(--dsw-alias-label-tertiary); }
.db-job-stop {
  flex: none;
  padding: 0 6px;
  white-space: nowrap;
  border: 1px solid var(--dsw-alias-state-error-secondary, var(--dsw-alias-border-l2));
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-state-error-primary);
  font: inherit;
  font-size: 10.5px;
  cursor: pointer;
}
.db-job-stop:hover { background: var(--dsw-alias-state-error-tertiary); }
.db-job-meta { display: flex; align-items: center; gap: 8px; margin-top: 2px; font-size: 10.5px; color: var(--dsw-alias-label-tertiary); }
.db-job-progress { font-variant-numeric: tabular-nums; }
.db-job-toggle {
  flex: none;
  padding: 0;
  border: 0;
  background: none;
  color: var(--dsw-alias-state-business-primary);
  font: inherit;
  font-size: 10.5px;
  white-space: nowrap;
  cursor: pointer;
}
.db-job-toggle:hover { color: var(--dsw-alias-label-primary); }
.db-job-out {
  margin: 6px 0 0;
  max-height: 160px;
  overflow: auto;
  padding: 6px 8px;
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-secondary);
  font-family: var(--dsw-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 11px;
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-word;
}
.db-stop-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: none;
  padding: 2px 8px;
  border: 1px solid var(--dsw-alias-state-error-secondary, var(--dsw-alias-border-l2));
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-state-error-primary);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}
.db-stop-btn:hover { background: var(--dsw-alias-state-error-tertiary, transparent); }
.db-file-btn.is-locked {
  border-style: dashed;
  color: var(--dsw-alias-label-tertiary);
  opacity: 0.72;
}
.db-spacer { flex: 1; }
.db-status { display: inline-flex; align-items: center; gap: 5px; font-size: 11.5px; color: var(--dsw-alias-label-secondary); flex: none; }
.db-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--dsw-alias-state-idle-primary); flex: none; }
.db-dot.is-running { background: var(--dsw-alias-state-business-primary); animation: db-pulse 1.4s ease-in-out infinite; }
.db-dot.is-warn { background: var(--dsw-alias-state-warn-primary); }
.db-dot.is-ok { background: var(--dsw-alias-state-success-primary); }
.db-dot.is-error { background: var(--dsw-alias-state-error-primary); }
@keyframes db-pulse { 0%,100% { opacity: 1 } 50% { opacity: .35 } }
.db-ctx {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary);
  flex: none;
}
.db-ctx-mini { flex: none; width: 34px; height: 3px; border-radius: 2px; background: var(--dsw-alias-border-l2); overflow: hidden; }
.db-ctxfill { display: block; height: 100%; border-radius: 2px; }
.db-time { color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary)); font-size: 11px; flex: none; }
.db-task {
  margin-top: 8px;
  white-space: pre-wrap;
  word-break: break-word;
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
}
.db-task.is-clamped { display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; }
.db-task-toggle {
  align-self: flex-start;
  margin-top: 2px;
  border: none;
  background: none;
  padding: 0;
  text-align: left;
  color: var(--dsw-alias-state-business-primary);
  font: inherit;
  font-size: 11.5px;
  cursor: pointer;
}
/* One card holds its turns; only the latest shows until the card is expanded. */
.db-turns { position: relative; display: flex; flex-direction: column; gap: 8px; min-width: 0; margin-top: 10px; padding-left: 8px; }
/* The card's own left margin holds a fixed-pitch rail of its turns. It is
   placed absolutely inside the card so it cannot be mistaken for a board-wide
   rail, and the sticky inner follows the turns while the feed scrolls, so a
   folded or very tall card keeps its controls in reach. Marks for turns the
   folded card does not render stay clickable and open the card on that turn. */
.db-turn-rail {
  position: absolute;
  top: 0;
  bottom: 0;
  left: -15px;
  width: 20px;
  pointer-events: none;
}
.db-turn-rail-inner {
  position: sticky;
  top: 8px;
  z-index: 3;
  display: flex;
  flex-direction: column;
  gap: 7px;
  box-sizing: border-box;
  max-height: min(100%, 420px, calc(100dvh - 96px));
  padding-top: 2px;
  pointer-events: auto;
}
.db-turn-rail-toggle {
  display: grid;
  place-items: center;
  flex: none;
  width: 20px;
  height: 20px;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary));
  cursor: pointer;
  opacity: .6;
  transition: opacity .14s ease, background .14s ease, color .14s ease;
}
.db-turn-rail-toggle:hover { opacity: 1; background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-turn-rail-toggle:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; opacity: 1; }
.db-turn-rail-toggle svg { display: block; width: 16px; height: 16px; }
.db-turn-rail-marks {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: none;
}
.db-turn-rail-marks::-webkit-scrollbar { display: none; }
.db-turn-mark {
  position: relative;
  flex: none;
  width: 20px;
  height: 12px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: transparent;
  cursor: pointer;
}
.db-turn-mark::before {
  position: absolute;
  top: 50%;
  left: 0;
  width: 18px;
  height: 3px;
  border-radius: 2px;
  background: var(--dsw-alias-border-l3, var(--dsw-alias-border-l2));
  content: '';
  transform: translateY(-50%) scaleX(.6);
  transform-origin: left center;
  transition: transform .14s ease, background-color .14s ease, opacity .14s ease;
}
.db-turn-mark.is-hidden::before { opacity: .4; transform: translateY(-50%) scaleX(.4); }
.db-turn-mark:hover::before { background: var(--dsw-alias-label-secondary); transform: translateY(-50%) scaleX(1); }
.db-turn-mark.is-active::before { opacity: 1; background: var(--dsw-alias-label-primary); transform: translateY(-50%) scaleX(1); }
.db-turn-mark.is-busy::before { animation: db-turn-mark-busy 1s ease-in-out infinite; }
.db-turn-mark:focus-visible { outline: 1px solid var(--dsw-alias-state-business-primary); outline-offset: -1px; }
.db-turn-mark:focus-visible::before { background: var(--dsw-alias-label-primary); transform: translateY(-50%) scaleX(1); }
@keyframes db-turn-mark-busy { 0%, 100% { opacity: 1; } 50% { opacity: .3; } }
@media (prefers-reduced-motion: reduce) {
  .db-turn-mark::before { transition: none; }
  .db-turn-mark.is-busy::before { animation: none; }
}
/* Each turn is its own surface, so a card reads as a stack of rounds. */
.db-turn {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 10px 12px 11px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-layer-2);
  box-shadow: var(--dsw-shadow-lv1);
}
.db-turn[data-status="running"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary) 40%, var(--dsw-alias-border-l2));
  box-shadow: var(--dsw-shadow-lv1), inset 2px 0 0 var(--dsw-alias-state-business-primary);
}
.db-turn[data-status="needs-input"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 45%, var(--dsw-alias-border-l2));
  box-shadow: var(--dsw-shadow-lv1), inset 2px 0 0 var(--dsw-alias-state-warn-primary);
}
.db-turn[data-status="failed"] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 35%, var(--dsw-alias-border-l2));
}
.db-turn-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
}
.db-turn-no { font-weight: 600; color: var(--dsw-alias-label-secondary); }
.db-turn-tag { flex: none; padding: 0 5px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 999px; color: var(--dsw-alias-label-tertiary); font-size: 10.5px; line-height: 15px; }
.db-turn-time { color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary)); }
.db-turn-status { display: inline-flex; align-items: center; gap: 5px; color: var(--dsw-alias-label-secondary); }
/* The ask above this line, the answer below it. */
.db-turn-answer {
  display: flex;
  flex-direction: column;
  min-width: 0;
  margin-top: 9px;
  padding-top: 9px;
  border-top: 1px dashed var(--dsw-alias-border-l2);
}
.db-turn-answer > .db-progress { margin-top: 0; }
.db-queue {
  margin-top: 10px;
  padding: 8px 10px 7px;
  border: 1px dashed var(--dsw-alias-border-l3);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-layer-2);
}
.db-queue-head { display: flex; align-items: baseline; gap: 8px; font-size: 11.5px; }
.db-queue-title { font-weight: 600; color: var(--dsw-alias-label-secondary); }
.db-queue-hint { color: var(--dsw-alias-label-tertiary); }
.db-queue-list { list-style: none; margin: 6px 0 0; padding: 0; display: flex; flex-direction: column; gap: 3px; }
.db-queue-row { display: flex; align-items: center; gap: 8px; min-width: 0; font-size: 12px; }
.db-queue-no {
  flex: none;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-tertiary);
  font-size: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.db-queue-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-primary); }
.db-queue-attach { flex: none; font-size: 11px; color: var(--dsw-alias-label-tertiary); }
.db-queue-steer {
  flex: none;
  padding: 1px 7px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-state-business-primary);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}
.db-queue-steer:hover { border-color: var(--dsw-alias-state-business-primary); background: var(--dsw-alias-state-business-tertiary); }
.db-queue-steering { flex: none; font-size: 11px; color: var(--dsw-alias-state-business-primary); }
.db-steers { margin-top: 8px; display: flex; flex-direction: column; gap: 4px; }
.db-steer {
  display: flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
  padding-left: 8px;
  border-left: 2px solid var(--dsw-alias-state-business-primary);
}
.db-steer-tag { flex: none; color: var(--dsw-alias-state-business-primary); font-size: 10.5px; }
.db-steer-text { min-width: 0; color: var(--dsw-alias-label-secondary); font-size: 12.5px; white-space: pre-wrap; word-break: break-word; }
.db-queue-cancel {
  flex: none;
  width: 18px;
  height: 18px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: none;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
}
.db-queue-cancel:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-turn-answer > .db-report { margin-top: 0; padding-top: 0; border-top: 0; }
.db-turn-note { margin-top: 6px; font-size: 12px; color: var(--dsw-alias-label-tertiary); }
/* A failed turn whose Session kept working: the warning ink keeps it apart
   from the plain hints that share this line's type. */
.db-continues { color: var(--dsw-alias-state-warn-label, var(--dsw-alias-state-warn-primary)); }
/* The turn's changed files: one fixed block whatever the count, so the card
   keeps its height and the list scrolls inside. */
.db-changes {
  margin-top: 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-sm);
  overflow: hidden;
}
.db-changes-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 9px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
}
.db-changes-title { flex: none; font-weight: 600; white-space: nowrap; }
.db-changes-tally {
  flex: none;
  display: inline-flex;
  gap: 6px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.db-changes-tally .is-add { color: var(--dsw-alias-state-success-primary); }
.db-changes-tally .is-del { color: var(--dsw-alias-state-error-primary); }
.db-changes-list { margin: 0; padding: 0; list-style: none; max-height: 168px; overflow: auto; overscroll-behavior: contain; }
.db-change-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 0 8px;
  width: 100%;
  padding: 4px 9px;
  border: 0;
  border-top: 1px solid var(--dsw-alias-border-l1);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.db-change-row:first-child { border-top: 0; }
.db-change-row:hover { background: var(--dsw-alias-interactive-bg-hover); }
.db-change-name { grid-column: 1; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-change-path {
  grid-column: 1;
  font-size: 10.5px;
  color: var(--dsw-alias-label-tertiary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  direction: rtl;
  text-align: left;
}
.db-change-counts {
  grid-column: 2;
  grid-row: 1 / span 2;
  align-self: center;
  display: inline-flex;
  gap: 5px;
  font-size: 10.5px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.db-change-counts .is-add { color: var(--dsw-alias-state-success-primary); }
.db-change-counts .is-del { color: var(--dsw-alias-state-error-primary); }
.db-change-line { display: flex; align-items: stretch; }
.db-change-line .db-change-row { flex: 1; min-width: 0; }
.db-change-line + .db-change-line { border-top: 1px solid var(--dsw-alias-border-l1); }
.db-change-line:first-child { border-top: 0; }
.db-change-row { border-top: 0; }
.db-change-open {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 0 9px;
  border: 0;
  border-left: 1px solid var(--dsw-alias-border-l1);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 10.5px;
  cursor: pointer;
}
.db-change-open:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-change-open-caret { font-size: 9px; line-height: 1; }
/* Open-with menu: a flat list anchored at the click, with a pin per row. */
.db-openmenu {
  position: fixed;
  z-index: 90;
  display: flex;
  flex-direction: column;
  max-height: min(400px, calc(100vh - 24px));
  overflow: auto;
  padding: 4px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md, 8px);
  background: var(--dsw-alias-bg-layer-1);
  box-shadow: var(--dsw-elevation-prominent, 0 18px 48px rgba(0, 0, 0, 0.28));
}
.db-openmenu-head {
  padding: 5px 8px 6px;
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.db-openmenu-line { display: flex; align-items: center; gap: 2px; }
.db-openmenu-row {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 8px;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 12px;
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
}
.db-openmenu-row:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-openmenu-row.is-current { color: var(--dsw-alias-label-primary); }
.db-openmenu-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.db-openmenu-tag { margin-left: auto; color: var(--dsw-alias-label-tertiary); font-size: 10px; }
.db-openmenu-pin {
  flex: none;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.db-openmenu-pin:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-state-business-primary); }
.db-openmenu-sep { height: 1px; margin: 4px 2px; background: var(--dsw-alias-border-l1); }
.db-openmenu-sub { padding: 4px 8px 2px; color: var(--dsw-alias-label-tertiary); font-size: 10.5px; }
.db-openmenu-apps { display: flex; flex-direction: column; }
.db-openmenu-note { padding: 4px 8px 6px; color: var(--dsw-alias-label-tertiary); font-size: 11px; }
.db-openmenu .is-disabled .db-openmenu-row { opacity: .45; cursor: default; }
.db-view-open {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  height: 24px;
  padding: 0 6px;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 10px;
  cursor: pointer;
}
.db-view-open:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-turns-toggle {
  align-self: flex-start;
  margin-top: 9px;
  padding: 0;
  border: none;
  background: none;
  color: var(--dsw-alias-state-business-primary);
  font: inherit;
  font-size: 11.5px;
  cursor: pointer;
}
.db-turns-toggle:hover { color: var(--dsw-alias-label-primary); }
.db-turns-note { margin-top: 6px; font-size: 11px; color: var(--dsw-alias-label-tertiary); }
.db-progress {
  margin-top: 8px;
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
}
.db-progress .db-spinner {
  width: 11px;
  height: 11px;
  border-radius: 50%;
  border: 1.5px solid var(--dsw-alias-border-l3);
  border-top-color: var(--dsw-alias-state-business-primary);
  animation: db-spin .9s linear infinite;
}
@keyframes db-spin { to { transform: rotate(360deg) } }
.db-live {
  margin-top: 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-layer-2);
  overflow: hidden;
}
.db-live-head {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 9px 4px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
}
.db-live-title { font-weight: 600; letter-spacing: .02em; }
.db-live-hidden { color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary)); font-size: 10.5px; }
.db-live-scroll { display: flex; align-items: stretch; }
.db-live-body {
  flex: 1 1 auto;
  min-width: 0;
  height: 84px;
  overflow-y: auto;
  padding: 4px 9px;
  scrollbar-width: thin;
  mask-image: linear-gradient(to bottom, transparent 0, #000 8px, #000 calc(100% - 8px), transparent 100%);
}
.db-live-nav {
  flex: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  gap: 2px;
  padding: 4px 3px;
  border-left: 1px solid var(--dsw-alias-border-l1);
}
.db-live-navbtn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: none;
  color: var(--dsw-alias-label-tertiary);
  cursor: pointer;
}
.db-live-navbtn:hover:not(:disabled) {
  color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-bg-layer-1);
}
.db-live-navbtn:disabled { opacity: .35; cursor: default; }
.db-live-resize {
  position: relative;
  height: 7px;
  margin-top: -1px;
  cursor: ns-resize;
  touch-action: none;
}
.db-live-resize::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 3px;
  width: 26px;
  height: 2px;
  margin-left: -13px;
  border-radius: 999px;
  background: var(--dsw-alias-border-l3);
  opacity: 0;
  transition: opacity .12s ease;
}
.db-live:hover .db-live-resize::after,
.db-live-resize:focus-visible::after { opacity: 1; }
.db-live-resize:focus-visible { outline: none; }
.db-live.is-resizing { user-select: none; }
.db-live-row {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  height: 19px;
  font-size: 11.5px;
  line-height: 19px;
  color: var(--dsw-alias-label-secondary);
}
.db-live-now {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 5px 9px 6px;
  border-top: 1px solid var(--dsw-alias-border-l1);
  color: var(--dsw-alias-label-tertiary);
  font-size: 11.5px;
  min-width: 0;
}
.db-live-head + .db-live-now { border-top: none; }
.db-live-now .db-spinner {
  flex: none;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  border: 1.5px solid var(--dsw-alias-border-l3);
  border-top-color: var(--dsw-alias-state-business-primary);
  animation: db-spin .9s linear infinite;
}
.db-live-now span:last-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-live-now.is-waiting { color: var(--dsw-alias-state-warn-label, var(--dsw-alias-state-warn-primary)); }
.db-live-row.is-note { color: var(--dsw-alias-label-tertiary); }
.db-live-note { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-style: italic; }
.db-live-dot {
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--dsw-alias-label-tertiary);
}
.db-live-dot.is-running { background: var(--dsw-alias-state-business-primary); animation: db-live-pulse 1.2s ease-in-out infinite; }
.db-live-dot.is-ok { background: var(--dsw-alias-state-success-primary); }
.db-live-dot.is-error { background: var(--dsw-alias-state-error-primary); }
.db-live-icon {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  color: var(--dsw-alias-label-tertiary);
}
.db-live-icon.is-running { color: var(--dsw-alias-state-business-primary); }
.db-live-icon.is-ok { color: var(--dsw-alias-state-success-primary); }
.db-live-icon.is-error { color: var(--dsw-alias-state-error-primary); }
@keyframes db-live-pulse { 50% { opacity: .35 } }
@media (prefers-reduced-motion: reduce) {
  .db-live-dot.is-running { animation: none; }
}
.db-live-name {
  flex: none;
  max-width: 96px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--dsw-alias-label-primary);
  font-size: 11px;
}
.db-live-summary { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-live-time { flex: none; color: var(--dsw-alias-label-tertiary); font-variant-numeric: tabular-nums; font-size: 10.5px; }
.db-live-row:is(button) {
  width: 100%;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: none;
  font-family: inherit;
  font-size: 11.5px;
  text-align: left;
  cursor: pointer;
}
.db-live-row:is(button):hover { background: var(--dsw-alias-interactive-bg-hover); }
.db-live-row:is(button):focus-visible { outline: 1px solid var(--dsw-alias-state-business-primary); outline-offset: -1px; }
.db-live-chevron { flex: none; opacity: .45; transition: transform .14s ease, opacity .14s ease; }
.db-live-row:hover .db-live-chevron { opacity: .9; }
.db-live-chevron.is-open { transform: rotate(180deg); }
.db-live-entry { display: flex; flex-direction: column; min-width: 0; }
.db-live-detail {
  margin: 2px 0 6px 13px;
  padding: 2px 0 2px 8px;
  border-left: 2px solid var(--dsw-alias-border-l2);
}
.db-live-detail-block + .db-live-detail-block { margin-top: 7px; }
.db-live-detail-label {
  color: var(--dsw-alias-label-tertiary);
  font-size: 10.5px;
  line-height: 15px;
}
.db-live-detail-text {
  margin: 3px 0 0;
  max-height: 220px;
  overflow: auto;
  padding: 6px 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 6px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font-family: var(--dsw-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 11px;
  line-height: 1.45;
  white-space: pre-wrap;
  word-break: break-word;
}
.db-live-detail-note { margin-top: 4px; color: var(--dsw-alias-label-tertiary); font-size: 10.5px; }
.db-live-diff {
  margin-top: 6px;
  overflow: hidden;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 6px;
  background: var(--dsw-alias-bg-layer-2);
  font-family: var(--dsw-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 11px;
  line-height: 1.45;
}
.db-live-diff .db-diff-head { padding: 4px 8px; }
.db-live-diff-rows { max-height: 220px; overflow: auto; padding: 2px 0; }
.db-live-diff-rows .db-diff-row { padding: 0 8px; }
.db-report {
  margin-top: 10px;
  border-top: 1px dashed var(--dsw-alias-border-l2);
  padding-top: 9px;
}
.db-report-head {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 0;
  border: 0;
  background: none;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11.5px;
  text-align: left;
  cursor: pointer;
}
.db-report-head:hover { color: var(--dsw-alias-label-primary); }
.db-report-head strong { color: var(--dsw-alias-state-business-primary); font-weight: 600; }
.db-report-head .db-chevron { margin-left: auto; }
.db-report-wrap { display: grid; grid-template-rows: 1fr; transition: grid-template-rows .22s cubic-bezier(.2,.7,.3,1), opacity .16s ease; }
.db-report.is-collapsed .db-report-wrap { grid-template-rows: 0fr; opacity: 0; }
.db-report-inner { min-height: 0; overflow: hidden; }
.db-report-body { margin-top: 6px; font-size: 13px; color: var(--dsw-alias-label-primary); }
/* The native Markdown sheet is tuned for a full conversation column; shorten
   its block rhythm so a card reply keeps the board's density. */
.db-report-md > div { font-size: 13px; line-height: 1.6; }
.db-report-md :is(p, ul, ol, blockquote, pre) { margin: 6px 0; }
.db-report-md :is(ul, ol) { padding-left: 18px; }
.db-report-md :is(h1, h2, h3, h4, h5, h6) { margin: 10px 0 6px; font-size: 14px; line-height: 1.4; }
.db-report-md hr { margin: 10px 0; }
.db-report-md .md-code-block { margin: 6px 0; }
.db-report-md :is(th, td) { padding: 6px 8px; }
.db-prose { white-space: pre-wrap; word-break: break-word; }
.db-prose + .db-prose { margin-top: 6px; }
.db-code {
  margin: 8px 0;
  padding: 9px 11px;
  overflow: auto;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  line-height: 1.5;
}
.db-error-text {
  margin-top: 9px;
  padding: 7px 10px;
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-state-error-tertiary, transparent);
  color: var(--dsw-alias-state-error-primary);
  font-size: 12px;
  white-space: pre-wrap;
  word-break: break-word;
}
.db-actions { display: flex; align-items: center; gap: 6px; margin-top: 10px; flex-wrap: wrap; }
/* Card actions are real buttons: an outline pill reads as clickable where bare
   text on the card background reads as a label. Text color stays the secondary
   ink the card already uses. */
.db-actions .db-btn {
  gap: 5px;
  padding: 3px 10px;
  border: 1px solid var(--dsw-alias-border-l3);
  border-radius: 999px;
  background: var(--dsw-alias-button-ghost-active-fill, var(--dsw-alias-bg-overlay));
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 18px;
  transition: border-color .16s ease, background .16s ease, color .16s ease;
}
.db-actions .db-btn:hover {
  border-color: var(--dsw-alias-border-l4);
  background: var(--dsw-alias-button-ghost-active-hover, var(--dsw-alias-bg-overlay));
  color: var(--dsw-alias-label-primary);
}
.db-actions .db-btn.is-quiet { color: var(--dsw-alias-label-tertiary); }
.db-actions .db-btn.is-quiet:hover { color: var(--dsw-alias-label-primary); }
.db-actions .db-btn.is-primary {
  border-color: var(--dsw-alias-state-business-primary);
  background: var(--dsw-alias-state-business-primary);
  color: #fff;
}
.db-actions .db-btn.is-primary:hover { color: #fff; }
.db-actions .db-btn.is-danger:hover {
  border-color: var(--dsw-alias-state-error-secondary, var(--dsw-alias-border-l4));
  background: var(--dsw-alias-state-error-tertiary, var(--dsw-alias-interactive-bg-hover));
  color: var(--dsw-alias-state-error-primary);
}
/* Fork confirmation: a small bubble pinned to the fork button. It is portaled
   to <body> because the feed clips anything positioned past a card's edge, and
   it carries an arrow so it stays attached to the button it belongs to. */
.db-fork-wrap { display: inline-flex; }
.db-actions .db-btn.is-open { border-color: var(--dsw-alias-state-business-primary); color: var(--dsw-alias-label-primary); }
.db-confirm {
  position: fixed;
  z-index: 60;
  box-sizing: border-box;
  width: 272px;
  max-width: calc(100vw - 24px);
  padding: 10px 12px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  /* A solid surface, not the translucent menu fill the pickers use: this bubble
     is small and carries a warning, so text behind it must not read through. */
  background: var(--dsw-alias-bg-layer-1);
  box-shadow: var(--dsw-elevation-prominent, 0 8px 24px rgba(0, 0, 0, .16));
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  line-height: 1.55;
  animation: db-popup-in .14s cubic-bezier(.2,.7,.3,1) both;
}
.db-confirm-arrow {
  position: absolute;
  width: 9px;
  height: 9px;
  background: var(--dsw-alias-bg-layer-1);
  transform: rotate(45deg);
}
.db-confirm.is-above .db-confirm-arrow {
  bottom: -5px;
  border-right: 1px solid var(--dsw-alias-border-l2);
  border-bottom: 1px solid var(--dsw-alias-border-l2);
}
.db-confirm.is-below .db-confirm-arrow {
  top: -5px;
  border-top: 1px solid var(--dsw-alias-border-l2);
  border-left: 1px solid var(--dsw-alias-border-l2);
}
.db-confirm-text { display: flex; flex-direction: column; gap: 3px; }
.db-confirm-warn { color: var(--dsw-alias-state-error-primary); font-weight: 600; }
.db-confirm-actions { display: flex; align-items: center; justify-content: flex-end; gap: 6px; margin-top: 10px; }
.db-confirm-btn {
  padding: 3px 10px;
  border: 1px solid var(--dsw-alias-border-l3);
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11.5px;
  line-height: 18px;
  cursor: pointer;
  transition: border-color .16s ease, background .16s ease, color .16s ease;
}
.db-confirm-btn:hover {
  border-color: var(--dsw-alias-border-l4);
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
.db-confirm-btn.is-primary { border-color: var(--dsw-alias-state-business-primary); background: var(--dsw-alias-state-business-primary); color: #fff; }
.db-confirm-btn.is-danger { border-color: var(--dsw-alias-state-error-primary); background: var(--dsw-alias-state-error-primary); color: #fff; }
.db-confirm-btn.is-go { border-color: var(--dsw-alias-state-success-primary); background: var(--dsw-alias-state-success-primary); color: #fff; font-weight: 500; }
.db-confirm-btn.is-primary:hover { background: var(--dsw-alias-state-business-primary); color: #fff; filter: brightness(1.06); }
.db-confirm-btn.is-danger:hover { background: var(--dsw-alias-state-error-primary); color: #fff; filter: brightness(1.06); }
.db-confirm-btn.is-go:hover { background: var(--dsw-alias-state-success-primary); color: #fff; filter: brightness(1.06); }
.db-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  border: 1px solid transparent;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.db-btn:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-btn:disabled { opacity: .45; cursor: default; }
.db-btn.is-primary {
  background: var(--dsw-alias-state-business-primary);
  border-color: var(--dsw-alias-state-business-primary);
  color: #fff;
}
.db-btn.is-primary:hover { filter: brightness(1.05); color: #fff; }
.db-btn.is-danger:hover { color: var(--dsw-alias-state-error-primary); }
.db-btn.is-quiet { color: var(--dsw-alias-label-tertiary); }
.db-reply { margin-top: 10px; display: flex; flex-direction: column; gap: 6px; }
/* The reply box anchors the candidate menu that opens above it. */
.db-reply-input { position: relative; }
.db-ta {
  width: 100%;
  box-sizing: border-box;
  resize: none;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-base);
  color: inherit;
  font: inherit;
  line-height: 1.55;
  padding: var(--db-input-inset-y, 7px) var(--db-input-inset-x, 10px);
  outline: none;
}
.db-ta:focus { border-color: var(--dsw-alias-state-business-primary); }
.db-composer-wrap { position: relative; flex: none; }
.db-toast {
  position: absolute;
  left: 50%;
  bottom: calc(100% + 10px);
  z-index: 25;
  max-width: min(560px, calc(100% - 40px));
  padding: 7px 13px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: var(--dsw-alias-toast-bg, var(--dsw-alias-bg-layer-1));
  color: var(--dsw-alias-toast-label, var(--dsw-alias-label-primary));
  box-shadow: var(--dsw-elevation-prominent, 0 8px 24px rgba(0, 0, 0, 0.16));
  font-size: 12px;
  line-height: 1.45;
  text-align: center;
  animation: db-toast-in .2s cubic-bezier(.2,.7,.3,1) both;
}
@keyframes db-toast-in {
  from { opacity: 0; transform: translate(-50%, 8px) }
  to { opacity: 1; transform: translate(-50%, 0) }
}
.db-toast { transform: translateX(-50%); }
/* The return control rides the composer card's own box: the same side clearance
   and dock inset the input card uses, so the pill lines up with the card's inner
   axis instead of sitting flush against the column edge. */
.db-return-dock {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 10px;
  width: calc(100% - 2 * var(--dsh-composer-side-clearance, 16px) - 2 * var(--dsh-composer-dock-inset, 8px));
  max-width: calc(var(--dsh-composer-card-max-width, 952px) - 2 * var(--dsh-composer-dock-inset, 8px));
  margin: 0 auto;
  padding: 0 0 4px;
}
.db-return-error {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--dsw-alias-state-error-primary);
  font-size: 11px;
}
.db-return-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 11px 4px 7px;
  border: 1px solid var(--dsw-alias-state-business-primary);
  border-radius: 999px;
  background: var(--dsw-alias-state-business-primary);
  color: #fff;
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  line-height: 1.4;
  cursor: pointer;
  box-shadow: 0 1px 3px rgba(0, 0, 0, .24);
}
.db-return-btn:hover {
  border-color: var(--dsw-alias-state-business-primary);
  background: var(--dsw-alias-state-business-primary);
  color: #fff;
  filter: brightness(1.08);
}
.db-composer { border-top: 1px solid var(--dsw-alias-border-l1); padding: 11px 28px 16px; background: var(--dsw-alias-bg-base); }
.db-composer-box {
  position: relative;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-lg);
  background: var(--dsw-alias-bg-layer-1);
  padding: 8px 11px 6px;
}
.db-composer-box:focus-within { border-color: var(--dsw-alias-state-business-primary); }
.db-composer-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 7px; }
.db-target { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 6px; min-width: 0; max-width: 100%; margin-bottom: 4px; font-size: 11.5px; }
.db-target-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  max-width: 100%;
  padding: 1px 4px 1px 8px;
  border-radius: 999px;
  background: var(--dsw-alias-state-business-tertiary, var(--dsw-alias-interactive-bg-hover));
  color: var(--dsw-alias-state-business-primary);
}
.db-target-chip.is-session { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-secondary); }
.db-target-chip button {
  flex: none;
  border: none;
  background: none;
  padding: 0 2px;
  color: inherit;
  cursor: pointer;
  font: inherit;
  font-size: 12px;
  line-height: 1.1;
  opacity: .55;
}
.db-target-chip button:hover { opacity: 1; }
.db-target-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-target-session { max-width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-target-wrap { position: relative; display: inline-flex; }
.db-composer-ta {
  width: 100%;
  box-sizing: border-box;
  min-height: 42px;
  max-height: 180px;
  resize: none;
  border: none;
  outline: none;
  background: transparent;
  color: inherit;
  font: inherit;
  line-height: 1.55;
  padding: var(--db-input-inset-y, 2px) var(--db-input-inset-x, 0px);
}
/* The board's text boxes are contenteditable editors now, so the surface has to
   carry what a textarea gave for free: scroll instead of growing, and room for
   the inline quote blocks. */
.db-input-box {
  position: relative;
  /* The surface's own text insets, declared once: the framed boxes use them for
     their padding and the empty-state placeholder uses them for its position, so
     the prompt sits exactly where the first typed character will. */
  --db-input-inset-x: 10px;
  --db-input-inset-y: 7px;
}
/* A box whose surface sits flush inside a card of its own, like the composer. */
.db-input-box.is-flush { --db-input-inset-x: 0px; --db-input-inset-y: 2px; }
.db-input { overflow-y: auto; white-space: pre-wrap; word-break: break-word; }
.db-input p { margin: 0; }
.db-input:focus { outline: none; }
.db-input-placeholder {
  position: absolute;
  top: var(--db-input-inset-y, 7px);
  left: var(--db-input-inset-x, 10px);
  right: var(--db-input-inset-x, 10px);
  color: var(--dsw-alias-label-tertiary);
  line-height: 1.55;
  pointer-events: none;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* Find in a draft: a strip inside the box, so the bar never covers the text it
   is pointing at. Matches are painted with the Custom Highlight API, which keeps
   foreign markup out of the editor's DOM. */
.db-find {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 2px 2px 3px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}
.db-find-input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: none;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 12.5px;
  padding: 2px 4px;
}
.db-find-count {
  flex: none;
  padding: 0 2px;
  font-size: 11.5px;
  color: var(--dsw-alias-label-tertiary);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.db-find-btn {
  flex: none;
  width: 22px;
  height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
}
.db-find-btn:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-find-btn:disabled { opacity: .4; cursor: default; }
::highlight(db-find-all) { background-color: rgba(255, 196, 64, .45); }
::highlight(db-find-active) { background-color: rgba(255, 138, 0, .85); color: #1b1b1b; }
/* One quoted excerpt, inline in the text it will be sent with: typing continues
   after it on the same line, the way a Session composer's quote does. The chip
   is as wide as its text, up to a ceiling; past that it clips, and the hover
   title carries the whole quote. */
.db-quote-chip {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  box-sizing: border-box;
  max-width: min(80%, 300px);
  margin: 0 2px;
  padding: 0 5px;
  border-radius: var(--dsw-radius-xs, 3px);
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-state-business-primary);
  font: inherit;
  line-height: inherit;
  vertical-align: baseline;
  user-select: none;
}
.db-quote-chip-mark {
  flex: none;
  font-size: 13px;
  line-height: 1;
  opacity: .8;
}
.db-quote-chip-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-quote-chip-x {
  flex: none;
  border: none;
  border-radius: 50%;
  background: none;
  padding: 0 1px;
  color: inherit;
  cursor: pointer;
  font: inherit;
  font-size: 12px;
  line-height: 1;
  opacity: .55;
}
.db-quote-chip-x:hover { opacity: 1; color: var(--dsw-alias-label-primary); }
/* One page annotation inside the draft: the same inline shape as a quote, with a
   warm tint and a target mark so the two are told apart at a glance. The block
   behind it is what the prompt carries; clicking the chip removes it. */
.db-anno-chip {
  background: var(--dsw-alias-state-warn-tertiary, var(--dsw-alias-bg-layer-2));
  color: var(--dsw-alias-state-warn-label, var(--dsw-alias-state-warn-primary));
  cursor: pointer;
}
.db-anno-mark { font-size: 12px; }
/* One picked reference, session, workspace, skill, or command inside the draft. */
.db-chip {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  max-width: 260px;
  margin: 0 1px;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-state-business-primary);
  font-size: 12px;
  line-height: 19px;
  vertical-align: baseline;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
  user-select: none;
}
.db-chip:hover { background: var(--dsw-alias-state-business-tertiary); }
.db-chip.is-session { color: var(--dsw-alias-label-secondary); }
.db-chip.is-workspace { color: var(--dsw-alias-label-secondary); }
.db-chip.is-command { color: var(--dsw-alias-label-secondary); font-family: var(--dsw-font-mono, ui-monospace, monospace); }
.db-chip.is-skill { color: var(--dsw-alias-label-secondary); }
.db-composer-bar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-top: 6px; }
/* Attach circle: the Session composer's own control — 28px, selector fill,
   primary glyph — so the row opens the way the composer above it does. */
.db-add {
  display: grid;
  place-items: center;
  flex: none;
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 999px;
  corner-shape: round;
  background: var(--dsw-specific-selector);
  color: var(--dsw-alias-label-primary);
  cursor: pointer;
}
.db-add:hover { background: var(--dsw-alias-interactive-bg-hover-solid, var(--dsw-alias-bg-overlay)); }
.db-controls { display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap; min-width: 0; }
.db-control {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  max-width: 300px;
  padding: 2px 7px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
  cursor: pointer;
  transition: border-color .16s ease;
}
.db-control.is-disabled { cursor: default; }
.db-control:hover { border-color: var(--dsw-alias-border-l3); }
.db-control:focus-within { border-color: var(--dsw-alias-state-business-primary); }
.db-control svg { flex: none; opacity: .8; }
.db-control-label { flex: none; color: var(--dsw-alias-label-tertiary); }
/* The value is a real button so the popup has one keyboard anchor; it is the
   trigger for the picker, never a native <select>. */
.db-control-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  max-width: 176px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 11.5px;
  outline: none;
  cursor: pointer;
}
.db-control.is-wide .db-control-btn { max-width: 236px; }
.db-control-btn:disabled { color: var(--dsw-alias-label-tertiary); cursor: default; }
.db-control-btn:disabled .db-control-caret { opacity: .4; }
.db-model-badge {
  flex: none;
  display: inline-flex;
  align-items: center;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 11px;
  line-height: 17px;
  font-weight: 500;
  white-space: nowrap;
}
.db-model-badge.is-neutral { background: var(--dsw-alias-bg-module-platform); color: var(--dsw-alias-label-secondary); }
.db-model-badge.is-info { background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 10%, transparent); color: var(--dsw-alias-state-business-primary); }
.db-model-badge.is-success { background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 10%, transparent); color: var(--dsw-alias-state-success-primary); }
.db-model-badge.is-warning { background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 12%, transparent); color: var(--dsw-alias-state-warn-primary); }
.db-control-value { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-control-caret { flex: none; color: var(--dsw-alias-label-tertiary); font-size: 9px; line-height: 1; }
/* Picker popup: fixed and portaled to <body>, because the composer's own box
   clips anything absolutely positioned past its edge. Its height is capped so
   one long catalog scrolls inside the card instead of running off screen. */
.db-popup {
  position: fixed;
  z-index: 60;
  display: flex;
  flex-direction: column;
  min-width: 240px;
  max-width: min(360px, calc(100vw - 24px));
  max-height: min(400px, calc(100vh - 24px));
  padding: 4px;
  overflow: hidden;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-1));
  box-shadow: var(--dsw-elevation-prominent, 0 8px 24px rgba(0, 0, 0, .16));
  backdrop-filter: var(--dsw-menu-backdrop-filter, blur(24px) saturate(150%));
  -webkit-backdrop-filter: var(--dsw-menu-backdrop-filter, blur(24px) saturate(150%));
  animation: db-popup-in .14s cubic-bezier(.2,.7,.3,1) both;
}
.db-popup.is-wide { width: min(380px, calc(100vw - 24px)); }
/* Pane switch inside the model pill's popup: the shell's segmented control, sized
   for the popup's tighter padding so it never competes with the list. */
.db-popup-seg { flex: none; padding: 2px 4px 5px; }
.db-popup-seg .db-seg button { padding: 2px 10px; font-size: 11px; }
@keyframes db-popup-in { from { opacity: 0; transform: translateY(4px) } to { opacity: 1; transform: none } }
.db-popup-search {
  display: flex;
  align-items: center;
  gap: 7px;
  flex: none;
  margin: 2px 2px 4px;
  padding: 4px 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-tertiary);
}
.db-popup-search:focus-within { border-color: var(--dsw-alias-state-business-primary); }
.db-popup-search input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12px;
}
.db-popup-search button {
  flex: none;
  padding: 0 2px;
  border: 0;
  background: none;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
}
.db-popup-list { min-height: 0; overflow: auto; overscroll-behavior: contain; }
.db-popup-group {
  padding: 6px 8px 3px;
  color: var(--dsw-alias-label-tertiary);
  font-size: 10.5px;
  font-weight: 500;
  letter-spacing: .02em;
}
.db-popup-empty { padding: 10px 8px; color: var(--dsw-alias-label-tertiary); font-size: 11.5px; text-align: center; }
.db-popup-row {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-height: 28px;
  padding: 4px 7px;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12.5px;
  text-align: left;
  cursor: pointer;
}
.db-popup-row:hover:not(:disabled), .db-popup-row:focus-visible, .db-popup-row.is-active { background: var(--dsw-alias-interactive-bg-hover); }
.db-popup-row:disabled { color: var(--dsw-alias-label-tertiary); cursor: default; }
.db-popup-check { flex: none; width: 12px; color: var(--dsw-alias-state-business-primary); font-size: 11px; }
.db-popup-main { display: flex; flex-direction: column; flex: 1; min-width: 0; gap: 1px; }
.db-popup-title { display: flex; align-items: center; gap: 4px; min-width: 0; }
.db-popup-title-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-popup-sub { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-tertiary); font-size: 11px; }
.db-popup-meta { flex: none; color: var(--dsw-alias-label-tertiary); font-size: 10.5px; }
.db-popup-hint { flex: none; padding: 4px 8px 2px; border-top: 1px solid var(--dsw-alias-border-l1); margin-top: 2px; color: var(--dsw-alias-label-tertiary); font-size: 10.5px; }
.db-modes { display: inline-flex; padding: 2px; border-radius: var(--dsw-radius-sm); background: var(--dsw-alias-bg-base); border: 1px solid var(--dsw-alias-border-l2); }
.db-mode {
  padding: 2px 9px;
  border: none;
  border-radius: var(--dsw-radius-xs, 3px);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 11.5px;
  cursor: pointer;
}
.db-mode.is-active { background: var(--dsw-alias-button-ghost-active-fill, var(--dsw-alias-bg-layer-1)); color: var(--dsw-alias-label-primary); }
.db-hint { flex: 1; min-width: 120px; color: var(--dsw-alias-label-tertiary); font-size: 11px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-hint.is-warn { color: var(--dsw-alias-state-warn-label, var(--dsw-alias-state-warn-primary)); }
.db-mention {
  position: absolute;
  left: 0;
  bottom: calc(100% + 6px);
  width: 320px;
  max-height: 320px;
  backdrop-filter: var(--dsw-menu-backdrop-filter, blur(24px) saturate(150%));
  -webkit-backdrop-filter: var(--dsw-menu-backdrop-filter, blur(24px) saturate(150%));
  overflow: auto;
  padding: 4px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-1));
  box-shadow: var(--dsw-elevation-prominent, 0 8px 24px rgba(0,0,0,.16));
  z-index: 30;
}
.db-mention-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 6px 8px;
  border: none;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.db-mention-item.is-active, .db-mention-item:hover { background: var(--dsw-alias-interactive-bg-hover); }
.db-mention-empty { padding: 10px; color: var(--dsw-alias-label-tertiary); font-size: 12px; }
.db-mention-foot { padding: 5px 8px 2px; color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary)); font-size: 10.5px; border-top: 1px solid var(--dsw-alias-border-l1); margin-top: 3px; }
.db-mention-crumb { position: sticky; top: -4px; z-index: 1; display: flex; align-items: center; gap: 5px; padding: 4px 8px; margin-bottom: 2px; border-bottom: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-1)); color: var(--dsw-alias-label-tertiary); font-size: 10.5px; }
.db-mention-up { display: inline-flex; align-items: center; justify-content: center; flex: none; padding: 0; border: 0; background: none; color: inherit; cursor: pointer; }
.db-mention-up:hover { color: var(--dsw-alias-label-primary); }
.db-mention-path { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.db-mention-section {
  padding: 5px 8px 3px;
  color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary));
  font-size: 10px;
  letter-spacing: .04em;
  text-transform: uppercase;
}
.db-mention-item.is-session { align-items: flex-start; }
.db-mention-main { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.db-mention-title { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-mention-sub { color: var(--dsw-alias-label-tertiary); font-size: 10.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-mention-meta { margin-left: auto; display: inline-flex; align-items: center; gap: 6px; color: var(--dsw-alias-label-tertiary); font-size: 10.5px; flex: none; }
.db-mention-ctx { color: var(--dsw-alias-label-secondary); }
.db-mention-glyph { display: inline-flex; align-items: center; justify-content: center; flex: none; width: 14px; color: var(--dsw-alias-label-tertiary); }
.db-mention-glyph.is-slash { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 13px; font-weight: 600; }
.db-mention-item.is-command .db-mention-title,
.db-mention-item.is-skill .db-mention-title { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11.5px; }
.db-mention-hint { max-width: 130px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 0 4px; border-radius: 3px; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-tertiary); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 10px; }
.db-mention-tag { flex: none; padding: 0 4px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 3px; color: var(--dsw-alias-label-tertiary); font-size: 9.5px; }
.db-picker {
  position: absolute;
  right: 0;
  bottom: calc(100% + 8px);
  width: 380px;
  max-height: 320px;
  backdrop-filter: var(--dsw-menu-backdrop-filter, blur(24px) saturate(150%));
  -webkit-backdrop-filter: var(--dsw-menu-backdrop-filter, blur(24px) saturate(150%));
  overflow: auto;
  padding: 4px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-1));
  box-shadow: var(--dsw-elevation-prominent, 0 8px 24px rgba(0,0,0,.16));
  z-index: 30;
}
.db-picker-target {
  display: flex;
  flex-direction: column;
  left: 0;
  right: auto;
  width: 420px;
  max-width: calc(100vw - 32px);
  max-height: 380px;
  padding: 0;
  overflow: hidden;
}
.db-picker-search {
  display: flex;
  align-items: center;
  gap: 7px;
  flex: none;
  margin: 6px 6px 4px;
  padding: 4px 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-tertiary);
}
.db-picker-search:focus-within { border-color: var(--dsw-alias-state-business-primary); }
.db-picker-search input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12px;
}
.db-picker-search button {
  flex: none;
  padding: 0 2px;
  border: 0;
  background: none;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
}
.db-picker-note {
  flex: none;
  padding: 0 10px 4px;
  color: var(--dsw-alias-label-tertiary);
  font-size: 10.5px;
}
.db-picker-list {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 0 4px 4px;
}
.db-picker-more {
  flex: none;
  margin: 0 6px 6px;
  padding: 5px 8px;
  border: 1px dashed var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11.5px;
  cursor: pointer;
}
.db-picker-more:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-target-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 320px;
  padding: 3px 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 11.5px;
  cursor: pointer;
}
.db-target-btn:hover { border-color: var(--dsw-alias-border-l3); }
/* Handoff rides the target row: a pill next to the workspace chip, sized and
   padded like it, so "which session this comes from" reads in one line. */
.db-handoff-wrap { position: relative; display: inline-flex; min-width: 0; max-width: 100%; }
.db-handoff-chip {
  display: inline-flex;
  align-items: center;
  min-width: 0;
  max-width: 300px;
  padding: 1px 4px 1px 8px;
  border: 1px solid transparent;
  border-radius: 999px;
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-secondary);
}
.db-handoff-chip:hover { color: var(--dsw-alias-label-primary); }
.db-handoff-chip.is-off { border: 1px dashed var(--dsw-alias-border-l2); background: transparent; color: var(--dsw-alias-label-tertiary); }
.db-handoff-chip.is-off:hover { border-color: var(--dsw-alias-border-l3); color: var(--dsw-alias-label-secondary); }
.db-handoff-chip.is-error { border-color: var(--dsw-alias-state-error-primary); color: var(--dsw-alias-state-error-primary); }
.db-handoff-chip.is-busy { opacity: .75; }
.db-handoff-chip svg { flex: none; }
.db-handoff-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  max-width: 260px;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.db-handoff-x {
  flex: none;
  padding: 0 2px 0 3px;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  font-size: 12px;
  line-height: 1;
  opacity: .55;
  cursor: pointer;
}
.db-handoff-x:hover { opacity: 1; color: var(--dsw-alias-state-error-primary); }
.db-handoff-act {
  display: inline-flex;
  align-items: center;
  flex: none;
  padding: 0 3px;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  opacity: .6;
  cursor: pointer;
}
.db-handoff-act:hover { opacity: 1; color: var(--dsw-alias-label-primary); }
.db-handoff-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-handoff-menu { left: 0; right: auto; width: 380px; max-height: 360px; }
.db-handoff-preview { width: min(720px, 100%); max-height: min(84vh, 760px); }
.db-handoff-preview-text {
  flex: 1;
  min-height: 320px;
  margin: 0;
  padding: 12px 16px;
  border: 0;
  outline: 0;
  resize: none;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-family: var(--dsw-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 12px;
  line-height: 1.6;
  white-space: pre-wrap;
}
.db-handoff-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  width: 100%;
  padding: 6px 8px;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.db-handoff-item:hover, .db-handoff-item.is-active { background: var(--dsw-alias-interactive-bg-hover); }
.db-handoff-item.is-active .db-mention-title { color: var(--dsw-alias-state-business-primary); }
.db-target-btn-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; }
.db-target-btn-meta { color: var(--dsw-alias-label-tertiary); font-size: 10.5px; flex: none; }
.db-caret { color: var(--dsw-alias-label-tertiary); font-size: 9px; flex: none; }
.db-badge.is-quiet { color: var(--dsw-alias-label-tertiary); border-color: var(--dsw-alias-border-l1); max-width: 200px; }
/* The prose a question was asked from: a plain surface, so it reads as the
   turn's own text rather than as part of the question card below it. */
.db-context {
  margin-top: 9px;
  padding: 7px 10px 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-base);
  min-width: 0;
}
.db-context-head { display: flex; align-items: center; gap: 6px; color: var(--dsw-alias-label-tertiary); font-size: 11px; }
.db-context-title { font-weight: 600; letter-spacing: .02em; }
.db-context-body { margin-top: 4px; min-width: 0; }
.db-context-body .db-report-body { margin-top: 0; font-size: 12.5px; }
.db-context-body .db-report-md > div { font-size: 12.5px; }
.db-pending {
  margin-top: 9px;
  padding: 9px 11px;
  border: 1px solid var(--dsw-alias-state-warn-secondary, var(--dsw-alias-border-l2));
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-state-warn-tertiary, var(--dsw-alias-bg-base));
}
.db-pending-head { display: flex; align-items: center; gap: 6px; color: var(--dsw-alias-state-warn-label, var(--dsw-alias-state-warn-primary)); font-size: 11.5px; font-weight: 600; }
.db-pending-head .db-spacer { flex: 1; }
.db-pending-count { font-weight: 500; color: var(--dsw-alias-label-tertiary); font-size: 10.5px; }
.db-pending-title { margin-top: 5px; font-size: 12.5px; color: var(--dsw-alias-label-primary); word-break: break-word; }
.db-pending-text { margin-top: 3px; font-size: 11.5px; color: var(--dsw-alias-label-secondary); white-space: pre-wrap; word-break: break-word; }
.db-pending-note { margin-top: 5px; font-size: 11px; color: var(--dsw-alias-label-tertiary); }
.db-pending-q + .db-pending-q { margin-top: 9px; }
.db-pending-detail {
  margin-top: 5px;
  max-height: 180px;
  overflow: auto;
  padding: 7px 9px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-secondary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11.5px;
  white-space: pre-wrap;
}
.db-pending-detail.is-clamped { max-height: 78px; overflow: hidden; }
.db-pending-actions { display: flex; align-items: center; gap: 6px; margin-top: 8px; flex-wrap: wrap; }
.db-pending.is-quiet { background: transparent; border-style: dashed; }
.db-q { margin-top: 4px; }
.db-q-head { display: flex; align-items: center; gap: 8px; min-height: 18px; }
.db-q-progress { color: var(--dsw-alias-label-secondary); font-size: 12px; font-weight: 500; white-space: nowrap; word-spacing: -2px; }
.db-q-header { color: var(--dsw-alias-label-tertiary); font-size: 11px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-q-question { margin-top: 4px; font-size: 13px; color: var(--dsw-alias-label-primary); white-space: pre-wrap; word-break: break-word; }
.db-q-detail {
  margin-top: 6px;
  max-height: 200px;
  overflow: auto;
  padding: 7px 9px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 1.55;
  white-space: pre-wrap;
}
.db-q-detail.is-clamped { max-height: 84px; overflow: hidden; }
.db-q-options { display: flex; flex-direction: column; gap: 1px; margin-top: 7px; }
.db-q-option {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  width: 100%;
  min-height: 40px;
  padding: 8px 10px 8px 8px;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 12.5px;
  text-align: left;
  cursor: pointer;
}
.db-q-option:hover { background: var(--dsw-alias-interactive-bg-hover); }
.db-q-option.is-active { background: var(--dsw-alias-interactive-bg-hover); }
.db-q-index {
  display: grid;
  place-items: center;
  flex: 0 0 20px;
  width: 20px;
  height: 20px;
  margin-top: 2px;
  border-radius: var(--dsw-radius-xs, 3px);
  background: var(--dsw-alias-bg-overlay, var(--dsw-alias-bg-base));
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  font-weight: 500;
}
.db-q-option.is-active .db-q-index { background: var(--dsw-alias-state-business-primary); color: #fff; }
.db-q-label { flex: 1; min-width: 0; word-break: break-word; }
.db-q-desc { display: block; margin-top: 2px; color: var(--dsw-alias-label-tertiary); font-size: 11.5px; white-space: pre-wrap; }
.db-q-custom {
  width: 100%;
  box-sizing: border-box;
  margin-top: 7px;
  padding: var(--db-input-inset-y, 7px) var(--db-input-inset-x, 10px);
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-base);
  color: inherit;
  font: inherit;
  font-size: 12.5px;
  line-height: 1.55;
  outline: none;
}
.db-q-custom:focus { border-color: var(--dsw-alias-state-business-primary); }
.db-q-pager { display: flex; align-items: center; gap: 6px; margin-top: 9px; }
/* Quoted excerpts travel above the box they belong to: the chip is the shell's
   own, so a quote made on a card is removed the same way it is inside a Session. */
/* The pill is fixed to the viewport and portaled to <body>: a card clips its own
   box, so an in-flow button would be cut at the card edge. */
.db-quote-pill-wrap { position: fixed; z-index: 60; display: inline-flex; pointer-events: auto; }
.db-quote-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 11.5px;
  line-height: 1.2;
  white-space: nowrap;
  cursor: pointer;
  box-shadow: var(--dsw-elevation-prominent, 0 8px 24px rgba(0, 0, 0, .18));
}
.db-quote-pill:hover { border-color: var(--dsw-alias-state-business-primary); background: var(--dsw-alias-interactive-bg-hover); }
.db-quote-pill:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; }
.db-attach-rail { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 6px; }
.db-attach {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 240px;
  padding: 3px 6px 3px 4px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
}
.db-attach-thumb { width: 24px; height: 24px; object-fit: cover; border-radius: var(--dsw-radius-xs, 3px); flex: none; }
/* The thumbnail is the button that opens the full-screen viewer. */
.db-attach-open {
  display: grid;
  place-items: center;
  flex: none;
  padding: 0;
  border: 0;
  border-radius: var(--dsw-radius-xs, 3px);
  background: none;
  cursor: zoom-in;
}
.db-attach-open:hover .db-attach-thumb { outline: 1px solid var(--dsw-alias-state-business-primary); }
.db-attach-open:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; }
/* Full-screen image viewer for a draft's screenshot. */
.db-lightbox {
  position: fixed;
  inset: 0;
  z-index: 90;
  display: grid;
  place-items: center;
  padding: 40px;
  background: rgba(0, 0, 0, .78);
  backdrop-filter: blur(2px);
  animation: db-mask-in .16s ease both;
  cursor: zoom-out;
}
.db-lightbox-body {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  max-width: 100%;
  max-height: 100%;
  margin: 0;
  cursor: default;
}
.db-lightbox img {
  display: block;
  max-width: min(96vw, 1600px);
  max-height: calc(100vh - 130px);
  border-radius: var(--dsw-radius-md);
  box-shadow: 0 24px 64px rgba(0, 0, 0, .45);
  background: var(--dsw-alias-bg-base);
  object-fit: contain;
}
.db-lightbox-caption {
  max-width: min(96vw, 900px);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: rgba(255, 255, 255, .82);
  font-size: 12px;
}
.db-lightbox-close {
  position: absolute;
  top: 18px;
  right: 20px;
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 1px solid rgba(255, 255, 255, .28);
  border-radius: 50%;
  background: rgba(0, 0, 0, .35);
  color: #fff;
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
}
.db-lightbox-close:hover { background: rgba(0, 0, 0, .6); }
.db-lightbox-close:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
.db-attach-glyph { flex: none; opacity: .7; margin: 0 2px; }
.db-attach-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-attach-size { color: var(--dsw-alias-label-tertiary); font-size: 10.5px; flex: none; }
.db-attach-remove {
  flex: none;
  padding: 0 2px;
  border: none;
  background: none;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
}
.db-attach-remove:hover { color: var(--dsw-alias-state-error-primary); }
.db-attach-btn { padding: 4px 7px; }
.db-attach-summary { display: flex; align-items: center; gap: 6px; margin-top: 7px; flex-wrap: wrap; font-size: 11px; color: var(--dsw-alias-label-tertiary); }
.db-attach-label { flex: none; }
.db-attach-summary .db-attach-name { max-width: 160px; }
.db-attach-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 180px;
  padding: 1px 6px;
  border: 1px solid transparent;
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11px;
  cursor: default;
}
.db-attach-chip.is-image { cursor: zoom-in; }
.db-attach-chip:hover { border-color: var(--dsw-alias-border-l2); background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-attach-chip .db-attach-name { max-width: 140px; }
.db-preview {
  position: fixed;
  z-index: 70;
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-width: 340px;
  padding: 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-layer-1);
  box-shadow: var(--dsw-elevation-prominent, 0 10px 30px rgba(0, 0, 0, .2));
  pointer-events: none;
  animation: db-preview-in .14s ease both;
}
@keyframes db-preview-in { from { opacity: 0; transform: translateY(3px) } to { opacity: 1; transform: none } }
.db-preview.is-above { translate: 0 -100%; }
.db-preview img {
  display: block;
  max-width: 324px;
  max-height: 220px;
  border-radius: var(--dsw-radius-xs, 3px);
  object-fit: contain;
  background: var(--dsw-alias-bg-base);
}
.db-preview-meta { display: flex; align-items: center; gap: 6px; color: var(--dsw-alias-label-tertiary); font-size: 11px; }
.db-preview.is-empty { max-width: 260px; gap: 5px; padding: 9px 11px; }
.db-preview-note { color: var(--dsw-alias-label-tertiary); font-size: 11px; line-height: 1.55; }
.db-preview-meta .db-preview-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-secondary); }
.db-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  color: var(--dsw-alias-label-tertiary);
  text-align: center;
  padding: 40px 20px;
}
.db-empty strong { color: var(--dsw-alias-label-secondary); font-size: 14px; font-weight: 600; }
.db-empty.is-inline { padding: 22px 0; gap: 2px; font-size: 12px; }
/* Live counts in the task header: a status dot and its number per bucket, so the
   header answers "is anything running" without a second panel. */
.db-tally { display: inline-flex; align-items: center; gap: 9px; flex: none; }
.db-tally-item { display: inline-flex; align-items: center; gap: 4px; color: var(--dsw-alias-label-secondary); font-size: 11px; font-variant-numeric: tabular-nums; }
.db-tally-value { line-height: 1; }
.db-settings {
  position: absolute;
  top: 58px;
  right: 28px;
  width: 396px;
  max-height: calc(100% - 88px);
  overflow: auto;
  padding: 0;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-lg);
  background: var(--dsw-alias-bg-layer-1);
  box-shadow: var(--dsw-elevation-prominent, 0 10px 30px rgba(0,0,0,.18));
  z-index: 40;
  animation: db-settings-in .18s cubic-bezier(.2,.7,.3,1) both;
}
@keyframes db-settings-in {
  from { opacity: 0; transform: translateY(-6px) scale(.99) }
  to { opacity: 1; transform: none }
}
.db-field-note { align-items: flex-start; flex-direction: column; gap: 2px; }
.db-field-note .db-field-hint { color: var(--dsw-alias-label-tertiary); font-size: 10.5px; line-height: 1.5; }
/* Settings dropdown: the board's own trigger and list, never the OS select. */
.db-select {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 4px 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 11.5px;
  text-align: left;
  cursor: pointer;
}
.db-select:hover { border-color: var(--dsw-alias-border-l3); }
.db-select.is-open { border-color: var(--dsw-alias-state-business-primary); }
.db-select-label { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-select-caret { flex: none; color: var(--dsw-alias-label-tertiary); font-size: 9px; }
.db-select-menu {
  position: fixed;
  z-index: 95;
  display: flex;
  flex-direction: column;
  max-height: 320px;
  overflow: auto;
  padding: 4px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md, 8px);
  background: var(--dsw-alias-bg-layer-1);
  box-shadow: var(--dsw-elevation-prominent, 0 18px 48px rgba(0, 0, 0, 0.28));
}
.db-select-option {
  padding: 5px 8px;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11.5px;
  text-align: left;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;
}
.db-select-option:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-select-option.is-active { color: var(--dsw-alias-label-primary); background: var(--dsw-alias-state-business-tertiary); }
.db-select-option:disabled { opacity: .4; cursor: default; }
.db-opener-app { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.db-opener-app > .db-btn { align-self: flex-start; }
.db-opener-more { border-top: 1px solid var(--dsw-alias-border-l1); padding-top: 8px; }
.db-opener-more > summary {
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  cursor: pointer;
  list-style: none;
}
.db-opener-more > summary::-webkit-details-marker { display: none; }
.db-opener-more > summary::before { content: '▸ '; color: var(--dsw-alias-label-tertiary); }
.db-opener-more[open] > summary::before { content: '▾ '; }
.db-opener-more[open] > .db-opener { margin-top: 10px; }
.db-opener-apps {
  display: flex;
  flex-direction: column;
  max-height: 148px;
  overflow: auto;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-layer-1);
}
.db-opener-app-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11.5px;
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
}
.db-opener-app-row:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-opener-app-row.is-active { background: var(--dsw-alias-state-business-tertiary); color: var(--dsw-alias-label-primary); }
.db-opener-app-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.db-opener-app-tag { margin-left: auto; font-size: 10px; color: var(--dsw-alias-label-tertiary); }
.db-opener-empty { padding: 6px 8px; font-size: 10.5px; color: var(--dsw-alias-label-tertiary); }
.db-settings-head {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 13px 14px 11px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
}
.db-settings-icon {
  display: grid;
  place-items: center;
  flex: none;
  width: 28px;
  height: 28px;
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-secondary);
}
.db-settings-titles { display: flex; flex-direction: column; min-width: 0; }
.db-settings-titles strong { font-size: 13px; font-weight: 500; }
.db-settings-titles span { color: var(--dsw-alias-label-tertiary); font-size: 11px; }
.db-settings-close {
  flex: none;
  width: 24px;
  height: 24px;
  margin-left: auto;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 15px;
  line-height: 1;
  cursor: pointer;
}
.db-settings-close:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-settings-body { display: flex; flex-direction: column; gap: 13px; padding: 13px 14px 14px; }
.db-settings-note { color: var(--dsw-alias-label-tertiary); font-size: 10.5px; line-height: 1.5; }
.db-field { display: flex; flex-direction: column; gap: 6px; }
.db-field-label { color: var(--dsw-alias-label-secondary); font-size: 11.5px; font-weight: 500; }
.db-field-label small { margin-left: 5px; color: var(--dsw-alias-label-tertiary); font-size: 10.5px; font-weight: 400; }
.db-field input[type=number], .db-field select, .db-field textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 5px 9px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12px;
  line-height: 1.6;
  outline: none;
  transition: border-color .16s ease, box-shadow .16s ease;
}
.db-field select { cursor: pointer; }
.db-field input[type=number]:hover, .db-field select:hover, .db-field textarea:hover { border-color: var(--dsw-alias-border-l3); }
.db-field input[type=number]:focus, .db-field select:focus, .db-field textarea:focus {
  border-color: var(--dsw-alias-state-business-primary);
  box-shadow: 0 0 0 3px var(--dsw-alias-state-business-tertiary, transparent);
}
.db-field textarea {
  min-height: 108px;
  resize: vertical;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11.5px;
  line-height: 1.65;
}
.db-seg {
  display: inline-flex;
  gap: 2px;
  padding: 2px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: var(--dsw-alias-bg-base);
  align-self: flex-start;
}
.db-seg button {
  padding: 3px 13px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 11.5px;
  cursor: pointer;
  transition: background .16s ease, color .16s ease;
}
.db-seg button:hover { color: var(--dsw-alias-label-primary); }
.db-seg button.is-active { background: var(--dsw-alias-state-business-primary); color: #fff; }
.db-settings-foot {
  position: sticky;
  bottom: 0;
  display: flex;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 14px 12px;
  border-top: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
}
.db-icon { display: inline-flex; align-items: center; justify-content: center; position: relative; }
.db-icon-dot {
  position: absolute;
  top: 1px;
  right: 1px;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--dsw-alias-state-business-primary);
  box-shadow: 0 0 0 2px var(--dsw-alias-bg-base);
}
.db-modal-mask {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: grid;
  place-items: center;
  padding: 32px;
  background: var(--dsw-alias-bg-mask-3, rgba(0, 0, 0, 0.42));
  animation: db-mask-in .18s ease both;
}
.db-modal-mask.is-closing { animation: db-mask-out .16s ease both; }
.db-modal {
  display: flex;
  flex-direction: column;
  width: min(860px, 100%);
  max-height: min(78vh, 720px);
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-lg);
  background: var(--dsw-alias-bg-layer-1);
  box-shadow: var(--dsw-elevation-prominent, 0 18px 48px rgba(0, 0, 0, 0.28));
  overflow: hidden;
  animation: db-dialog-in .2s cubic-bezier(.2,.7,.3,1) both;
}
.db-modal-mask.is-closing .db-modal { animation: db-dialog-out .16s ease both; }
.db-modal-head { display: flex; align-items: center; gap: 10px; padding: 14px 16px 10px; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.db-modal-icon {
  display: grid;
  place-items: center;
  flex: none;
  width: 30px;
  height: 30px;
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-state-warn-tertiary);
  color: var(--dsw-alias-state-warn-primary);
}
.db-modal-titles { display: flex; flex-direction: column; min-width: 0; }
.db-modal-titles strong { font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.db-modal-titles span {
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.db-modal-close {
  flex: none;
  width: 24px;
  height: 24px;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
}
.db-modal-close:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.db-modal-search {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 10px 16px 0;
  padding: 5px 9px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-tertiary);
}
.db-modal-search:focus-within { border-color: var(--dsw-alias-state-business-primary); }
.db-modal-search input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--dsw-alias-label-primary); font: inherit; font-size: 12.5px; }
.db-modal-search button { border: 0; background: none; color: var(--dsw-alias-label-tertiary); font: inherit; font-size: 14px; line-height: 1; padding: 0 2px; cursor: pointer; }
.db-modal-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(196px, 1fr));
  gap: 8px;
  min-height: 120px;
  padding: 12px 16px;
  overflow: auto;
}
.db-modal-empty { grid-column: 1 / -1; padding: 40px 0; text-align: center; color: var(--dsw-alias-label-tertiary); font-size: 12px; }
.db-thumb {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-base);
  color: inherit;
  transition: border-color .15s ease, transform .15s ease, box-shadow .15s ease;
}
.db-thumb:hover { border-color: var(--dsw-alias-state-business-primary); transform: translateY(-1px); box-shadow: var(--dsw-elevation-soft); }
.db-thumb-open {
  display: flex;
  flex-direction: column;
  gap: 5px;
  flex: 1;
  min-width: 0;
  padding: 9px 11px;
  border: 0;
  border-radius: inherit;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.db-thumb-open:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: -2px; }
.db-thumb-restore {
  position: absolute;
  top: 6px;
  right: 6px;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 10.5px;
  line-height: 16px;
  cursor: pointer;
  transition: border-color .15s ease, background .15s ease, color .15s ease;
}
.db-thumb-restore:hover {
  border-color: var(--dsw-alias-state-business-primary);
  background: var(--dsw-alias-state-business-tertiary);
  color: var(--dsw-alias-state-business-primary);
}
.db-thumb-top { padding-right: 56px; display: flex; align-items: center; gap: 6px; color: var(--dsw-alias-label-tertiary); font-size: 10.5px; }
.db-thumb-title { font-size: 12.5px; font-weight: 500; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; word-break: break-word; }
.db-thumb-snippet { color: var(--dsw-alias-label-tertiary); font-size: 11px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; word-break: break-word; }
.db-modal-foot { display: flex; align-items: center; gap: 8px; padding: 8px 16px; border-top: 1px solid var(--dsw-alias-border-l1); color: var(--dsw-alias-label-tertiary); font-size: 11px; }
@keyframes db-mask-in { from { opacity: 0 } to { opacity: 1 } }
@keyframes db-mask-out { from { opacity: 1 } to { opacity: 0 } }
@keyframes db-dialog-in { from { opacity: 0; transform: translateY(10px) scale(.985) } to { opacity: 1; transform: none } }
@keyframes db-dialog-out { from { opacity: 1; transform: none } to { opacity: 0; transform: translateY(6px) scale(.99) } }
@media (max-width: 1180px) {
  .db-zone-note { display: none; }
}
/* A narrow panel keeps the control as an icon: the label is what takes the room
   the search box needs. Below the last breakpoint even the icon gives way. */
@media (max-width: 700px) {
  .db-fold-all-label { display: none; }
  .db-fold-all { padding: 2px 5px; }
}
@media (max-width: 540px) {
  .db-zone-lead { display: none; }
}
@media (max-width: 860px) {
  .db-zone, .db-folders { padding-left: 16px; padding-right: 16px; }
  .db-head, .db-feed, .db-composer, .db-feedzone > .db-zone-head { padding-left: 16px; padding-right: 16px; }
  .db-search { width: 132px; }
  .db-tally { display: none; }
  .db-settings { right: 16px; width: calc(100% - 32px); }
  .db-modal-mask { padding: 12px; }
  .db-modal { max-height: 86vh; }
  .db-modal-grid { grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); }
}
/* -- todo view --------------------------------------------------------------- */
/* Two top-level views share one underline tab strip below the board header. */
.db-viewtabs { display: flex; align-items: center; gap: 18px; flex: none; padding: 0 28px; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.db-viewtab {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 1px 8px;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
.db-viewtab:hover { color: var(--dsw-alias-label-primary); }
.db-viewtab.is-active { color: var(--dsw-alias-label-primary); font-weight: 600; }
.db-viewtab.is-active::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: -1px;
  height: 2px;
  border-radius: 2px;
  background: var(--dsw-alias-state-business-primary);
}
.db-viewtab:focus-visible, .db-todo-filter:focus-visible, .db-todo-card button:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 2px; }
.db-viewtab-count {
  min-width: 16px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-secondary);
  font-size: 10.5px;
  line-height: 16px;
  text-align: center;
  font-variant-numeric: tabular-nums;
  font-weight: 400;
}
.db-dispatch-pane { display: flex; flex: 1 1 auto; flex-direction: column; min-width: 0; min-height: 0; }
.db-dispatch-pane[hidden] { display: none; }
.db-todo-view { position: relative; display: flex; flex: 1 1 auto; flex-direction: column; min-width: 0; min-height: 0; border-top: 1px solid var(--dsw-alias-border-l1); }
.db-todo-toolbar { display: flex; align-items: center; flex: none; gap: 8px; padding: 12px 28px 8px; }
.db-todo-heading { display: inline-flex; align-items: center; gap: 8px; min-width: 0; }
.db-todo-heading-title { margin: 0; font-size: 13px; font-weight: 600; }
.db-todo-filters { display: flex; flex: none; flex-wrap: wrap; gap: 4px; padding: 0 28px 10px; }
.db-todo-filter {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 9px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  font: inherit;
  font-size: 11.5px;
  cursor: pointer;
}
.db-todo-filter:hover { color: var(--dsw-alias-label-primary); border-color: var(--dsw-alias-border-l3); }
.db-todo-filter.is-active { border-color: var(--dsw-alias-state-business-primary); background: var(--dsw-alias-state-business-tertiary, var(--dsw-alias-interactive-bg-hover)); color: var(--dsw-alias-state-business-primary); }
.db-todo-filter-count { font-size: 10.5px; opacity: .78; font-variant-numeric: tabular-nums; }
.db-todo-unavailable {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  flex: none;
  margin: 0 28px 10px;
  padding: 8px 11px;
  border: 1px solid var(--dsw-alias-state-error-primary);
  border-radius: var(--dsw-radius-md);
  color: var(--dsw-alias-state-error-primary);
  font-size: 12px;
  line-height: 1.5;
}
.db-todo-unavailable span { min-width: 0; overflow-wrap: anywhere; }
.db-todo-scroll { display: flex; flex: 1 1 auto; flex-direction: column; gap: 12px; min-height: 0; overflow: auto; padding: 2px 28px 24px; }
.db-todo-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-layer-1);
}
.db-todo-card.is-done, .db-todo-card.is-dropped { opacity: .76; }
.db-todo-card-head { display: flex; align-items: flex-start; gap: 12px; min-width: 0; }
.db-todo-card-titles { display: flex; flex: 1 1 auto; flex-direction: column; gap: 5px; min-width: 0; }
.db-todo-card-title { margin: 0; font-size: 14px; font-weight: 600; line-height: 1.4; overflow-wrap: anywhere; }
.db-todo-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 8px; min-width: 0; color: var(--dsw-alias-label-tertiary); font-size: 11px; }
.db-todo-meta-item { white-space: nowrap; }
.db-todo-workspace { color: var(--dsw-alias-label-secondary); }
.db-todo-workspace.is-not-ready { color: var(--dsw-alias-state-warn-primary); font-weight: 600; }
.db-todo-state {
  display: inline-flex;
  align-items: center;
  padding: 0 6px;
  border: 1px solid currentColor;
  border-radius: 999px;
  font-size: 10.5px;
  line-height: 17px;
  white-space: nowrap;
}
.db-todo-state.is-running { color: var(--dsw-alias-state-business-primary); }
.db-todo-state.is-waiting { color: var(--dsw-alias-state-warn-primary); }
.db-todo-state.is-failed { color: var(--dsw-alias-state-error-primary); }
.db-todo-state.is-implemented, .db-todo-state.is-done { color: var(--dsw-alias-state-success-primary); }
.db-todo-state.is-dropped, .db-todo-state.is-cancelled, .db-todo-state.is-idle { color: var(--dsw-alias-label-tertiary); }
.db-todo-card-actions { display: flex; flex: 0 0 auto; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 4px; max-width: 60%; }
.db-todo-blocked { color: var(--dsw-alias-state-warn-primary); font-size: 11.5px; line-height: 1.5; }
.db-todo-action-error { color: var(--dsw-alias-state-error-primary); font-size: 12px; line-height: 1.5; overflow-wrap: anywhere; }
.db-todo-goal {
  margin: 0;
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.db-todo-policy { display: flex; flex-wrap: wrap; gap: 4px 12px; padding: 5px 8px; border-radius: var(--dsw-radius-sm); background: var(--dsw-alias-bg-overlay); color: var(--dsw-alias-label-secondary); font-size: 11px; font-variant-numeric: tabular-nums; }
.db-todo-policy-item { white-space: nowrap; }
.db-todo-brief > summary, .db-todo-report > summary { cursor: pointer; color: var(--dsw-alias-label-secondary); font-size: 11.5px; }
.db-todo-brief > summary:hover, .db-todo-report > summary:hover { color: var(--dsw-alias-label-primary); }
.db-todo-brief > summary:focus-visible, .db-todo-report > summary:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 2px; }
.db-todo-brief-list { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 4px 10px; margin: 8px 0 0; font-size: 12px; line-height: 1.55; }
.db-todo-brief-list dt { color: var(--dsw-alias-label-tertiary); }
.db-todo-brief-list dd { min-width: 0; margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
.db-todo-runs { display: flex; flex-direction: column; gap: 6px; padding-top: 8px; border-top: 1px dashed var(--dsw-alias-border-l1); }
.db-todo-runs-title { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 11.5px; font-weight: 600; }
.db-todo-run { display: flex; flex-direction: column; gap: 4px; padding: 6px 8px; border: 1px solid var(--dsw-alias-border-l1); border-radius: var(--dsw-radius-sm); }
.db-todo-run-head { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 8px; font-size: 11px; }
.db-todo-run-state { font-weight: 600; }
.db-todo-run-state.is-queued, .db-todo-run-state.is-running { color: var(--dsw-alias-state-business-primary); }
.db-todo-run-state.is-needs-input { color: var(--dsw-alias-state-warn-primary); }
.db-todo-run-state.is-succeeded { color: var(--dsw-alias-state-success-primary); }
.db-todo-run-state.is-failed { color: var(--dsw-alias-state-error-primary); }
.db-todo-run-state.is-cancelled { color: var(--dsw-alias-label-tertiary); }
.db-todo-run-meta { color: var(--dsw-alias-label-tertiary); white-space: nowrap; }
.db-todo-run-failure { color: var(--dsw-alias-state-error-primary); font-size: 12px; line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere; }
.db-todo-run-noreport { color: var(--dsw-alias-label-tertiary); font-size: 11px; }
.db-todo-run-retry { color: var(--dsw-alias-state-warn-primary); font-size: 11.5px; }
.db-todo-steps > summary { cursor: pointer; color: var(--dsw-alias-label-secondary); font-size: 11.5px; }
.db-todo-steps > summary:hover { color: var(--dsw-alias-label-primary); }
.db-todo-steps-list { margin: 4px 0 0; padding-left: 18px; color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 1.55; }
.db-todo-steps-list li { margin: 0 0 3px; overflow-wrap: anywhere; white-space: pre-wrap; }
.db-todo-steps-list code { color: var(--dsw-alias-label-primary); font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11px; }
.db-todo-steps-note { margin-top: 3px; color: var(--dsw-alias-label-tertiary); font-size: 11px; }
.db-todo-schedule {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 8px;
  padding: 5px 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-sm);
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
}
.db-todo-schedule-label { font-weight: 600; }
.db-todo-schedule.is-armed .db-todo-schedule-label { color: var(--dsw-alias-state-business-primary); }
.db-todo-schedule.is-blocked .db-todo-schedule-label { color: var(--dsw-alias-state-warn-primary); }
.db-todo-schedule.is-missed .db-todo-schedule-label { color: var(--dsw-alias-state-error-primary); }
.db-todo-schedule.is-cancelled .db-todo-schedule-label { color: var(--dsw-alias-label-tertiary); }
.db-todo-schedule-at { color: var(--dsw-alias-label-primary); font-variant-numeric: tabular-nums; }
.db-todo-schedule-note { color: var(--dsw-alias-label-tertiary); }
.db-todo-schedule-reason { color: var(--dsw-alias-state-warn-primary); }
.db-todo-auto-busy { color: var(--dsw-alias-label-tertiary); font-size: 11.5px; line-height: 1.5; }
.db-todo-auto { display: flex; flex-direction: column; gap: 8px; padding-top: 10px; border-top: 1px dashed var(--dsw-alias-border-l1); }
.db-todo-auto-title { color: var(--dsw-alias-label-secondary); font-size: 12px; font-weight: 600; }
.db-todo-auto-unavailable { color: var(--dsw-alias-state-warn-primary); font-size: 11.5px; line-height: 1.5; }
.db-todo-report-body { max-height: 240px; margin: 6px 0 0; overflow: auto; padding: 8px 10px; border: 1px solid var(--dsw-alias-border-l1); border-radius: var(--dsw-radius-sm); background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11.5px; line-height: 1.65; white-space: pre-wrap; overflow-wrap: anywhere; }
.db-todo-toast { bottom: 12px; }
.db-todo-form { display: flex; flex-direction: column; gap: 12px; }
.db-todo-form-row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; align-items: start; }
.db-todo-form label.db-field { min-width: 0; }
/* Todo selects reuse the panel's ControlPicker + portaled db-popup. In a form
   they take the field's full width and match the text inputs' height and focus
   treatment, while the list itself keeps the one picker vocabulary. */
.db-todo-form .db-control {
  display: flex;
  width: 100%;
  max-width: none;
  height: 32px;
  box-sizing: border-box;
  gap: 6px;
  padding: 0 9px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  transition: border-color .16s ease, box-shadow .16s ease;
}
.db-todo-form .db-control:hover { border-color: var(--dsw-alias-border-l3); }
.db-todo-form .db-control:focus-within {
  border-color: var(--dsw-alias-state-business-primary);
  box-shadow: 0 0 0 3px var(--dsw-alias-state-business-tertiary, transparent);
}
.db-todo-form .db-control > svg { flex: none; opacity: .72; }
.db-todo-form .db-control .db-control-btn {
  flex: 1 1 auto;
  max-width: none;
  min-width: 0;
  gap: 5px;
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  line-height: 1.6;
  text-align: left;
}
.db-todo-form .db-control .db-control-btn .db-control-value { flex: 1 1 auto; text-align: left; }
.db-todo-form .db-control .db-control-btn .db-control-caret { margin-left: auto; }
.db-todo-form textarea { min-height: 74px; font-family: inherit; font-size: 12px; line-height: 1.6; }
.db-todo-form select, .db-todo-form .db-text-input { font-size: 12px; }
.db-todo-check { display: flex; align-items: center; gap: 6px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.6; cursor: pointer; }
.db-todo-check input { flex: none; }
.db-todo-form-note { margin: 0; color: var(--dsw-alias-label-tertiary); font-size: 11px; line-height: 1.5; }
/* A pending todo rides above the composer like the workspace chip: one line, removable. */
.db-todo-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  margin-bottom: 4px;
  padding: 1px 4px 1px 8px;
  border-radius: 999px;
  background: var(--dsw-alias-state-business-tertiary, var(--dsw-alias-interactive-bg-hover));
  color: var(--dsw-alias-state-business-primary);
  font-size: 11.5px;
}
.db-todo-link-label { flex: none; opacity: .72; }
.db-todo-link-title { min-width: 0; max-width: 280px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; }
.db-todo-link button { flex: none; padding: 0 2px; border: 0; background: none; color: inherit; font: inherit; font-size: 12px; line-height: 1.1; opacity: .55; cursor: pointer; }
.db-todo-link button:hover { opacity: 1; }
@media (max-width: 860px) {
  .db-viewtabs { padding-left: 16px; padding-right: 16px; }
  .db-todo-toolbar, .db-todo-filters { padding-left: 16px; padding-right: 16px; }
  .db-todo-unavailable { margin-left: 16px; margin-right: 16px; }
  .db-todo-scroll { padding-left: 16px; padding-right: 16px; }
}
@media (max-width: 720px) {
  .db-todo-card-head { flex-direction: column; gap: 8px; }
  .db-todo-card-actions { justify-content: flex-start; max-width: 100%; }
  .db-todo-form-row { grid-template-columns: minmax(0, 1fr); }
}


/* The container: hidden until the panel reports a rectangle or the float is on. */
.dbb-frame {
  position: fixed;
  display: none;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 10px;
  background: var(--dsw-alias-bg-base);
  box-shadow: 0 18px 48px rgba(0, 0, 0, .28);
  overflow: hidden;
  color: var(--dsw-alias-label-primary);
  font-size: 12.5px;
  line-height: 1.5;
}
.dbb-frame.is-visible { display: flex; }
.dbb-chrome { position: relative; z-index: 2; flex: none; display: flex; flex-direction: column; background: var(--dsw-alias-bg-layer-1); border-bottom: 1px solid var(--dsw-alias-border-l1); }
.dbb-stage { position: relative; z-index: 1; flex: 1 1 auto; min-height: 0; min-width: 0; }
.dbb-pages { position: absolute; inset: 0; background: #fff; }
/* Handles and other frame-level chrome sit above the guest surface. */
.dbb-overlay { position: absolute; inset: 0; z-index: 3; pointer-events: none; }
.dbb-overlay > * { pointer-events: auto; }
.dbb-page { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; display: flex; background: #fff; }

/* Tab strip */
.dbb-tabs { display: flex; align-items: center; gap: 2px; height: 32px; padding: 0 4px 0 6px; min-width: 0; }
.dbb-tab {
  display: flex; align-items: center; gap: 4px; flex: 0 1 auto; min-width: 0; max-width: 176px;
  height: 24px; padding: 0 4px 0 8px; border: 0; border-radius: 6px; background: transparent;
  color: var(--dsw-alias-label-secondary); font: inherit; cursor: pointer;
}
.dbb-tab:hover { background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); }
.dbb-tab.is-active { background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); box-shadow: inset 0 0 0 1px var(--dsw-alias-border-l1); }
.dbb-tab-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; }
.dbb-tab-close {
  flex: none; width: 16px; height: 16px; display: grid; place-items: center; padding: 0;
  border: 0; border-radius: 4px; background: transparent; color: inherit; cursor: pointer;
  opacity: 0; font: inherit; line-height: 1;
}
.dbb-tab:hover .dbb-tab-close, .dbb-tab.is-active .dbb-tab-close { opacity: .7; }
.dbb-tab-close:hover { background: var(--dsw-alias-bg-layer-1); opacity: 1; }
.dbb-tab-add {
  flex: none; width: 22px; height: 22px; display: grid; place-items: center; padding: 0;
  border: 0; border-radius: 6px; background: transparent; color: var(--dsw-alias-label-secondary);
  font: inherit; font-size: 15px; line-height: 1; cursor: pointer;
}
.dbb-tab-add:hover { background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); }
.dbb-drag { flex: 1 1 auto; min-width: 24px; height: 100%; cursor: grab; }
.dbb-drag:active { cursor: grabbing; }
.dbb-top { display: flex; align-items: center; gap: 2px; flex: none; }

/* Navigation row */
.dbb-nav { display: flex; align-items: center; gap: 3px; padding: 0 6px 6px; min-width: 0; }
.dbb-ico {
  flex: none; width: 26px; height: 26px; display: grid; place-items: center; padding: 0;
  border: 0; border-radius: 6px; background: transparent; color: var(--dsw-alias-label-secondary);
  cursor: pointer; font: inherit;
}
.dbb-ico:hover:not(:disabled) { background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); }
.dbb-ico:disabled { opacity: .35; cursor: default; }
.dbb-ico.is-on { background: var(--dsw-alias-state-business-tertiary, var(--dsw-alias-bg-base)); color: var(--dsw-alias-state-business-primary); }
.dbb-address-wrap { position: relative; flex: 1 1 auto; min-width: 0; display: flex; }
.dbb-address-form { flex: 1 1 auto; min-width: 0; display: flex; }
.dbb-address {
  flex: 1 1 auto; min-width: 0; height: 26px; padding: 0 9px; border-radius: 6px;
  border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary); font: inherit; font-size: 12px; outline: none;
}
.dbb-address:focus { border-color: var(--dsw-alias-state-business-primary); }
.dbb-address::placeholder { color: var(--dsw-alias-label-tertiary); }
.dbb-zoom { flex: none; min-width: 40px; height: 26px; padding: 0 4px; border: 0; border-radius: 6px; background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 11px; cursor: pointer; }
.dbb-zoom:hover { background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); }
.dbb-sep { flex: none; width: 1px; height: 16px; margin: 0 2px; background: var(--dsw-alias-border-l1); }

/* Find row */
.dbb-find { display: flex; align-items: center; gap: 4px; padding: 0 6px 6px; }
.dbb-find-input { flex: 1 1 auto; min-width: 0; height: 24px; padding: 0 8px; border-radius: 6px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font: inherit; font-size: 12px; outline: none; }
.dbb-find-count { flex: none; min-width: 42px; text-align: center; color: var(--dsw-alias-label-tertiary); font-size: 11px; font-variant-numeric: tabular-nums; }

/* Status line */
/* Notices float over the page from the top edge instead of taking a row in the
   toolbar, so saying something never moves the page being worked on. */
.dbb-toast-host {
  position: absolute; inset: 0; z-index: 2;
  display: flex; flex-direction: column; align-items: center; gap: 6px;
  padding: 8px; pointer-events: none;
}
.dbb-toast-host > * { pointer-events: auto; }
.dbb-toast {
  display: flex; align-items: center; flex-wrap: wrap; gap: 6px 8px;
  max-width: min(560px, calc(100% - 16px));
  padding: 6px 8px 6px 12px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: var(--dsw-alias-toast-bg, var(--dsw-alias-bg-layer-1));
  color: var(--dsw-alias-toast-label, var(--dsw-alias-label-primary));
  box-shadow: var(--dsw-elevation-prominent, 0 8px 24px rgba(0, 0, 0, .22));
  font-size: 12px;
  line-height: 1.45;
  animation: dbb-toast-in .18s cubic-bezier(.2, .7, .3, 1) both;
}
.dbb-toast.is-warn { box-shadow: inset 3px 0 0 var(--dsw-alias-state-warn-primary), var(--dsw-elevation-prominent, 0 8px 24px rgba(0, 0, 0, .22)); }
.dbb-toast-text { min-width: 0; }
.dbb-toast-action {
  flex: none; border: 0; border-radius: 999px; background: transparent;
  color: inherit; opacity: .82; font: inherit; font-size: 11.5px;
  cursor: pointer; padding: 2px 7px;
}
.dbb-toast-action:hover { opacity: 1; background: var(--dsw-alias-interactive-bg-hover); }
@keyframes dbb-toast-in {
  from { opacity: 0; transform: translateY(-6px) }
  to { opacity: 1; transform: translateY(0) }
}

/* Address suggestions: a floating list under the bar, like a browser's own. */
.dbb-suggest {
  position: absolute; left: 0; right: 0; top: calc(100% + 4px); z-index: 8;
  display: flex; flex-direction: column; gap: 1px; padding: 4px;
  max-height: 260px; overflow: auto; overscroll-behavior: contain;
  border: 1px solid var(--dsw-alias-border-l2); border-radius: 8px;
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-1));
  box-shadow: var(--dsw-elevation-prominent, 0 10px 28px rgba(0, 0, 0, .22));
}
.dbb-suggest-row {
  display: flex; align-items: baseline; gap: 8px; padding: 5px 8px;
  border-radius: 6px; cursor: pointer; min-width: 0;
}
.dbb-suggest-row.is-active { background: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-base)); }
.dbb-suggest-title { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; }
.dbb-suggest-url { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-tertiary); font-size: 11px; text-align: right; }

/* History / bookmarks popover, anchored to its button. */
.dbb-anchor { position: relative; flex: none; display: flex; }
.dbb-pop {
  position: absolute; right: 0; top: calc(100% + 6px); z-index: 9;
  display: flex; flex-direction: column; width: 320px; max-width: calc(100vw - 24px);
  border: 1px solid var(--dsw-alias-border-l2); border-radius: 10px;
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-1));
  box-shadow: var(--dsw-elevation-prominent, 0 14px 36px rgba(0, 0, 0, .24));
  overflow: hidden;
  animation: dbb-pop-in .12s cubic-bezier(.2,.7,.3,1) both;
}
@keyframes dbb-pop-in { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }
.dbb-pop-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 6px 4px 8px; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.dbb-pop-tabs { display: flex; gap: 2px; }
.dbb-pop-tab {
  padding: 3px 8px; border: 0; border-radius: 6px; background: transparent;
  color: var(--dsw-alias-label-secondary); font: inherit; font-size: 12px; cursor: pointer;
}
.dbb-pop-tab:hover { background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); }
.dbb-pop-tab.is-active { background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font-weight: 600; }
.dbb-pop-clear { border: 0; background: transparent; color: var(--dsw-alias-label-tertiary); font: inherit; font-size: 11px; cursor: pointer; padding: 2px 4px; }
.dbb-pop-clear:hover { color: var(--dsw-alias-state-error-primary); }
.dbb-pop-list { display: flex; flex-direction: column; gap: 1px; padding: 4px; max-height: 300px; overflow: auto; overscroll-behavior: contain; }
.dbb-pop-row {
  display: flex; align-items: baseline; gap: 8px; width: 100%; padding: 5px 8px;
  border: 0; border-radius: 6px; background: transparent; color: var(--dsw-alias-label-primary);
  font: inherit; text-align: left; cursor: pointer; min-width: 0;
}
.dbb-pop-row:hover { background: var(--dsw-alias-bg-base); }
.dbb-pop-title { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; }
.dbb-pop-url { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-tertiary); font-size: 11px; text-align: right; }
.dbb-pop-empty { padding: 14px 10px; color: var(--dsw-alias-label-tertiary); font-size: 12px; text-align: center; }

/* Error and loading surfaces over the page area */
.dbb-error { position: absolute; inset: 0; z-index: 2; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 24px; text-align: center; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-secondary); }
.dbb-error-title { color: var(--dsw-alias-label-primary); font-size: 13px; font-weight: 600; }
.dbb-error-detail { max-width: 420px; color: var(--dsw-alias-label-tertiary); font-size: 11.5px; word-break: break-all; }
.dbb-error-actions { display: flex; gap: 8px; }
.dbb-btn { height: 26px; padding: 0 10px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 6px; background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); font: inherit; font-size: 12px; cursor: pointer; }
.dbb-btn:hover { background: var(--dsw-alias-bg-base); }
.dbb-btn.is-primary { border-color: transparent; background: var(--dsw-alias-state-business-primary); color: #fff; }
.dbb-loading { position: absolute; z-index: 3; top: 0; left: 0; right: 0; height: 2px; overflow: hidden; background: transparent; pointer-events: none; }
.dbb-loading::after { content: ''; display: block; width: 40%; height: 100%; background: var(--dsw-alias-state-business-primary); animation: dbb-slide 1.1s ease-in-out infinite; }
@keyframes dbb-slide { from { transform: translateX(-100%); } to { transform: translateX(320%); } }

/* Resize handles. Edges are thin bands that stay clear of every control, and
   corners are small L-shaped hits that widen on hover. */
.dbb-frame.is-float { box-shadow: 0 18px 48px rgba(0, 0, 0, .34); }
.dbb-edge { position: absolute; }
.dbb-edge.is-n { left: 10px; right: 10px; top: 0; height: 4px; cursor: ns-resize; }
.dbb-edge.is-s { left: 10px; right: 10px; bottom: 0; height: 4px; cursor: ns-resize; }
.dbb-edge.is-w { top: 36px; bottom: 10px; left: 0; width: 4px; cursor: ew-resize; }
.dbb-edge.is-e { top: 36px; bottom: 10px; right: 0; width: 4px; cursor: ew-resize; }
.dbb-edge.is-split { top: 0; bottom: 0; left: 0; width: 6px; cursor: col-resize; }
.dbb-edge.is-split:hover { background: var(--dsw-alias-state-business-primary); opacity: .35; }
.dbb-corner { position: absolute; width: 12px; height: 12px; }
.dbb-corner.is-nw { left: 0; top: 0; cursor: nwse-resize; }
.dbb-corner.is-ne { right: 0; top: 0; cursor: nesw-resize; }
.dbb-corner.is-sw { left: 0; bottom: 0; cursor: nesw-resize; }
.dbb-corner.is-se { right: 0; bottom: 0; cursor: nwse-resize; }
/* A faint corner mark is the only affordance that says the window resizes. */
.dbb-corner::after {
  content: ''; position: absolute; width: 6px; height: 6px; opacity: .35;
  border-color: var(--dsw-alias-label-tertiary); border-style: solid; border-width: 0;
}
.dbb-corner.is-se::after { right: 2px; bottom: 2px; border-right-width: 1.5px; border-bottom-width: 1.5px; }
.dbb-corner.is-sw::after { left: 2px; bottom: 2px; border-left-width: 1.5px; border-bottom-width: 1.5px; }
.dbb-corner.is-ne::after { right: 2px; top: 2px; border-right-width: 1.5px; border-top-width: 1.5px; }
.dbb-corner.is-nw::after { left: 2px; top: 2px; border-left-width: 1.5px; border-top-width: 1.5px; }
.dbb-corner:hover::after { opacity: .8; }
`}function ig(){if(typeof document>`u`)return;let e=rg(),t=document.querySelector(`style[data-dsh-plugin="dsh-dispatch-board"]`);if(t){t.textContent!==e&&(t.textContent=e);return}let n=document.createElement(`style`);n.dataset.dshPlugin=`dsh-dispatch-board`,n.textContent=e,document.head.appendChild(n)}function ag(e,t){switch(e){case`queued`:return t(`queued`);case`running`:return t(`running`);case`needs-input`:return t(`needsInput`);case`done`:return t(`done`);case`failed`:return t(`failed`);case`stopped`:return t(`stopped`)}}function og(e){switch(e){case`running`:return`is-running`;case`needs-input`:return`is-warn`;case`done`:return`is-ok`;case`failed`:return`is-error`;default:return``}}const $=(()=>{try{return require("@deepseek-ai/dsh-client-ui-primitives")}catch{return null}})(),sg=$?.MarkdownText??null,cg=$?.MarkdownDelegateProvider??null,lg=$?.CodeBlock??null,ug=$?.languageForPath??null;function dg(e){if(e.kind===`tool`)switch(e.name){case`bash`:case`pwsh`:return $?.IconApiOutlineRegular;case`read`:case`read_image`:case`web_fetch`:return $?.IconBrowseOutlineRegular;case`write`:case`edit`:case`apply_patch`:return $?.IconEditOutlineRegular;case`grep`:case`glob`:return $?.IconSearchOutlineRegular;case`web_search`:return $?.IconGlobeOutlineRegular;case`todo_write`:return $?.IconChecklistOutlineRegular;case`skill`:return $?.IconSkillOutlineRegular;case`ask_user_question`:return $?.IconQuestionOutlineRegular;case`present`:return $?.IconDeliverDocRegular;case`run_code`:case`lsp`:case`find_definition`:case`find_references`:case`find_implementation`:return $?.IconCodeOutlineRegular;case`subagent`:return $?.IconAgentPresetOutlineRegular;case`list_agents`:case`spawn_teammate`:case`team_task_create`:case`team_task_get`:case`team_task_update`:case`team_task_list`:return $?.IconUsersOutlineRegular;case`send_message`:return $?.IconSendOutlineRegular;case`wait_agent`:case`interrupt_agent`:return $?.IconPauseOutlineRegular;case`job_list`:return $?.IconPlayOutlineRegular;case`job_output`:return $?.IconQueueOutlineRegular;case`job_kill`:return $?.IconStopFillRegular;case`terminal_open`:case`terminal_read`:case`terminal_signal`:case`terminal_close`:return $?.IconCodeOutlineRegular;case`schedule_create`:case`schedule_list`:case`schedule_view`:case`schedule_edit`:case`schedule_delete`:case`schedule_update`:return $?.IconAlarmClockOutlineRegular;case`create_goal`:case`get_goal`:case`update_goal`:return $?.IconGoalOutlineRegular;case`workflow`:return $?.IconPlanOutlineRegular;case`ralph`:return $?.IconRefreshOutlineRegular;case`cordis_package_inspect`:case`cordis_runtime_inspect`:case`cordis_run`:case`cordis_stop`:case`cordis_undefine`:return $?.IconCordisPluginOutlineRegular;case`session_search`:case`session_event_search`:return $?.IconSearchOutlineRegular;case`session_trace`:case`session_event_trace`:return $?.IconBranchOutlineRegular;case`session_event_read`:return $?.IconBrowseOutlineRegular;default:return $?.IconSparkleRegular}if(e.body===`reasoning`)return $?.IconThinkOutlineRegular;if(e.body===`context`)return $?.IconContextInjectionOutlineRegular}function fg(e){let t=$?.formatQuoteText;return typeof t==`function`?t(e):e.replace(/\r\n?/gu,`
`).split(`
`).map(e=>`> ${e}`).join(`
`)}function pg(e){return{placeholder:e(`draftFindPlaceholder`),none:e(`draftFindNone`),prev:e(`draftFindPrev`),next:e(`draftFindNext`),close:e(`draftFindClose`)}}function mg(e,t){let n=t.trim();if(e.length===0)return n;let r=e.map(e=>fg(e.text)).join(`

`);return n.length===0?r:`${r}\n\n${n}`}function hg(e){let t;try{t=decodeURIComponent(e.split(/[?#]/u)[0]??``)}catch{return}let n=document.baseURI;if(!(!/^https?:/u.test(n)&&!n.startsWith(`dsh-app://app/`)||!t.startsWith(`/`)&&!/^[A-Za-z]:[/\\]/u.test(t)||/^[/\\]{2}/u.test(t)||/[\u0000-\u001f\u007f]/u.test(t)))return new URL(`api/file?path=${encodeURIComponent(t)}`,n).href}const gg={resolve:hg};function _g(e){return{code:{copyLabel:e(`mdCopy`),copiedLabel:e(`mdCopied`),toolbarLabels:{codeLabel:e(`mdCode`),wrapLabel:e(`mdWrap`),unwrapLabel:e(`mdUnwrap`)}},footnotes:e(`mdFootnotes`)}}function vg(e,t){let n=[],r=e=>{e.length>0&&!n.includes(e)&&n.push(e)};r(e);let i=e;try{i=decodeURIComponent(e)}catch{i=e}r(i);let a=i.replace(/[.,;:)\]}]+$/u,``);r(a);for(let t of[e,i,a])r(t.replace(/^\.?\/+/u,``));let o=t?.replace(/[/\\]+$/u,``).split(/[/\\]/u).pop();if(o!==void 0&&o.length>0)for(let e of[...n])r(e.replace(RegExp(`^(?:\\./)?${o.replace(/[.*+?^${}()|[\]\\]/gu,`\\$&`)}/`,`u`),``));return n}function yg(e,t){let n=e=>e.replace(/\\/gu,`/`).replace(/^\.?\/+/u,``),r=n(e),i=n(t);return r.length===0||i.length===0?!1:r===i?!0:r.endsWith(`/${i}`)||i.endsWith(`/${r}`)}const bg=/^(?![A-Za-z][A-Za-z0-9+.-]*:\/\/)(?![~{}$*<>|])(?!-)[^\s`\\]*(?:[\\/][^\\s`\\/]+)+\.[A-Za-z0-9]{1,8}(?::\d+(?::\d+)?)?$/u;function xg(e){let t=e.trim();if(t.length===0||!bg.test(t))return;let n=/^(.*?):(\d+)(?::\d+)?$/u.exec(t);return n===null?{path:t}:{path:n[1],...Number(n[2])>0?{line:Number(n[2])}:{}}}function Sg({text:e,t,onOpenFile:n,onFileMenu:r,onOpenLink:i}){let a=Qp(()=>_g(t),[t]),o=Xp((e,t)=>{n?.(e,t?.line)},[n]),s=Qp(()=>r===void 0?void 0:e=>e?.kind!==`file`||typeof e.path!=`string`?{}:{onContextMenu:t=>{t.preventDefault(),r(e.path,typeof e.line==`number`?e.line:void 0,{x:t.clientX,y:t.clientY})}},[r]),c=Qp(()=>n===void 0?void 0:{resolve:e=>{let t=xg(e);if(t!==void 0)return{open:()=>n(t.path,t.line),label:e,title:e}}},[n]);if(sg!==null){let t=(0,u.jsx)(sg,{text:e,labels:a,pathImages:gg,fileMentions:c});return(0,u.jsx)(`div`,{className:`db-report-body db-report-md`,"data-db-quote-source":!0,onClickCapture:r===void 0?void 0:e=>{if(!e.metaKey&&!e.ctrlKey)return;let t=e.target instanceof Element?e.target.closest(`button`):null;if(t===null)return;let n=xg((t.getAttribute(`title`)??t.textContent??``).trim());n!==void 0&&(e.preventDefault(),e.stopPropagation(),r(n.path,n.line,{x:e.clientX,y:e.clientY}))},children:n!==void 0&&cg!==null?(0,u.jsx)(cg,{openFile:o,...s===void 0?{}:{getTriggerProps:s},...i===void 0?{}:{openExternalLink:e=>i(e)},children:t}):t})}return(0,u.jsx)(`div`,{className:`db-report-body`,"data-db-quote-source":!0,children:String(e).split("```").map((e,t)=>t%2==1?(0,u.jsx)(`pre`,{className:`db-code`,children:e.replace(/^[A-Za-z0-9_+-]*\n/,``)},t):e.trim().length>0?(0,u.jsx)(`div`,{className:`db-prose`,children:e},t):null)})}function Cg({session:e,t,compact:n}){let r=Mm(e);if(!r)return(0,u.jsx)(`span`,{className:`db-ctx`,title:t(`ctxLabel`),children:n?null:`${t(`ctxLabel`)} —`});let i=Nm(r.percent);return(0,u.jsxs)(`span`,{className:`db-ctx`,title:`${t(`ctxLabel`)} ${r.percent}% (${Math.round(r.used/1e3)}k / ${Math.round(r.window/1e3)}k)`,children:[n?null:(0,u.jsx)(`span`,{className:`db-ctx-mini`,children:(0,u.jsx)(`span`,{className:`db-ctxfill`,style:{width:`${r.percent}%`,background:i}})}),(0,u.jsxs)(`span`,{style:{color:i},children:[r.percent,`%`]})]})}function wg(e){let t=Qp(()=>t=>{try{return typeof e?.subscribe==`function`?e.subscribe(t):()=>{}}catch{return()=>{}}},[e]),n=Qp(()=>()=>{try{return typeof e?.getSnapshot==`function`?e.getSnapshot():null}catch{return null}},[e]);return $p(t,n,n)}function Tg(e){let{index:t,label:n,description:r,active:i,multi:a,onClick:o}=e;return(0,u.jsxs)(`button`,{type:`button`,className:`db-q-option${i?` is-active`:``}`,"aria-pressed":i,onClick:o,children:[(0,u.jsx)(`span`,{className:`db-q-index`,"aria-hidden":!0,children:a?i?`✓`:``:t+1}),(0,u.jsxs)(`span`,{className:`db-q-label`,children:[n,r?(0,u.jsx)(`span`,{className:`db-q-desc`,children:r}):null]})]})}function Eg(e){let{thread:t,pending:n,board:r,t:i,quoteSink:a}=e,o=Array.isArray(n?.questions)?n.questions:[],[s,c]=Z(0),[l,d]=Z({}),[f,p]=Z({}),m=X(null),[h,g]=Z(!1),[_,v]=Z(!1),y=o.length,b=o[Math.min(s,Math.max(0,y-1))];if(Y(()=>{if(b===void 0)return;String(b.id);let e=e=>(m.current?.insertQuote(e),!0);return a.current=e,()=>{a.current===e&&(a.current=null)}},[a,b?.id]),b===void 0)return null;let x=l[b.id]??[],S=b?.multiSelect===!0,C=Array.isArray(b?.options)?b.options:[],w=typeof b?.detail==`string`?b.detail:``,T=e=>(l[e?.id]?.length??0)>0||(f[e?.id]??``).trim().length>0,E=y>0&&o.every(T),D=e=>{d(t=>{let n=t[b.id]??[],r=S?n.includes(e)?n.filter(t=>t!==e):[...n,e]:[e];return{...t,[b.id]:r}})},O=()=>{if(!E||_)return;let e=o.map(e=>{let t=(f[e.id]??``).trim(),n=l[e.id]??[];return{id:String(e.id),selected:n,...t.length>0?{custom:t}:{}}});v(!0),r.answerQuestion(t,n,e).finally(()=>{v(!1)})},k=s>=y-1;return(0,u.jsxs)(`div`,{className:`db-q`,children:[(0,u.jsxs)(`div`,{className:`db-q-head`,children:[y>1?(0,u.jsx)(`span`,{className:`db-q-progress`,children:i(`stepProgress`,{index:s+1,total:y})}):null,b.header?(0,u.jsx)(`span`,{className:`db-q-header`,children:b.header}):null]}),(0,u.jsx)(`div`,{className:`db-q-question`,children:b.question}),w.length>0?(0,u.jsxs)(u.Fragment,{children:[(0,u.jsx)(`div`,{className:`db-q-detail${h?``:` is-clamped`}`,children:w}),w.length>260?(0,u.jsx)(`button`,{className:`db-task-toggle`,onClick:()=>g(e=>!e),children:i(h?`collapse`:`expand`)}):null]}):null,C.length>0?(0,u.jsx)(`div`,{className:`db-q-options`,children:C.map((e,t)=>(0,u.jsx)(Tg,{index:t,label:String(e?.label??``),...typeof e?.description==`string`?{description:e.description}:{},active:x.includes(e?.label),multi:S,onClick:()=>D(String(e?.label))},String(e?.label)))}):null,(0,u.jsx)(Hd,{ref:m,initialText:f[b.id]??``,placeholder:i(`answerCustom`),label:i(`answerCustom`),className:`db-q-custom db-input`,boxClassName:`db-input-box`,minHeight:38,removeQuoteLabel:i(`quoteRemove`),find:pg(i),onChange:e=>p(t=>({...t,[b.id]:e})),onSubmit:()=>{k&&O()}},String(b.id)),(0,u.jsxs)(`div`,{className:`db-q-pager`,children:[s>0?(0,u.jsx)(`button`,{className:`db-btn`,onClick:()=>c(e=>Math.max(0,e-1)),children:i(`stepPrev`)}):null,(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`button`,{className:`db-btn is-quiet`,onClick:()=>{t.sessionId&&r.openSessionFromBoard(t.sessionId)},children:i(`answerOpen`)}),k?(0,u.jsx)(`button`,{className:`db-btn is-primary`,disabled:!E||_,onClick:O,children:i(`answerSubmit`)}):(0,u.jsx)(`button`,{className:`db-btn is-primary`,disabled:!T(b),onClick:()=>c(e=>e+1),children:i(`stepNext`)})]})]})}function Dg(e){let{text:t,t:n,onOpenFile:r,onFileMenu:i,onOpenLink:a}=e;return(0,u.jsxs)(`div`,{className:`db-context`,children:[(0,u.jsx)(`div`,{className:`db-context-head`,children:(0,u.jsx)(`span`,{className:`db-context-title`,children:n(`pendingContext`)})}),(0,u.jsx)(`div`,{className:`db-context-body`,children:(0,u.jsx)(Sg,{text:t,t:n,onOpenFile:r,onFileMenu:i,onOpenLink:a})})]})}function Og(e){let{thread:t,pending:n,board:r,t:i,quoteSink:a}=e,o=wg(n),s=typeof n?.kind==`string`?n.kind:``,c=o?.countdown?.remainingMs,l=typeof c==`number`?i(`pendingCountdown`,{time:Hm(c)}):null,d=()=>{t.sessionId&&r.openSessionFromBoard(t.sessionId)};if(s===`approval`){let e=n?.answerable!==!1,a=Um(n,r.ctx);return(0,u.jsxs)(`div`,{className:`db-pending`,children:[(0,u.jsxs)(`div`,{className:`db-pending-head`,children:[(0,u.jsx)(`span`,{className:`db-dot is-warn`}),(0,u.jsx)(`span`,{children:i(`needsApproval`)}),(0,u.jsx)(`span`,{className:`db-spacer`}),l?(0,u.jsx)(`span`,{className:`db-pending-count`,children:l}):null]}),(0,u.jsx)(`div`,{className:`db-pending-title`,children:i(`approvalTitle`,{tool:String(n?.toolName??`—`)})}),a?(0,u.jsx)(`div`,{className:`db-pending-text`,children:a}):null,(0,u.jsxs)(`div`,{className:`db-pending-actions`,children:[(0,u.jsx)(`button`,{className:`db-btn is-primary`,disabled:!e,onClick:()=>{r.answerApproval(t,n,`allowed-once`)},children:i(`allowOnce`)}),(0,u.jsx)(`button`,{className:`db-btn is-danger`,disabled:!e,onClick:()=>{r.answerApproval(t,n,`rejected`)},children:i(`reject`)}),(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`button`,{className:`db-btn is-quiet`,onClick:d,children:i(`answerOpen`)})]})]})}return s===`question`||s===`plan-review`?(0,u.jsxs)(`div`,{className:`db-pending`,children:[(0,u.jsxs)(`div`,{className:`db-pending-head`,children:[(0,u.jsx)(`span`,{className:`db-dot is-warn`}),(0,u.jsx)(`span`,{children:i(`needsAnswer`)}),(0,u.jsx)(`span`,{className:`db-spacer`}),l?(0,u.jsx)(`span`,{className:`db-pending-count`,children:l}):null]}),(0,u.jsx)(Eg,{thread:t,pending:n,board:r,t:i,quoteSink:a},String(n?.key??`question`))]}):(0,u.jsxs)(`div`,{className:`db-pending`,children:[(0,u.jsxs)(`div`,{className:`db-pending-head`,children:[(0,u.jsx)(`span`,{className:`db-dot is-warn`}),(0,u.jsx)(`span`,{children:i(`needsInput`)}),(0,u.jsx)(`span`,{className:`db-spacer`}),l?(0,u.jsx)(`span`,{className:`db-pending-count`,children:l}):null]}),(0,u.jsx)(`div`,{className:`db-pending-note`,children:i(`pendingWaiting`)}),(0,u.jsx)(`div`,{className:`db-pending-actions`,children:(0,u.jsx)(`button`,{className:`db-btn`,onClick:d,children:i(`answerOpen`)})})]})}function kg({size:e=11}){return(0,u.jsxs)(`svg`,{width:e,height:e,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.8`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`path`,{d:`m12 3 8 4.5v9L12 21l-8-4.5v-9Z`}),(0,u.jsx)(`path`,{d:`m4 7.5 8 4.5 8-4.5M12 12v9`})]})}function Ag({size:e=11}){return(0,u.jsxs)(`svg`,{width:e,height:e,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.8`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`path`,{d:`M12 3 5 6v5c0 4.5 3 7.6 7 10 4-2.4 7-5.5 7-10V6Z`}),(0,u.jsx)(`path`,{d:`m9 11.5 2 2 4-4`})]})}function jg({size:e=11}){return(0,u.jsxs)(`svg`,{width:e,height:e,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.8`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`path`,{d:`M4 18a8 8 0 1 1 16 0`}),(0,u.jsx)(`path`,{d:`m12 14 3.5-3.5`}),(0,u.jsx)(`circle`,{cx:`12`,cy:`14`,r:`1.1`,fill:`currentColor`,stroke:`none`})]})}function Mg({size:e=11}){return(0,u.jsxs)(`svg`,{width:e,height:e,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.8`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`circle`,{cx:`12`,cy:`8`,r:`3.2`}),(0,u.jsx)(`path`,{d:`M5.5 20a6.5 6.5 0 0 1 13 0`})]})}function Ng(e,t){let n=t.trim().toLowerCase();if(n.length===0)return e;let r=e=>{let t=-1/0,r=Array(e.length).fill(t);for(let t=0;t<e.length;t++){let i=t===0||e.charAt(t-1)===`-`||e.charAt(t-1)===`_`?8:0;e.charAt(t)===n.charAt(0)&&(r[t]=1+i-t)}for(let i=1;i<n.length;i++){let a=Array(e.length).fill(t),o=t,s=t,c=t;for(let[l,u]of r.entries()){if(s!==t&&(c=Math.max(c,s+l-2)),e.charAt(l)===n.charAt(i)){let n=1+(l===0||e.charAt(l-1)===`-`||e.charAt(l-1)===`_`?8:0),r=t;o!==t&&(r=o+n+4),c!==t&&(r=Math.max(r,c+n+1-l)),a[l]=r}s=o,o=u}r=a}let i=t;for(let e of r)i=Math.max(i,e);return i===t?void 0:i};return e.map((e,t)=>{let i=[e.name.toLowerCase(),e.path.toLowerCase()],a=!1,o;for(let e of i){let t=r(e);t!==void 0&&(a||=e.startsWith(n),o=o===void 0?t:Math.max(o,t))}return{item:e,index:t,prefix:a,best:o}}).filter(e=>e.best!==void 0).sort((e,t)=>Number(t.prefix)-Number(e.prefix)||(t.best??0)-(e.best??0)||e.index-t.index).map(e=>e.item)}function Pg(e,t){let n=t.trim();return n.length===0?e:e.map((e,t)=>({item:e,index:t,score:Math.max(fh(Sh(e),n),fh(e.path,n))})).filter(e=>e.score>=0).sort((e,t)=>t.score-e.score||e.index-t.index).map(e=>e.item)}function Fg(e){let{t,label:n,glyph:r,value:i,badge:a,hint:o,wide:s,open:c,onOpenChange:l,disabled:d,hideLabel:f,children:p}=e,m=X(null),h=X(null),[g,_]=Z(void 0);return Y(()=>{if(!c)return;let e=e=>{let t=e.target;t instanceof Node&&m.current?.contains(t)!==!0&&h.current?.contains(t)!==!0&&l(!1)};return document.addEventListener(`mousedown`,e,!0),()=>{document.removeEventListener(`mousedown`,e,!0)}},[c,l]),Y(()=>{c||_(void 0)},[c]),Y(()=>{if(!c)return;let e=()=>m.current?.getBoundingClientRect()??null,t=()=>{let t=e();if(t===null)return;let n=h.current?.getBoundingClientRect()??null,r=tm(t,n===null?null:{width:n.width});r!==void 0&&_(e=>e?.left===r.left&&e.top===r.top&&e.bottom===r.bottom&&e.maxHeight===r.maxHeight?e:r)},n=window.requestAnimationFrame(()=>{n=null,t()});return window.addEventListener(`scroll`,t,!0),window.addEventListener(`resize`,t),()=>{n!==null&&window.cancelAnimationFrame(n),window.removeEventListener(`scroll`,t,!0),window.removeEventListener(`resize`,t)}},[c]),(0,u.jsxs)(`span`,{className:`db-control${s===!0?` is-wide`:``}${d===!0?` is-disabled`:``}`,ref:m,onClick:e=>{if(d===!0)return;let t=e.target;t instanceof Node&&h.current?.contains(t)===!0||l(!c)},children:[r,f===!0?null:(0,u.jsx)(`span`,{className:`db-control-label`,children:n}),(0,u.jsxs)(`button`,{type:`button`,className:`db-control-btn`,"aria-label":n,"aria-haspopup":`listbox`,"aria-expanded":c,title:o??i,disabled:d===!0,onKeyDown:e=>{e.key===`Escape`&&l(!1)},children:[a===void 0?null:(0,u.jsx)(`span`,{className:`db-model-badge is-${a.tone}`,children:a.text}),(0,u.jsx)(`span`,{className:`db-control-value`,children:i}),(0,u.jsx)(`span`,{className:`db-control-caret`,"aria-hidden":!0,children:`▾`})]}),c&&em!==null?em((0,u.jsxs)(`div`,{className:`db-popup${s===!0?` is-wide`:``}`,ref:h,role:`listbox`,"aria-label":n,style:g===void 0?{left:0,top:0,visibility:`hidden`}:{left:g.left,...g.top===void 0?{}:{top:g.top},...g.bottom===void 0?{}:{bottom:g.bottom},maxHeight:g.maxHeight},onKeyDown:e=>{e.key===`Escape`&&(e.preventDefault(),l(!1),m.current?.querySelector(`.db-control-btn`)?.focus())},children:[p(()=>l(!1)),(0,u.jsx)(`div`,{className:`db-popup-hint`,children:t(`pickerEsc`)})]}),document.body):null]})}function Ig(e){let{active:t,title:n,value:r,badge:i,meta:a,description:o,onPick:s,onFocus:c}=e;return(0,u.jsxs)(`button`,{type:`button`,role:`option`,"aria-selected":t,"data-value":r,className:`db-popup-row${t?` is-active`:``}`,title:o??n,onFocus:c,onClick:s,children:[(0,u.jsx)(`span`,{className:`db-popup-check`,"aria-hidden":!0,children:t?`✓`:``}),(0,u.jsxs)(`span`,{className:`db-popup-main`,children:[(0,u.jsxs)(`span`,{className:`db-popup-title`,children:[(0,u.jsx)(`span`,{className:`db-popup-title-text`,children:n}),i===void 0?null:(0,u.jsx)(`span`,{className:`db-model-badge is-${i.tone}`,children:i.text})]}),o?(0,u.jsx)(`span`,{className:`db-popup-sub`,children:o}):null]}),a?(0,u.jsx)(`span`,{className:`db-popup-meta`,children:a}):null]})}function Lg(e,t,n){if(t!==void 0){let n=e.byId[t]?.projectionValues?.modelSelection,r=n?.next??n?.lastUsed??null;if(r!==null)return r}return n}function Rg(e,t){if(t===void 0)return null;let n=e.byId[t]?.projectionValues?.permissions?.currentValue;return typeof n==`string`&&n.length>0?n:null}function zg(e,t){if(t===void 0)return null;let n=e.byId[t]?.projectionValues?.agentPreset;return typeof n==`string`&&n.length>0?n:null}function Bg(e){let{t,models:n,permissions:r,model:i,effort:a,permission:o,current:s=null,currentPermission:c=null,permissionDefault:l=``,onModel:d=()=>{},onEffort:f=()=>{},onPermission:p=()=>{},onApply:m,request:h=null,busy:g}=e,[_,v]=Z(``),[y,b]=Z(`model`),[x,S]=Z(``),C=X(null),w=s===null?``:`${s.provider}/${s.model}`,T=i.length>0?i:w,E=(n??[]).find(e=>e.value===T),D=pm(E?.badge),O=E?.name??(T.length>0?T:t(`modelDefault`)),k=(E?.efforts?.length??0)>0,A=i.length>0?a:s?.reasoningEffort??``,j=A===``?E?.defaultEffort??``:A,M=E?.efforts?.find(e=>e.id===j)?.name??(j.length>0?j:t(`effortProviderDefault`)),N=c??l,P=o===``?N:o,ee=Sm(t,`permission`,P,r?.find(e=>e.value===P)?.name),te=k?[`model`,`effort`]:[`model`],ne=te.includes(y)?y:`model`,re=Qp(()=>{let e=Ng(n??[],x),t=[];for(let n of e){let e=t[t.length-1];e!==void 0&&e.provider===n.providerId?e.items.push(n):t.push({provider:n.providerId,items:[n]})}return t},[n,x]);if(Y(()=>{S(``)},[_]),Y(()=>{h!==null&&(h.kind===`model`&&b(`model`),v(h.kind))},[h?.nonce]),Y(()=>{_!==`model`&&_!==`effort`||ne===`model`&&C.current?.focus()},[_,ne]),(n?.length??0)===0&&(r?.length??0)===0)return null;let ie=e=>{if(m!==void 0){m(e);return}e.model!==void 0&&d(e.model),e.effort!==void 0&&f(e.effort),e.permission!==void 0&&p(e.permission)},ae=e=>{if(e.value===T){v(``);return}if(ie({model:e.value,effort:``}),(e.efforts?.length??0)>0){b(`effort`),v(`effort`);return}v(``)},oe=e=>{if(m!==void 0){m({...E===void 0?{}:{model:E.value},effort:e}),v(``);return}i.length===0&&E!==void 0&&d(E.value),f(e),v(``)},se=e=>{let t=e===N?``:e;m===void 0?p(t):m({permission:t}),v(``)},ce=e=>{e&&b(`model`),v(e?`model`:``)},le=k?[...E?.defaultEffort===void 0?[{id:``,name:t(`effortProviderDefault`),description:t(`effortProviderDefaultHint`)}]:[],...(E?.efforts??[]).map(e=>({id:e.id,name:e.name,...e.description===void 0?{}:{description:e.description}}))]:[],ue=e=>(0,u.jsxs)(u.Fragment,{children:[(0,u.jsxs)(`div`,{className:`db-popup-search`,children:[(0,u.jsxs)(`svg`,{width:`12`,height:`12`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.9`,strokeLinecap:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`circle`,{cx:`11`,cy:`11`,r:`6.5`}),(0,u.jsx)(`path`,{d:`m16 16 4.5 4.5`})]}),(0,u.jsx)(`input`,{ref:C,value:x,placeholder:t(`modelSearch`),"aria-label":t(`modelSearch`),onChange:e=>S(e.target.value)}),x.length>0?(0,u.jsx)(`button`,{type:`button`,"aria-label":t(`searchClear`),onClick:()=>{S(``),C.current?.focus()},children:`×`}):null]}),(0,u.jsxs)(`div`,{className:`db-popup-list`,children:[re.length===0?(0,u.jsx)(`div`,{className:`db-popup-empty`,children:t(`modelSearchEmpty`)}):null,re.map(e=>(0,u.jsxs)(`div`,{children:[(0,u.jsx)(`div`,{className:`db-popup-group`,children:e.items[0]?.provider??e.provider}),e.items.map(e=>(0,u.jsx)(Ig,{active:e.value===T,title:e.name,badge:pm(e.badge),meta:(e.efforts?.length??0)>0?t(`modelHasEffort`):void 0,onPick:()=>ae(e)},e.value))]},e.provider))]})]}),F=e=>(0,u.jsx)(`div`,{className:`db-popup-list`,children:le.map(t=>(0,u.jsx)(Ig,{active:t.id===j,title:t.name,...t.description===void 0?{}:{description:t.description},onPick:()=>{oe(t.id),e()}},t.id===``?`provider-default`:t.id))});return(0,u.jsxs)(`span`,{className:`db-controls`,children:[n!==null&&n.length>0?(0,u.jsx)(Fg,{t,label:t(`modelPick`),glyph:(0,u.jsx)(kg,{}),value:k?`${O} · ${M}`:O,badge:D,wide:!0,hideLabel:!0,open:_===`model`||_===`effort`,onOpenChange:ce,disabled:g,children:e=>(0,u.jsxs)(u.Fragment,{children:[te.length>1?(0,u.jsx)(`div`,{className:`db-popup-seg`,children:(0,u.jsx)(`div`,{className:`db-seg`,role:`group`,"aria-label":t(`modelPick`),children:te.map(e=>(0,u.jsx)(`button`,{type:`button`,className:e===ne?`is-active`:``,"aria-pressed":e===ne,onClick:()=>b(e),children:t(e===`model`?`modelPick`:`effortPick`)},e))})}):null,ne===`model`?ue(e):F(e)]})}):null,r!==null&&r.length>0?(0,u.jsx)(Fg,{t,label:t(`permissionPick`),glyph:(0,u.jsx)(Ag,{}),value:ee,hideLabel:!0,open:_===`permission`,onOpenChange:e=>{v(e?`permission`:``)},disabled:g,children:e=>(0,u.jsx)(`div`,{className:`db-popup-list`,children:r.map(n=>(0,u.jsx)(Ig,{active:n.value===P,title:Sm(t,`permission`,n.value,n.name),...n.description===void 0?{}:{description:n.description},onPick:()=>{se(n.value),e()}},n.value))})}):null]})}function Vg(e){let{t,agents:n,value:r,mode:i,current:a=null,onChange:o,onRefresh:s}=e,[c,l]=Z(!1),d=i===`new`;Y(()=>{d||l(!1)},[d]);let f=n??[],p=f.find(e=>e.id===r),m=f.find(e=>e.isDefault===!0),h=a===null?void 0:f.find(e=>e.id===a),g=d?p??m:h,_=g===void 0?d?t(`agentDefault`):a===null?t(`agentFollowSession`):Sm(t,`agent`,a):Sm(t,`agent`,g.id,g.name),v=d?p===void 0?t(`agentDefaultHint`):p.description??p.name:h?.description??t(`agentFollowHint`);return(0,u.jsx)(Fg,{t,label:t(`agentPick`),glyph:(0,u.jsx)(Mg,{}),value:_,hint:v,open:c&&d,onOpenChange:e=>{d&&(e&&s?.(),l(e))},disabled:!d,children:e=>(0,u.jsxs)(`div`,{className:`db-popup-list`,children:[f.length===0?(0,u.jsx)(`div`,{className:`db-popup-empty`,children:t(`agentEmpty`)}):null,f.map(n=>{let i=n.isDefault===!0;return(0,u.jsx)(Ig,{active:i?r===``||r===n.id:n.id===r,title:Sm(t,`agent`,n.id,n.name),meta:i?t(`agentDefaultMeta`):void 0,...n.description===void 0?{}:{description:n.description},onPick:()=>{o(i?``:n.id),e()}},n.id)})]})})}function Hg(e,t,n=[]){let[r,i]=Z(()=>[...n]),a=X(null),o=async n=>{let r=Array.from(n);if(r.length===0)return;let a=[];for(let n of r){let r=(n.type||``).toLowerCase();if(Lm.includes(r)){if(n.size>Rm){e.setError(t(`attachTooLarge`,{name:n.name||`image`,size:Bm(n.size),limit:Bm(Rm)}));continue}try{let e=await zm(n);if(e.length===0)continue;let t=await $h(n);a.push({id:Dm(),kind:`image`,name:n.name||`screenshot.png`,bytes:n.size,mediaType:r,data:e,...t===void 0?{}:{thumb:t}})}catch(n){e.setError(t(`attachFailed`,{message:km(n)}))}continue}a.push({id:Dm(),kind:`file`,name:n.name||`file`,bytes:n.size,blob:n})}a.length>0&&i(e=>[...e,...a])};return{attachments:r,addFiles:o,remove:e=>i(t=>t.filter(t=>t.id!==e)),clear:()=>i([]),restore:e=>i([...e]),pick:()=>a.current?.click(),inputRef:a,onPaste:e=>{let t=e.clipboardData?.files;t&&t.length>0&&(e.preventDefault(),o(t))},onDrop:e=>{let t=e.dataTransfer?.files;t&&t.length>0&&(e.preventDefault(),o(t))}}}function Ug(e,t=340){if(e===null)return null;let n=e.getBoundingClientRect(),r=Math.min(Math.max(12,n.left-12),Math.max(12,window.innerWidth-t-12)),i=n.top>250;return{left:r,top:i?n.top-8:n.bottom+8,above:i}}function Wg(e){return e.kind!==`image`||e.data===void 0?null:`data:${e.mediaType??`image/png`};base64,${e.data}`}function Gg(e){let{src:t,name:n,t:r,onClose:i}=e;return Y(()=>{let e=e=>{e.key===`Escape`&&i()};return document.addEventListener(`keydown`,e),()=>document.removeEventListener(`keydown`,e)},[i]),em===null?null:em((0,u.jsxs)(`div`,{className:`db-lightbox`,role:`dialog`,"aria-modal":`true`,"aria-label":n,onClick:i,children:[(0,u.jsx)(`button`,{type:`button`,className:`db-lightbox-close`,"aria-label":r(`filePreviewClose`),title:r(`filePreviewClose`),onClick:i,children:`×`}),(0,u.jsxs)(`figure`,{className:`db-lightbox-body`,onClick:e=>e.stopPropagation(),children:[(0,u.jsx)(`img`,{src:t,alt:n}),(0,u.jsx)(`figcaption`,{className:`db-lightbox-caption`,children:n})]})]}),document.body)}function Kg(e){let{items:t,t:n,onRemove:r}=e,[i,a]=Z(null),[o,s]=Z(null);if(t.length===0)return null;let c=i===null?void 0:t.find(e=>e.id===i.id);return(0,u.jsxs)(`div`,{className:`db-attach-rail`,children:[t.map(e=>{let t=Wg(e);return(0,u.jsxs)(`span`,{className:`db-attach${e.kind===`image`?` is-image`:``}${t===null?``:` is-openable`}`,title:`${e.name} · ${Bm(e.bytes)}`,onMouseEnter:n=>{if(t===null)return;let r=Ug(n.currentTarget);r!==null&&a({id:e.id,...r})},onMouseLeave:()=>a(t=>t?.id===e.id?null:t),children:[t===null?(0,u.jsxs)(`svg`,{className:`db-attach-glyph`,width:`14`,height:`14`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.8`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`path`,{d:`M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z`}),(0,u.jsx)(`path`,{d:`M14 3v5h5`})]}):(0,u.jsx)(`button`,{type:`button`,className:`db-attach-open`,"aria-label":`${e.name} · ${n(`previewOpen`)}`,title:n(`previewOpen`),onClick:()=>{s({src:t,name:e.name})},children:(0,u.jsx)(`img`,{className:`db-attach-thumb`,src:t,alt:``})}),(0,u.jsx)(`span`,{className:`db-attach-name`,children:e.name}),(0,u.jsx)(`span`,{className:`db-attach-size`,children:Bm(e.bytes)}),(0,u.jsx)(`button`,{className:`db-attach-remove`,"aria-label":n(`attachRemove`),onClick:t=>{t.stopPropagation(),r(e.id)},children:`×`})]},e.id)}),i===null||c===void 0||Wg(c)===null?null:(0,u.jsxs)(`span`,{className:`db-preview${i.above?` is-above`:``}`,style:{left:i.left,top:i.top},role:`tooltip`,children:[(0,u.jsx)(`img`,{src:Wg(c)??``,alt:c.name}),(0,u.jsxs)(`span`,{className:`db-preview-meta`,children:[(0,u.jsx)(`span`,{className:`db-preview-name`,children:c.name}),(0,u.jsx)(`span`,{children:Bm(c.bytes)})]})]}),o===null?null:(0,u.jsx)(Gg,{src:o.src,name:o.name,t:n,onClose:()=>s(null)})]})}function qg(e,t){let n=typeof e.getClientRects==`function`?e.getClientRects():null,r=n!==null&&n.length>0?n.item(n.length-1):null;return r===null?typeof e.getBoundingClientRect==`function`?e.getBoundingClientRect():t.getBoundingClientRect():r}function Jg(e){let{rootRef:t,t:n,onQuote:r}=e,[i,a]=Z(null),o=X(null),s=X(null),c=e=>{o.current===null&&e===null||(o.current=e,a(e))};return Y(()=>{let e=t.current;if(e===null)return;let n=e.ownerDocument,r=n.defaultView;if(r===null)return;let i=!1,a,o=()=>{let t=n.getSelection();if(t===null||t.rangeCount!==1||t.isCollapsed)return null;let r=t.getRangeAt(0),i=e=>(e instanceof Element?e:e.parentElement)?.closest(`[data-db-quote-source]`)??null,a=i(r.startContainer);if(a===null||a!==i(r.endContainer)||!e.contains(a)||a.closest(`button, input, textarea, [contenteditable="true"]`)!==null)return null;let o=t.toString().replace(/\r\n?/gu,`
`).trim();return o.length===0?null:{text:o,rect:qg(r,a)}},l=()=>{let t=n.getSelection()?.anchorNode;return t!=null&&e.contains(t)},u=()=>{if(!(i||a!==void 0)){if(!l()){c(null);return}a=r.requestAnimationFrame(()=>{a=void 0;let e=o();if(e===null){c(null);return}let t=r.innerWidth||0,n=e.rect.top>44;c({text:e.text,left:Math.min(Math.max(e.rect.left+e.rect.width/2,64),Math.max(64,t-64)),top:n?e.rect.top-6:e.rect.bottom+6,above:n})})}},d=t=>{s.current!==null&&t.composedPath().includes(s.current)||(c(null),i=t.button===0&&t.target instanceof Node&&e.contains(t.target))},f=()=>{i&&(i=!1,u())},p=()=>{i=!1,c(null)},m=e=>{e.key===`Escape`?p():(e.shiftKey||e.key===`Shift`||e.key.startsWith(`Arrow`))&&u()};return n.addEventListener(`selectionchange`,u),n.addEventListener(`pointerdown`,d,!0),n.addEventListener(`pointerup`,f),n.addEventListener(`pointercancel`,p),n.addEventListener(`keyup`,m),n.addEventListener(`scroll`,p,!0),r.addEventListener(`resize`,p),r.addEventListener(`blur`,p),()=>{n.removeEventListener(`selectionchange`,u),n.removeEventListener(`pointerdown`,d,!0),n.removeEventListener(`pointerup`,f),n.removeEventListener(`pointercancel`,p),n.removeEventListener(`keyup`,m),n.removeEventListener(`scroll`,p,!0),r.removeEventListener(`resize`,p),r.removeEventListener(`blur`,p),a!==void 0&&r.cancelAnimationFrame(a)}},[t]),i===null||em===null?null:em((0,u.jsx)(`span`,{className:`db-quote-pill-wrap`,ref:s,style:{left:`${i.left}px`,top:`${i.top}px`,transform:i.above?`translate(-50%, -100%)`:`translateX(-50%)`},children:(0,u.jsxs)(`button`,{type:`button`,className:`db-quote-pill`,title:n(`quoteAdd`),onPointerDown:e=>e.preventDefault(),onClick:()=>{r(i.text),c(null)},children:[(0,u.jsx)(`svg`,{width:`11`,height:`11`,viewBox:`0 0 16 16`,fill:`currentColor`,"aria-hidden":!0,children:(0,u.jsx)(`path`,{d:`M2.8.6 3.2 1.2c-.8.5-1.3 1.2-1.6 2.1h1.4v3.4H0V4.5C0 2.7.9 1 2.4 0l.4.6Zm4.7 0 .4.6c-.8.5-1.3 1.2-1.6 2.1h1.4v3.4H4.7V4.5C4.7 2.7 5.6 1 7.1 0l.4.6Z`})}),n(`quoteAdd`)]})}),document.body)}function Yg(e){let{t,onPick:n,inputRef:r,onFiles:i}=e;return(0,u.jsxs)(u.Fragment,{children:[(0,u.jsx)(`button`,{type:`button`,className:`db-add`,title:t(`attachHint`),"aria-label":t(`attachAdd`),onClick:n,children:(0,u.jsxs)(`svg`,{width:`14`,height:`14`,viewBox:`0 0 16 16`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.3`,strokeLinecap:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`path`,{d:`M8 2V14`}),(0,u.jsx)(`path`,{d:`M2 8H14`})]})}),(0,u.jsx)(`input`,{ref:r,type:`file`,multiple:!0,hidden:!0,onChange:e=>{let t=e.target.files;t&&i(t),e.target.value=``}})]})}function Xg({size:e=14}){return(0,u.jsx)(`svg`,{width:e,height:e,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.8`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:(0,u.jsx)(`path`,{d:`M3 7a2 2 0 0 1 2-2h3.6a2 2 0 0 1 1.5.7L11.8 7H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z`})})}function Zg(e){let{value:t,placeholder:n,clearLabel:r,onChange:i}=e;return(0,u.jsxs)(`span`,{className:`db-search`,children:[(0,u.jsxs)(`svg`,{width:`12`,height:`12`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.9`,strokeLinecap:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`circle`,{cx:`11`,cy:`11`,r:`6.5`}),(0,u.jsx)(`path`,{d:`m16 16 4.5 4.5`})]}),(0,u.jsx)(`input`,{value:t,placeholder:n,"aria-label":n,onChange:e=>i(e.target.value),onKeyDown:e=>{e.key===`Escape`&&t.length>0&&i(``)}}),t.length>0?(0,u.jsx)(`button`,{type:`button`,"aria-label":r,onClick:()=>i(``),children:`×`}):null]})}function Qg({size:e=13}){return(0,u.jsxs)(`svg`,{width:e,height:e,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.8`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`rect`,{x:`3.5`,y:`3.5`,width:`7`,height:`7`,rx:`1.6`}),(0,u.jsx)(`rect`,{x:`13.5`,y:`3.5`,width:`7`,height:`7`,rx:`1.6`}),(0,u.jsx)(`rect`,{x:`3.5`,y:`13.5`,width:`7`,height:`7`,rx:`1.6`}),(0,u.jsx)(`rect`,{x:`13.5`,y:`13.5`,width:`7`,height:`7`,rx:`1.6`})]})}function $g({size:e=13}){return(0,u.jsx)(`svg`,{width:e,height:e,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.8`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:(0,u.jsx)(`path`,{d:`M4 6.5h16M4 12h16M4 17.5h10`})})}function e_(e){let{title:t,count:n,glyph:r,collapsed:i,onToggle:a,note:o,lead:s,children:c}=e,l=(0,u.jsxs)(u.Fragment,{children:[a?(0,u.jsx)(`svg`,{className:`db-chevron${i?` is-collapsed`:``}`,width:`10`,height:`10`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`2.4`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:(0,u.jsx)(`path`,{d:`m6 9 6 6 6-6`})}):null,(0,u.jsx)(`span`,{className:`db-zone-glyph`,"aria-hidden":!0,children:r}),(0,u.jsx)(`span`,{className:`db-zone-title`,children:t}),(0,u.jsx)(`span`,{className:`db-zone-count`,children:n})]});return(0,u.jsxs)(`div`,{className:`db-zone-head`,children:[a?(0,u.jsx)(`button`,{type:`button`,className:`db-zone-toggle`,"aria-expanded":!i,onClick:a,children:l}):(0,u.jsx)(`span`,{className:`db-zone-static`,children:l}),s===void 0?null:(0,u.jsx)(`span`,{className:`db-zone-lead`,children:s}),(0,u.jsx)(`span`,{className:`db-spacer`}),o?(0,u.jsx)(`span`,{className:`db-zone-note`,children:o}):null,c]})}function t_(e){let{t,workspaces:n,sessions:r,statuses:i,collapsed:a,filterIds:o,targetId:s,query:c,onQuery:l,onToggle:d,onTarget:f,onToggleFilter:p,roots:m,rootsSupported:h,onCreate:g,onManage:_,onAction:v}=e,[y,b]=Z(null),x=c.trim(),S=Qp(()=>{if(x.length===0)return n;let e=x.toLowerCase();return n.map(e=>({workspace:e,score:fh(Sh(e),x)})).filter(t=>t.score>=0||t.workspace.path.toLowerCase().includes(e)).sort((e,t)=>t.score-e.score).map(e=>e.workspace)},[n,x]);return(0,u.jsxs)(`section`,{className:`db-zone${a?` is-collapsed`:``}`,children:[(0,u.jsxs)(e_,{title:t(`workspacesZone`),count:n.length,glyph:(0,u.jsx)(Qg,{}),collapsed:a,onToggle:d,note:t(`workspacePickHint`),children:[(0,u.jsx)(Zg,{value:c,placeholder:t(`workspaceSearch`),clearLabel:t(`searchClear`),onChange:l}),(0,u.jsx)(`button`,{type:`button`,className:`db-ws-add`,"data-db":`workspace-create`,title:t(`wsNew`),"aria-label":t(`wsNew`),onClick:g,children:(0,u.jsx)(`svg`,{width:`12`,height:`12`,viewBox:`0 0 16 16`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.8`,strokeLinecap:`round`,"aria-hidden":!0,children:(0,u.jsx)(`path`,{d:`M8 2v12M2 8h12`})})}),n.length===0?null:(0,u.jsx)(`button`,{type:`button`,className:`db-ws-manage`,onClick:_,children:t(`wsManage`)})]}),(0,u.jsx)(`div`,{className:`db-zone-body`,children:(0,u.jsx)(`div`,{className:`db-zone-inner`,children:n.length===0?(0,u.jsxs)(`div`,{className:`db-ws-empty`,children:[(0,u.jsx)(`span`,{children:t(`emptyWorkspaces`)}),(0,u.jsx)(`button`,{type:`button`,className:`db-btn is-primary`,onClick:g,children:t(`wsEmptyCta`)})]}):S.length===0?(0,u.jsx)(`div`,{className:`db-ws-empty`,children:t(`searchEmptyWorkspaces`)}):(0,u.jsx)(`div`,{className:`db-ws-grid`,children:S.map(e=>{let n=e.sessionIds.map(e=>r.byId[e]).filter(e=>e&&!e.blank),a=n.filter(e=>e.running).length,c=n.filter(e=>i?.get(e.id)?.pendingInteraction).length,l=n.reduce((e,t)=>{let n=Mm(t);return n?Math.max(e,n.percent):e},0),d=Sh(e),h=o.includes(e.workspaceId),g=e.workspaceId===s,_=m[e.path]??[],v=_.map(e=>`${e.path}${e.mode===`ro`?t(`wsRootRo`):``}`).join(`
`);return(0,u.jsxs)(`div`,{className:`db-ws-cell${h?` is-selected`:``}${g?` is-target`:``}`,children:[(0,u.jsxs)(`div`,{role:`button`,tabIndex:0,className:`db-ws-card${h?` is-selected`:``}${a>0?` is-busy`:``}`,"data-workspace-id":e.workspaceId,"aria-pressed":h,title:e.path,onClick:()=>p(e.workspaceId),onKeyDown:t=>{t.target===t.currentTarget&&(t.repeat||t.key!==`Enter`&&t.key!==` `||(t.preventDefault(),p(e.workspaceId)))},children:[(0,u.jsxs)(`span`,{className:`db-ws-head`,children:[(0,u.jsx)(`button`,{type:`button`,className:`db-ws-target${g?` is-target`:``}`,"data-db":`ws-target-toggle`,"aria-pressed":g,"aria-label":t(g?`wsTargetClear`:`wsTargetSet`),title:t(g?`wsTargetClear`:`wsTargetSet`),onClick:t=>{t.stopPropagation(),f(g?null:e.workspaceId)},onKeyDown:e=>e.stopPropagation(),children:(0,u.jsxs)(`svg`,{width:`12`,height:`12`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.9`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`circle`,{cx:`12`,cy:`12`,r:`6.5`}),(0,u.jsx)(`circle`,{cx:`12`,cy:`12`,r:`1.8`,fill:`currentColor`,stroke:`none`}),(0,u.jsx)(`path`,{d:`M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3`})]})}),(0,u.jsx)(`span`,{className:`db-ws-avatar`,"aria-hidden":!0,children:Ch(d)}),(0,u.jsx)(`span`,{className:`db-ws-name`,children:d}),(0,u.jsx)(`span`,{className:`db-spacer`}),a>0?(0,u.jsxs)(`span`,{className:`db-ws-live`,children:[(0,u.jsx)(`span`,{className:`db-dot is-running`}),a]}):null,h?(0,u.jsx)(`span`,{className:`db-ws-check`,"aria-hidden":!0,children:`✓`}):null]}),(0,u.jsx)(`span`,{className:`db-ws-path`,children:e.path}),(0,u.jsxs)(`span`,{className:`db-ws-foot`,children:[_.length>0?(0,u.jsx)(`span`,{className:`db-ws-dirs`,title:v,children:t(`wsDirsCount`,{n:_.length})}):null,(0,u.jsx)(`span`,{children:t(`workspaceSessions`,{n:n.length})}),c>0?(0,u.jsx)(`span`,{className:`db-ws-wait`,children:t(`railPending`,{n:c})}):null,(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`span`,{className:`db-ctx-mini`,"aria-hidden":!0,children:(0,u.jsx)(`span`,{className:`db-ctxfill`,style:{width:`${l}%`,background:Nm(l)}})}),(0,u.jsx)(`span`,{children:l>0?`${l}%`:`—`})]})]}),(0,u.jsx)(`button`,{type:`button`,className:`db-ws-more`,"aria-haspopup":`menu`,"aria-label":t(`wsManageOne`,{name:d}),title:t(`wsManageOne`,{name:d}),onClick:t=>{t.stopPropagation();let n=t.currentTarget.getBoundingClientRect();b({workspace:e,left:n.right,top:n.bottom+4})},children:`⋯`})]},e.workspaceId)})})})}),y===null?null:(0,u.jsx)(n_,{t,workspace:y.workspace,left:y.left,top:y.top,rootsSupported:h,onClose:()=>b(null),onAction:e=>{let t=y.workspace;b(null),v(e,t)}})]})}function n_(e){let{t,workspace:n,left:r,top:i,rootsSupported:a,onClose:o,onAction:s}=e,c=X(null),l=C_(),d=Math.min(Math.max(8,r-168),Math.max(8,l.width-168-8)),f=Math.min(Math.max(8,i),Math.max(8,l.height-132));return Y(()=>{let e=e=>{let t=e.target;t instanceof Node&&c.current?.contains(t)||o()},t=e=>{e.key===`Escape`&&o()};return document.addEventListener(`mousedown`,e),document.addEventListener(`keydown`,t),()=>{document.removeEventListener(`mousedown`,e),document.removeEventListener(`keydown`,t)}},[o]),em===null?null:em((0,u.jsxs)(`div`,{className:`db-openmenu db-wsmenu`,role:`menu`,ref:c,style:{left:d,top:f,width:168},onMouseDown:e=>e.stopPropagation(),children:[(0,u.jsx)(`div`,{className:`db-openmenu-head`,title:n.path,children:Sh(n)}),(0,u.jsx)(`button`,{type:`button`,role:`menuitem`,className:`db-openmenu-row`,onClick:()=>s(`rename`),children:t(`wsRename`)}),a?(0,u.jsx)(`button`,{type:`button`,role:`menuitem`,className:`db-openmenu-row`,onClick:()=>s(`roots`),children:t(`wsDirs`)}):null,(0,u.jsx)(`div`,{className:`db-openmenu-sep`}),(0,u.jsx)(`button`,{type:`button`,role:`menuitem`,className:`db-openmenu-row is-danger`,onClick:()=>s(`remove`),children:t(`wsRemove`)})]}),document.body)}function r_(e){let{t,folders:n,collapsed:r,query:i,onQuery:a,onToggle:o,onOpen:s}=e,c=n.reduce((e,t)=>e+t.threads.length,0),l=i.trim(),d=Qp(()=>{if(l.length===0)return n;let e=l.toLowerCase();return n.map(e=>({folder:e,score:fh(e.title,l)})).filter(t=>t.score>=0||t.folder.path.toLowerCase().includes(e)).sort((e,t)=>t.score-e.score).map(e=>e.folder)},[n,l]);return(0,u.jsxs)(`section`,{className:`db-zone db-folders${r?` is-collapsed`:``}`,children:[(0,u.jsx)(e_,{title:t(`filedZone`),count:c,glyph:(0,u.jsx)(Xg,{}),collapsed:r,onToggle:o,note:t(`filedHint`),children:(0,u.jsx)(Zg,{value:i,placeholder:t(`filedSearch`),clearLabel:t(`searchClear`),onChange:a})}),(0,u.jsx)(`div`,{className:`db-zone-body`,children:(0,u.jsx)(`div`,{className:`db-zone-inner`,children:d.length===0?(0,u.jsx)(`div`,{className:`db-ws-empty`,children:t(`searchEmptyFiled`)}):(0,u.jsx)(`div`,{className:`db-folder-row`,children:d.map(e=>(0,u.jsxs)(`button`,{type:`button`,className:`db-folder`,title:e.path||e.title,onClick:()=>s(e.workspaceId),children:[(0,u.jsx)(Xg,{size:16}),(0,u.jsxs)(`span`,{className:`db-folder-main`,children:[(0,u.jsx)(`span`,{className:`db-folder-name`,children:e.title}),(0,u.jsx)(`span`,{className:`db-folder-sub`,children:Pm(e.lastAt,t)})]}),(0,u.jsx)(`span`,{className:`db-folder-count`,children:e.threads.length},String(e.threads.length))]},e.workspaceId))})})})]})}function i_(e){let{t,folder:n,closing:r,onClose:i,onPick:a,onRestore:o}=e,[s,c]=Z(``),[l,d]=Z(1);Y(()=>{d(1)},[s]),Y(()=>{let e=e=>{e.key===`Escape`&&i()};return document.addEventListener(`keydown`,e),()=>document.removeEventListener(`keydown`,e)},[i]);let f=Qp(()=>{let e=s.trim();return e.length===0?n.threads:n.threads.map(t=>({thread:t,score:t.turns.reduce((t,n)=>Math.max(t,fh(n.task,e)),-1)})).filter(e=>e.score>=0).sort((e,t)=>t.score-e.score||(t.thread.filedAt??0)-(e.thread.filedAt??0)).map(e=>e.thread)},[n.threads,s]),p=Math.max(1,Math.ceil(f.length/20)),m=Math.min(l,p),h=f.slice((m-1)*20,m*20);return(0,u.jsx)(`div`,{className:`db-modal-mask${r?` is-closing`:``}`,onMouseDown:i,children:(0,u.jsxs)(`div`,{className:`db-modal`,role:`dialog`,"aria-modal":`true`,"aria-label":n.title,onMouseDown:e=>e.stopPropagation(),children:[(0,u.jsxs)(`header`,{className:`db-modal-head`,children:[(0,u.jsx)(`span`,{className:`db-modal-icon`,"aria-hidden":!0,children:(0,u.jsx)(Xg,{size:16})}),(0,u.jsxs)(`span`,{className:`db-modal-titles`,children:[(0,u.jsx)(`strong`,{children:n.title}),(0,u.jsx)(`span`,{children:s.trim().length>0?t(`folderSummary`,{n:n.threads.length,matched:f.length}):t(`folderCount`,{n:n.threads.length})})]}),(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`button`,{type:`button`,className:`db-modal-close`,"aria-label":t(`close`),onClick:i,children:`×`})]}),(0,u.jsxs)(`div`,{className:`db-modal-search`,children:[(0,u.jsxs)(`svg`,{width:`13`,height:`13`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.9`,strokeLinecap:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`circle`,{cx:`11`,cy:`11`,r:`6.5`}),(0,u.jsx)(`path`,{d:`m16 16 4.5 4.5`})]}),(0,u.jsx)(`input`,{autoFocus:!0,value:s,placeholder:t(`folderSearch`),"aria-label":t(`folderSearch`),onChange:e=>c(e.target.value)}),s.length>0?(0,u.jsx)(`button`,{type:`button`,"aria-label":t(`searchClear`),onClick:()=>c(``),children:`×`}):null]}),(0,u.jsx)(`div`,{className:`db-modal-grid`,children:h.length===0?(0,u.jsx)(`div`,{className:`db-modal-empty`,children:t(`folderSearchEmpty`)}):h.map(e=>(0,u.jsxs)(`div`,{className:`db-thumb`,children:[(0,u.jsxs)(`button`,{type:`button`,className:`db-thumb-open`,title:Th(e)?.task??e.title,onClick:()=>a(e),children:[(0,u.jsxs)(`span`,{className:`db-thumb-top`,children:[(0,u.jsx)(`span`,{className:`db-dot ${og(Ph(e))}`,"aria-hidden":!0}),(0,u.jsx)(`span`,{children:ag(Ph(e),t)}),(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`span`,{children:Pm(e.filedAt??e.updatedAt,t)})]}),(0,u.jsx)(`span`,{className:`db-thumb-title`,children:e.sessionTitle??e.title}),(0,u.jsx)(`span`,{className:`db-thumb-snippet`,children:Am(Th(e)?.report?ph(Th(e)?.report??``):Th(e)?.task??e.title,140)})]}),(0,u.jsx)(`button`,{type:`button`,className:`db-thumb-restore`,title:t(`restoreHint`),onClick:()=>o(e),children:t(`restore`)})]},e.id))}),(0,u.jsxs)(`footer`,{className:`db-modal-foot`,children:[(0,u.jsx)(`span`,{children:t(`pageOf`,{page:m,total:p})}),(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`button`,{type:`button`,className:`db-btn`,disabled:m<=1,onClick:()=>d(m-1),children:t(`pagePrev`)}),(0,u.jsx)(`button`,{type:`button`,className:`db-btn`,disabled:m>=p,onClick:()=>d(m+1),children:t(`pageNext`)})]})]})})}function a_(e){let{attachment:t,t:n}=e,[r,i]=Z(null),a=t.kind===`image`,o=a&&typeof t.thumb==`string`;Y(()=>{if(!r)return;let e=()=>i(null),t=t=>{t.key===`Escape`&&e()};return window.addEventListener(`scroll`,e,!0),window.addEventListener(`resize`,e),document.addEventListener(`keydown`,t),()=>{window.removeEventListener(`scroll`,e,!0),window.removeEventListener(`resize`,e),document.removeEventListener(`keydown`,t)}},[r]);let s=e=>{if(!e||!a)return;let t=e.getBoundingClientRect(),n=Math.min(Math.max(12,t.left-12),Math.max(12,window.innerWidth-340-12)),r=t.top>250;i({left:n,top:r?t.top-8:t.bottom+8,above:r})};return(0,u.jsxs)(u.Fragment,{children:[(0,u.jsxs)(`span`,{className:`db-attach-chip${a?` is-image`:``}`,title:`${t.name} · ${Bm(t.bytes)}`,role:a?`img`:void 0,"aria-label":a?`${t.name} · ${Bm(t.bytes)}`:void 0,onMouseEnter:e=>s(e.currentTarget),onMouseLeave:()=>i(null),children:[t.kind===`image`?(0,u.jsxs)(`svg`,{width:`11`,height:`11`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.8`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`rect`,{x:`3`,y:`4`,width:`18`,height:`16`,rx:`2`}),(0,u.jsx)(`circle`,{cx:`9`,cy:`10`,r:`1.6`}),(0,u.jsx)(`path`,{d:`m4 17 5-5 4 4 3-3 4 4`})]}):(0,u.jsxs)(`svg`,{width:`11`,height:`11`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.8`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`path`,{d:`M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z`}),(0,u.jsx)(`path`,{d:`M14 3v5h5`})]}),(0,u.jsx)(`span`,{className:`db-attach-name`,children:t.name})]}),r&&a?(0,u.jsxs)(`span`,{className:`db-preview${r.above?` is-above`:``}${o?``:` is-empty`}`,style:{left:r.left,top:r.top},role:`tooltip`,children:[o?(0,u.jsx)(`img`,{src:t.thumb,alt:t.name}):null,(0,u.jsxs)(`span`,{className:`db-preview-meta`,children:[(0,u.jsx)(`span`,{className:`db-preview-name`,children:t.name}),(0,u.jsx)(`span`,{children:Bm(t.bytes)})]}),o?null:(0,u.jsxs)(`span`,{className:`db-preview-note`,children:[n(`previewMissing`),(0,u.jsx)(`br`,{}),n(`previewMissingHint`)]})]}):null]})}function o_(e){let{t,anchor:n,title:r,percent:i,over:a,onCancel:o,onFork:s,onNew:c}=e,l=X(null),d=X(null),[f,p]=Z(void 0),m=X(!1);return Y(()=>{f===void 0||m.current||(m.current=!0,d.current?.focus({preventScroll:!0}))},[f]),Y(()=>{let e=()=>{let e=n.current?.getBoundingClientRect();if(e===void 0)return;let t=l.current?.getBoundingClientRect(),r=tm(e,t===void 0?null:{width:t.width});if(r===void 0)return;let i=t?.width??0,a=Math.round(Math.min(Math.max(e.left+e.width/2-r.left,14),Math.max(14,i-14)));p(e=>e!==void 0&&e.left===r.left&&e.top===r.top&&e.bottom===r.bottom&&e.arrow===a?e:{left:r.left,...r.top===void 0?{}:{top:r.top},...r.bottom===void 0?{}:{bottom:r.bottom},arrow:a})},t=window.requestAnimationFrame(e);return window.addEventListener(`scroll`,e,!0),window.addEventListener(`resize`,e),()=>{window.cancelAnimationFrame(t),window.removeEventListener(`scroll`,e,!0),window.removeEventListener(`resize`,e)}},[n]),Y(()=>{let e=e=>{let t=e.target;t instanceof Node&&l.current?.contains(t)!==!0&&n.current?.contains(t)!==!0&&o()},t=e=>{e.key===`Escape`&&(e.preventDefault(),o(),n.current?.focus())};return document.addEventListener(`mousedown`,e),document.addEventListener(`keydown`,t),()=>{document.removeEventListener(`mousedown`,e),document.removeEventListener(`keydown`,t)}},[n,o]),em===null?null:em((0,u.jsxs)(`div`,{className:`db-confirm${f?.top===void 0?` is-above`:` is-below`}`,ref:l,role:`dialog`,"aria-label":a?t(`forkConfirmAdvice`):t(`forkConfirmAsk`,{title:r}),style:f===void 0?{left:0,top:0,visibility:`hidden`}:{left:f.left,...f.top===void 0?{}:{top:f.top},...f.bottom===void 0?{}:{bottom:f.bottom}},children:[(0,u.jsx)(`span`,{className:`db-confirm-arrow`,style:{left:f?.arrow??16},"aria-hidden":!0}),(0,u.jsx)(`div`,{className:`db-confirm-text`,children:a?(0,u.jsxs)(u.Fragment,{children:[(0,u.jsx)(`span`,{children:t(`forkConfirmContext`,{percent:i??0})}),(0,u.jsx)(`strong`,{className:`db-confirm-warn`,children:t(`forkConfirmAdvice`)})]}):(0,u.jsx)(`span`,{children:t(`forkConfirmAsk`,{title:r})})}),(0,u.jsxs)(`div`,{className:`db-confirm-actions`,children:[(0,u.jsx)(`button`,{type:`button`,className:`db-confirm-btn`,ref:d,onClick:o,children:t(`confirmCancel`)}),a?(0,u.jsxs)(u.Fragment,{children:[(0,u.jsx)(`button`,{type:`button`,className:`db-confirm-btn is-danger`,onClick:s,children:t(`forkConfirmFork`)}),(0,u.jsx)(`button`,{type:`button`,className:`db-confirm-btn is-go`,onClick:c,children:t(`forkConfirmNew`)})]}):(0,u.jsx)(`button`,{type:`button`,className:`db-confirm-btn is-primary`,onClick:s,children:t(`forkConfirmFork`)})]})]}),document.body)}const s_={rows:{},observed:{}},c_={getSnapshot:()=>s_,subscribe:()=>()=>{}};function l_(e){return e?.status===`running`||e?.status===`stopping`}function u_(e,t){return e?.status===`running`?t(`jobsRunning`):e?.status===`stopping`?t(`jobsStopping`):e?.status===`completed`?t(`jobsDone`):e?.status===`killed`?t(`jobsKilled`):t(`jobsFailed`)}function d_(e){return l_(e)?`is-running`:e?.status===`completed`?`is-ok`:`is-error`}function f_(e){let{sessionId:t,board:n,t:r}=e,i=n.jobsService(),a=i?.state??c_,o=$p(Xp(e=>a.subscribe(e),[a]),Xp(()=>a.getSnapshot(),[a])),s=Array.isArray(o.rows[t])?o.rows[t]:[],[c,l]=Z(!1),d=X(null),f=X(null),[p,m]=Z(void 0);if(Y(()=>{if(!(!i||typeof i.watchRows!=`function`))try{return i.watchRows(t)}catch{return}},[i,t]),Y(()=>{if(!c)return;let e=e=>{let t=e.target;t instanceof Node&&d.current?.contains(t)!==!0&&f.current?.contains(t)!==!0&&l(!1)};return document.addEventListener(`mousedown`,e),()=>{document.removeEventListener(`mousedown`,e)}},[c]),Y(()=>{c||m(void 0)},[c]),Y(()=>{if(!c)return;let e=()=>{let e=d.current?.getBoundingClientRect()??null;if(e===null)return;let t=f.current?.getBoundingClientRect()??null,n=tm(e,t===null?null:{width:t.width});n!==void 0&&m(e=>e?.left===n.left&&e.top===n.top&&e.bottom===n.bottom&&e.maxHeight===n.maxHeight?e:n)},t=window.requestAnimationFrame(()=>{t=null,e()});return window.addEventListener(`scroll`,e,!0),window.addEventListener(`resize`,e),()=>{t!==null&&window.cancelAnimationFrame(t),window.removeEventListener(`scroll`,e,!0),window.removeEventListener(`resize`,e)}},[c]),s.length===0)return null;let h=s.filter(l_).length,g=s.length-h;return(0,u.jsxs)(`span`,{className:`db-jobs-wrap`,ref:d,children:[(0,u.jsxs)(`button`,{type:`button`,className:`db-jobs${c?` is-open`:``}`,"aria-haspopup":`dialog`,"aria-expanded":c,title:r(`jobsTitle`,{running:h,done:g}),onClick:()=>l(e=>!e),onKeyDown:e=>{e.key===`Escape`&&l(!1)},children:[h>0?(0,u.jsxs)(`span`,{className:`db-jobs-count`,children:[(0,u.jsx)(`span`,{className:`db-dot is-running`,"aria-hidden":!0}),h]}):null,g>0?(0,u.jsxs)(`span`,{className:`db-jobs-count`,children:[(0,u.jsx)(`span`,{className:`db-dot is-ok`,"aria-hidden":!0}),g]}):null]}),c&&em!==null?em((0,u.jsxs)(`div`,{className:`db-popup is-wide db-jobs-pop`,ref:f,role:`dialog`,"aria-label":r(`jobsBadge`),style:p===void 0?{left:0,top:0,visibility:`hidden`}:{left:p.left,...p.top===void 0?{}:{top:p.top},...p.bottom===void 0?{}:{bottom:p.bottom},maxHeight:p.maxHeight},onKeyDown:e=>{e.key===`Escape`&&(e.preventDefault(),l(!1),d.current?.querySelector(`.db-jobs`)?.focus())},children:[(0,u.jsxs)(`div`,{className:`db-jobs-pop-head`,children:[(0,u.jsx)(`span`,{className:`db-jobs-pop-title`,children:r(`jobsPanelTitle`,{n:s.length})}),(0,u.jsx)(`span`,{className:`db-spacer`}),h>0?(0,u.jsx)(`button`,{type:`button`,className:`db-jobs-stop-all`,title:r(`jobsStopAllHint`),onClick:()=>{n.stopJobs(t,s)},children:r(`jobsStopAll`)}):null]}),(0,u.jsx)(`ul`,{className:`db-jobs-list`,children:s.map(e=>(0,u.jsx)(p_,{row:e,observed:o.observed[String(e.id)],jobs:i,sessionId:t,board:n,t:r},String(e.id)))})]}),document.body):null]})}function p_(e){let{row:t,observed:n,jobs:r,sessionId:i,board:a,t:o}=e,[s,c]=Z(!1),l=l_(t);P_(l),Y(()=>{if(!(!s||!r||typeof r.observe!=`function`))try{return r.observe(i,t.id)}catch{return}},[s,r,i,t.id]);let d=typeof n?.text==`string`?n.text:``;return(0,u.jsxs)(`li`,{className:`db-job`,"data-status":t.status,children:[(0,u.jsxs)(`div`,{className:`db-job-head`,children:[(0,u.jsx)(`span`,{className:`db-dot ${d_(t)}`,"aria-hidden":!0}),(0,u.jsx)(`span`,{className:`db-job-label`,title:t.label,children:t.label}),(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`span`,{className:`db-job-status`,children:u_(t,o)}),l?(0,u.jsx)(`button`,{type:`button`,className:`db-job-stop`,title:o(`jobsStop`),onClick:()=>{a.stopJob(i,String(t.id))},children:o(`jobsStop`)}):null]}),(0,u.jsxs)(`div`,{className:`db-job-meta`,children:[(0,u.jsx)(`span`,{children:l?o(`jobsElapsed`,{time:Fm(t.startedAt)}):typeof t.detail==`string`?t.detail:``}),typeof t.progress==`string`&&t.progress.length>0?(0,u.jsx)(`span`,{className:`db-job-progress`,children:t.progress}):null,(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`button`,{type:`button`,className:`db-job-toggle`,"aria-expanded":s,onClick:()=>c(e=>!e),children:o(s?`jobsCollapseOutput`:`jobsExpandOutput`)})]}),s?(0,u.jsxs)(`pre`,{className:`db-job-out`,children:[n?.gapBefore===!0?`${o(`jobsNoOutput`)}\n`:``,d.length>0?d:o(`jobsNoOutput`)]}):null]})}const m_=new Set([`png`,`jpg`,`jpeg`,`webp`,`gif`,`avif`,`bmp`,`ico`,`svg`]),h_=new Set([`mp4`,`webm`,`mov`,`m4v`,`ogv`,`ogg`]);function g_(e){let t=e.split(/[\\/]/u).pop()??e,n=t.lastIndexOf(`.`);return n<0?``:t.slice(n+1).toLowerCase()}function __(e){let t=g_(e);return m_.has(t)?`image`:h_.has(t)?`video`:`text`}function v_(e){let t=e.split(/[\\/]/u);return t[t.length-1]||e}function y_(e){return e.length===0?[]:(e.endsWith(`
`)?e.slice(0,-1):e).split(`
`)}function b_(e,t){let n=y_(e??``),r=y_(t);if(n.length===0)return r.map(e=>({kind:`add`,text:e}));if(r.length===0)return n.map(e=>({kind:`del`,text:e}));if(n.length*r.length>25e4)return[...n.map(e=>({kind:`del`,text:e})),...r.map(e=>({kind:`add`,text:e}))];let i=n.length+1,a=r.length+1,o=Array.from({length:i},()=>new Uint16Array(a));for(let e=n.length-1;e>=0;--e)for(let t=r.length-1;t>=0;--t)o[e][t]=n[e]===r[t]?o[e+1][t+1]+1:Math.max(o[e+1][t],o[e][t+1]);let s=[],c=0,l=0;for(;c<n.length&&l<r.length;)n[c]===r[l]?(s.push({kind:`same`,text:n[c]}),c+=1,l+=1):o[c+1][l]>=o[c][l+1]?(s.push({kind:`del`,text:n[c]}),c+=1):(s.push({kind:`add`,text:r[l]}),l+=1);for(;c<n.length;)s.push({kind:`del`,text:n[c]}),c+=1;for(;l<r.length;)s.push({kind:`add`,text:r[l]}),l+=1;return s}const x_={loading:!0,failed:!1,complete:!1,coarse:!1,hunks:[]},S_=[`n`,`s`,`e`,`w`,`ne`,`nw`,`se`,`sw`];function C_(){return typeof window>`u`?{width:1440,height:900}:{width:window.innerWidth,height:window.innerHeight}}function w_(e,t,n){return Math.min(Math.max(e,t),Math.max(t,n))}function T_(e){let t=e.viewerPrefs(),n=C_(),r=w_(t.width??Math.round(n.width*.88),720,n.width-16),i=w_(t.height??Math.round(n.height*.92),480,n.height-16);return{left:Math.round((n.width-r)/2),top:Math.round((n.height-i)/2),width:r,height:i}}function E_(e){let t=[],n=typeof e?.newStart==`number`?e.newStart:1,r=Array.isArray(e?.lines)?e.lines:[];for(let e of r){let r=String(e??``),i=r.slice(0,1);i===`+`?(t.push({kind:`add`,text:r.slice(1),newLine:n}),n+=1):i===`-`?t.push({kind:`del`,text:r.slice(1)}):(t.push({kind:`same`,text:r.slice(1),newLine:n}),n+=1)}return t}function D_(e){return e?.kind!==`text`||!Array.isArray(e.hunks)?{...x_,loading:!1,complete:!0}:{loading:!1,failed:!1,complete:!0,coarse:e.coarse===!0,hunks:e.hunks.map(t=>({path:typeof e.display==`string`?e.display:String(e.path??``),rows:E_(t)}))}}function O_(e){return{loading:!1,failed:!1,complete:!0,coarse:!1,hunks:e.map(e=>{let t=[],n=1;for(let r of b_(typeof e?.oldText==`string`?e.oldText:null,String(e?.newText??``))){if(r.kind===`del`){t.push({kind:`del`,text:r.text});continue}t.push({kind:r.kind===`add`?`add`:`same`,text:r.text,newLine:n}),n+=1}return{path:String(e?.path??``),rows:t}})}}function k_(e){let t=[];for(let n of e.hunks){let e=n.rows.find(e=>e.kind!==`same`&&e.newLine!==void 0);e?.newLine!==void 0&&t[t.length-1]!==e.newLine&&t.push(e.newLine)}return t}function A_(e){let{sessionId:t,path:n,line:r,agentTurn:i,promptSeq:a,changes:o,board:s,t:c,onClose:l,onMenu:d}=e,[f,p]=Z(n),m=__(f),[h,g]=Z({loading:!0}),[_,v]=Z({lines:[],eof:!1,next:1,pages:0,loading:m===`text`}),y=X(_);y.current=_;let[b,x]=Z(`content`),[S,C]=Z(x_),w=X(null),T=X(null),[E,D]=Z(()=>T_(s)),O=X(E);O.current=E;let[k,A]=Z(()=>w_(s.viewerPrefs().listWidth??220,160,420)),j=X(k);j.current=k;let[M,N]=Z(!1),[P,ee]=Z(``),[te,ne]=Z(0),[re,ie]=Z(0),ae=X(null),oe=X([]),se=X({open:!1,query:``,at:0});se.current={open:M,query:P,at:re};let ce=Xp((e,t)=>{let n=w.current,r=n===null?[]:Cd(n,e,vd);oe.current=r;let i=r.length===0?0:Math.min(Math.max(t,0),r.length-1);ne(r.length),ie(i),bd(r,i);let a=r[i];n!==null&&a!==void 0&&wd(n,a)},[]),le=Xp(()=>{let e=w.current,t=window.getSelection(),n=t!==null&&e!==null&&t.anchorNode!==null&&e.contains(t.anchorNode)?t.toString().replace(/\s+/gu,` `).trim().slice(0,80):``;N(!0),ee(n),ce(n,0),window.requestAnimationFrame(()=>{ae.current?.focus(),ae.current?.select()})},[ce]),ue=Xp(e=>{N(!1),ne(0),ie(0),oe.current=[],bd([],0),e&&T.current?.focus()},[]),F=Xp(e=>{let t=oe.current;if(t.length===0)return;let n=(se.current.at+e+t.length)%t.length;ie(n),bd(t,n);let r=w.current,i=t[n];r!==null&&i!==void 0&&wd(r,i)},[]),de=Xp(e=>{ee(e),ce(e,0)},[ce]);Y(()=>{let e=new AbortController;return g({loading:!0}),s.workspaceFileStat(t,f,e.signal).then(t=>{e.signal.aborted||g({loading:!1,...typeof t?.absolutePath==`string`?{absolutePath:t.absolutePath}:{},...typeof t?.bytes==`number`?{bytes:t.bytes}:{}})}).catch(t=>{e.signal.aborted||g({loading:!1,error:km(t)})}),()=>e.abort()},[s,t,f]);let fe=X(Promise.resolve());Y(()=>{if(m!==`text`)return;let e=new AbortController,n={lines:[],eof:!1,next:1,pages:0,loading:!0};return y.current=n,v(n),fe.current=s.workspaceFilePage(t,f,1,e.signal).then(t=>{if(e.signal.aborted)return;let n=typeof t?.text==`string`?t.text:``,r=n.length>0?n.split(`
`):[],i={lines:r,eof:t?.eof!==!1,next:1+r.length,pages:1,loading:!1};y.current=i,v(i)}).catch(t=>{if(e.signal.aborted)return;let n={lines:[],eof:!0,next:1,pages:0,loading:!1,error:km(t)};y.current=n,v(n)}).then(()=>void 0,()=>void 0),()=>e.abort()},[s,t,f,m]);let I=Xp(async e=>{await fe.current;let n=y.current;for(;!n.eof&&n.next<=e&&n.pages<10;){let e=await s.workspaceFilePage(t,f,n.next),r=typeof e?.text==`string`?e.text:``,i=r.length>0?r.split(`
`):[];n={lines:[...n.lines,...i],eof:e?.eof!==!1,next:n.next+i.length,pages:n.pages+1,loading:!1},y.current=n,v(n)}return n},[s,t,f]),pe=Xp(()=>{_.loading||_.eof||(v(e=>({...e,loading:!0})),I(_.next).catch(e=>{v(t=>({...t,loading:!1,error:km(e)}))}))},[I,_.eof,_.loading,_.next]);Y(()=>{if(m!==`text`)return;let e=!1;C(x_);let n=o===void 0?-1:o.files.findIndex(e=>yg(e.path,f));return o!==void 0&&n>=0?(s.readChangesDiff(t,o.seq,n).then(t=>{if(e)return;let n=t===void 0?{...x_,loading:!1,failed:!0}:D_(t);C(n),r===void 0&&x(n.hunks.length>0?`diff`:`content`)}).catch(()=>{e||C({...x_,loading:!1,failed:!0})}),()=>{e=!0}):(s.turnDiffs(t,i,a).then(({files:t})=>{if(e)return;let n=[];for(let e of vg(f)){let r=[...t.keys()].find(t=>yg(t,e));if(r!==void 0){n.push(...t.get(r)??[]);break}}let i=O_(n);C(i),r===void 0&&x(i.hunks.length>0?`diff`:`content`)}).catch(()=>{e||C({...x_,loading:!1,failed:!0})}),()=>{e=!0})},[s,t,f,i,a,m,o,r]);let me=X(null),L=f===n?r:void 0,he=X(b);he.current=b;let ge=Xp(()=>{let e=me.current;if(e===null||he.current!==`content`)return;let t=w.current;if(t===null)return;let n=y.current,r=t.querySelectorAll(`.line`),i=r[e-1];if(i===void 0){if(r.length===0&&n.lines.length>0){me.current=null;let r=(e-1)/n.lines.length;t.scrollTo({top:Math.round(r*t.scrollHeight),behavior:`smooth`});return}if(!n.eof)return;me.current=null;return}me.current=null;let a=i.getBoundingClientRect().top-t.getBoundingClientRect().top+t.scrollTop-t.clientHeight/3;t.scrollTo({top:Math.max(0,a),behavior:`smooth`}),i.classList.add(`is-view-line`),window.setTimeout(()=>{i.classList.remove(`is-view-line`)},1400)},[]);Y(()=>{ge()},[_.lines,_.pages,b,ge]);let _e=Xp(async e=>{if(m!==`text`)return;let t=Math.max(1,Math.floor(e));x(`content`),me.current=t;let n=await I(t);me.current===t&&n.eof&&n.lines.length<t&&(me.current=Math.max(1,n.lines.length)),v(e=>({...e})),window.requestAnimationFrame(()=>{window.requestAnimationFrame(ge)})},[m,I,ge]);Y(()=>{L!==void 0&&_e(L)},[L,_e,f]),Y(()=>{if(b!==`diff`||S.hunks.length===0)return;let e=window.requestAnimationFrame(()=>{e=0;let t=w.current,n=t?.querySelector(`[data-diff-row="add"], [data-diff-row="del"]`);if(t==null||n==null)return;let r=n.getBoundingClientRect().top-t.getBoundingClientRect().top+t.scrollTop-24;t.scrollTo({top:Math.max(0,r),behavior:`smooth`})});return()=>{e!==0&&window.cancelAnimationFrame(e)}},[b,S]);let ve=Qp(()=>k_(S),[S]),[ye,be]=Z(0),xe=Xp(e=>{if(ve.length===0)return;let t=(ye+e+ve.length)%ve.length;be(t);let n=ve[t];n!==void 0&&_e(n)},[ye,ve,_e]);Y(()=>{if(!M)return;let e=w.current;if(e===null)return;let t=Cd(e,se.current.query,vd);oe.current=t;let n=t.length===0?0:Math.min(se.current.at,t.length-1);ne(t.length),ie(n),bd(t,n)},[M,P,b,_.lines,S]);let Se=Xp(e=>{yg(e,f)||(me.current=null,be(0),p(e),ne(0),ie(0),oe.current=[],bd([],0),x(`content`),window.requestAnimationFrame(()=>{let e=w.current;e!==null&&(e.scrollTop=0)}))},[f]),Ce=Xp((e,t)=>{e.preventDefault(),e.stopPropagation();let n={x:e.clientX,y:e.clientY,rect:O.current},r=e=>{let r=e.clientX-n.x,i=e.clientY-n.y,a=C_(),o=n.rect.width+(t.includes(`e`)?r:t.includes(`w`)?-r:0),s=n.rect.height+(t.includes(`s`)?i:t.includes(`n`)?-i:0);o=w_(o,720,a.width-16),s=w_(s,480,a.height-16);let c=t.includes(`w`)?n.rect.left+n.rect.width-o:n.rect.left,l=t.includes(`n`)?n.rect.top+n.rect.height-s:n.rect.top;D({left:w_(c,8,a.width-o-8),top:w_(l,8,a.height-s-8),width:o,height:s})},i=()=>{window.removeEventListener(`pointermove`,r),window.removeEventListener(`pointerup`,i);let e=O.current;s.setViewerPrefs({width:e.width,height:e.height})};window.addEventListener(`pointermove`,r),window.addEventListener(`pointerup`,i)},[s]),we=Xp(e=>{e.preventDefault(),e.stopPropagation();let t=e.clientX,n=j.current,r=e=>{let r=w_(n+(e.clientX-t),160,420);j.current=r,A(r)},i=()=>{window.removeEventListener(`pointermove`,r),window.removeEventListener(`pointerup`,i),s.setViewerPrefs({listWidth:j.current})};window.addEventListener(`pointermove`,r),window.addEventListener(`pointerup`,i)},[s]);Y(()=>{T.current?.focus()},[]);let R=h.absolutePath===void 0?void 0:hg(h.absolutePath),Te=_.lines.join(`
`),Ee=S.loading?c(`filePreviewLoading`):S.failed?c(`filePreviewDiffFailed`):S.complete?c(`filePreviewNoDiff`):c(`filePreviewUnknownWindow`),De=o===void 0?[]:o.files,Oe=De.find(e=>yg(e.path,f)),ke=Oe?.binary===!0||Oe?.oversized===!0,Ae=m===`text`;return(0,u.jsx)(`div`,{className:`db-modal-mask`,onMouseDown:l,children:(0,u.jsxs)(`div`,{ref:T,className:`db-modal db-view`,role:`dialog`,"aria-modal":`true`,"aria-label":v_(f),tabIndex:-1,style:{left:E.left,top:E.top,width:E.width,height:E.height},onMouseDown:e=>e.stopPropagation(),onKeyDown:e=>{if(e.key===`Escape`){e.preventDefault(),e.stopPropagation(),M?ue(!0):l();return}(e.metaKey||e.ctrlKey)&&!e.altKey&&e.key.toLowerCase()===`f`&&(e.preventDefault(),le())},children:[(0,u.jsxs)(`header`,{className:`db-modal-head`,children:[(0,u.jsx)(`span`,{className:`db-modal-icon is-file`,"aria-hidden":!0,children:(0,u.jsxs)(`svg`,{width:`15`,height:`15`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.7`,strokeLinecap:`round`,strokeLinejoin:`round`,children:[(0,u.jsx)(`path`,{d:`M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z`}),(0,u.jsx)(`path`,{d:`M14 3v5h5`})]})}),(0,u.jsxs)(`span`,{className:`db-modal-titles`,children:[(0,u.jsx)(`strong`,{title:f,children:v_(f)}),(0,u.jsx)(`span`,{title:f,children:h.absolutePath??f})]}),(0,u.jsx)(`span`,{className:`db-spacer`}),Ae?(0,u.jsxs)(`div`,{className:`db-view-tabs`,role:`tablist`,children:[(0,u.jsx)(`button`,{type:`button`,role:`tab`,"aria-selected":b===`diff`,className:`db-view-tab${b===`diff`?` is-active`:``}`,onClick:()=>x(`diff`),children:S.hunks.length>0?c(`filePreviewDiffN`,{n:S.hunks.length}):c(`filePreviewDiff`)}),(0,u.jsx)(`button`,{type:`button`,role:`tab`,"aria-selected":b===`content`,className:`db-view-tab${b===`content`?` is-active`:``}`,onClick:()=>x(`content`),children:c(`filePreviewContent`)})]}):null,m===`text`?(0,u.jsxs)(`button`,{type:`button`,className:`db-view-open`,title:c(`openMenuOpenWith`),"aria-label":c(`openMenuOpenWith`),onClick:e=>{let t=e.currentTarget.getBoundingClientRect();d(f,{x:t.right-248,y:t.bottom+4})},children:[(0,u.jsxs)(`svg`,{width:`11`,height:`11`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`2`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`path`,{d:`M15 4h5v5`}),(0,u.jsx)(`path`,{d:`M20 4l-7 7`}),(0,u.jsx)(`path`,{d:`M19 14v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5`})]}),(0,u.jsx)(`span`,{"aria-hidden":!0,children:`▾`})]}):null,(0,u.jsx)(`button`,{type:`button`,className:`db-modal-close`,"aria-label":c(`filePreviewClose`),onClick:l,children:`×`})]}),M?(0,u.jsxs)(`div`,{className:`db-view-find`,role:`search`,children:[(0,u.jsx)(`input`,{ref:ae,type:`text`,spellCheck:!1,autoComplete:`off`,placeholder:c(`viewFindPlaceholder`),"aria-label":c(`viewFindPlaceholder`),value:P,onChange:e=>de(e.target.value),onKeyDown:e=>{if(e.key===`Escape`){e.preventDefault(),e.stopPropagation(),ue(!0);return}if(e.key===`Enter`){e.preventDefault(),e.stopPropagation(),F(e.shiftKey?-1:1);return}(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()===`f`&&(e.preventDefault(),ae.current?.select())}}),(0,u.jsx)(`span`,{className:`db-view-find-count`,"aria-live":`polite`,children:P.length===0?``:te===0?c(`viewFindNone`):`${re+1}/${te}`}),(0,u.jsx)(`button`,{type:`button`,className:`db-view-find-btn`,title:c(`viewFindPrev`),"aria-label":c(`viewFindPrev`),disabled:te===0,onClick:()=>F(-1),children:`↑`}),(0,u.jsx)(`button`,{type:`button`,className:`db-view-find-btn`,title:c(`viewFindNext`),"aria-label":c(`viewFindNext`),disabled:te===0,onClick:()=>F(1),children:`↓`}),(0,u.jsx)(`button`,{type:`button`,className:`db-view-find-btn`,title:c(`viewFindClose`),"aria-label":c(`viewFindClose`),onClick:()=>ue(!0),children:`×`})]}):null,(0,u.jsxs)(`div`,{className:`db-view-main`,children:[De.length>0?(0,u.jsxs)(`aside`,{className:`db-view-files`,style:{width:k},"aria-label":c(`filePreviewListTitle`,{n:o?.total??De.length}),children:[(0,u.jsx)(`div`,{className:`db-view-files-head`,children:c(`filePreviewListTitle`,{n:o?.total??De.length})}),(0,u.jsx)(`div`,{className:`db-view-files-list`,children:De.map(e=>(0,u.jsxs)(`button`,{type:`button`,className:`db-view-file${yg(e.path,f)?` is-active`:``}`,title:e.display,onClick:()=>Se(e.path),children:[(0,u.jsx)(`span`,{className:`db-view-file-name`,children:v_(e.path)}),(0,u.jsx)(`span`,{className:`db-view-file-path`,children:e.display}),(0,u.jsxs)(`span`,{className:`db-view-file-counts`,children:[(0,u.jsx)(`span`,{className:`is-add`,children:`+${e.added}`}),(0,u.jsx)(`span`,{className:`is-del`,children:`−${e.deleted}`})]})]},e.path))})]}):null,De.length>0?(0,u.jsx)(`div`,{className:`db-view-list-grip`,role:`separator`,"aria-orientation":`vertical`,onPointerDown:we,onMouseDown:e=>e.stopPropagation()}):null,(0,u.jsx)(`div`,{className:`db-view-body`,ref:w,children:h.error===void 0?m===`image`?R===void 0?(0,u.jsx)(`div`,{className:`db-view-note`,children:c(`filePreviewLoading`)}):(0,u.jsx)(`img`,{className:`db-view-media`,src:R,alt:f}):m===`video`?R===void 0?(0,u.jsx)(`div`,{className:`db-view-note`,children:c(`filePreviewLoading`)}):(0,u.jsx)(`video`,{className:`db-view-media`,src:R,controls:!0,preload:`metadata`}):b===`diff`?S.hunks.length===0?(0,u.jsxs)(`div`,{className:`db-view-note`,children:[(0,u.jsx)(`strong`,{children:ke?c(`filePreviewBinary`):Ee}),ke?null:(0,u.jsx)(`span`,{className:`db-view-hint`,children:c(`filePreviewDiffHint`)})]}):(0,u.jsx)(`div`,{className:`db-diff`,role:`region`,"aria-label":c(`filePreviewDiff`),children:S.hunks.map((e,t)=>(0,u.jsxs)(`div`,{className:`db-diff-hunk`,children:[(0,u.jsxs)(`div`,{className:`db-diff-head`,children:[(0,u.jsx)(`span`,{title:e.path,children:e.path}),S.hunks.length>1?(0,u.jsx)(`span`,{children:`${t+1}/${S.hunks.length}`}):null]}),(0,u.jsx)(`div`,{className:`db-diff-rows`,children:e.rows.map((e,t)=>(0,u.jsxs)(`div`,{className:`db-diff-row is-${e.kind}`,"data-diff-row":e.kind===`same`?void 0:e.kind,children:[(0,u.jsx)(`span`,{className:`db-diff-mark`,"aria-hidden":!0,children:e.kind===`add`?`+`:e.kind===`del`?`−`:` `}),(0,u.jsx)(`span`,{className:`db-diff-text`,children:e.text})]},t))})]},`${e.path}-${t}`))}):_.loading?(0,u.jsx)(`div`,{className:`db-view-note`,children:c(`filePreviewLoading`)}):_.error===void 0?_.lines.length===0?(0,u.jsx)(`div`,{className:`db-view-note`,children:c(`filePreviewBinary`)}):lg===null?(0,u.jsx)(`pre`,{className:`db-code db-view-code`,children:Te}):(0,u.jsx)(lg,{code:Te,lang:ug?.(f),lineNumbers:!0,copyLabel:c(`mdCopy`),copiedLabel:c(`mdCopied`),showHeader:!1}):(0,u.jsx)(`div`,{className:`db-view-note`,children:c(`filePreviewFailed`,{message:_.error})}):(0,u.jsxs)(`div`,{className:`db-view-note`,children:[(0,u.jsx)(`strong`,{children:c(`filePreviewFailed`,{message:h.error})}),(0,u.jsx)(`span`,{className:`db-view-hint`,children:c(`filePreviewTried`,{paths:vg(f,s.sessionCwd(t)).join(` · `)})}),s.sessionCwd(t)===void 0?null:(0,u.jsx)(`span`,{className:`db-view-hint`,children:c(`filePreviewWorkspace`,{cwd:s.sessionCwd(t)})})]})})]}),(0,u.jsxs)(`footer`,{className:`db-modal-foot`,children:[(0,u.jsx)(`span`,{children:c(`filePreviewLines`,{n:_.lines.length})}),L===void 0?null:(0,u.jsxs)(`span`,{children:[`:`,L]}),Oe===void 0?null:(0,u.jsxs)(`span`,{className:`db-changes-tally`,children:[(0,u.jsx)(`span`,{className:`is-add`,children:`+${Oe.added}`}),(0,u.jsx)(`span`,{className:`is-del`,children:`−${Oe.deleted}`})]}),(0,u.jsx)(`span`,{className:`db-spacer`}),Ae&&b===`content`&&ve.length>0?(0,u.jsxs)(`span`,{className:`db-view-nav`,role:`group`,"aria-label":c(`filePreviewChangeNav`),children:[(0,u.jsx)(`button`,{type:`button`,className:`db-view-find-btn`,title:c(`filePreviewChangePrev`),"aria-label":c(`filePreviewChangePrev`),onClick:()=>xe(-1),children:`↑`}),(0,u.jsx)(`span`,{className:`db-view-nav-count`,children:`${Math.min(ye+1,ve.length)}/${ve.length}`}),(0,u.jsx)(`button`,{type:`button`,className:`db-view-find-btn`,title:c(`filePreviewChangeNext`),"aria-label":c(`filePreviewChangeNext`),onClick:()=>xe(1),children:`↓`})]}):null,Ae&&b===`content`&&!_.eof&&_.pages<10?(0,u.jsx)(`button`,{type:`button`,className:`db-btn`,disabled:_.loading,onClick:pe,children:c(`filePreviewMore`)}):null,(0,u.jsx)(`button`,{type:`button`,className:`db-btn`,onClick:l,children:c(`close`)})]}),S_.map(e=>(0,u.jsx)(`div`,{className:`db-view-resize is-${e}`,onPointerDown:t=>Ce(t,e),onMouseDown:e=>e.stopPropagation(),"aria-hidden":!0},e))]})})}function j_(e){let t=`is-focus-flash`,n=()=>{e.classList.remove(t)};n(),e.offsetWidth,e.classList.add(t);let r=window.setTimeout(()=>{n()},1400),i=()=>{window.clearTimeout(r),n()};return e.addEventListener(`animationend`,i,{once:!0}),()=>{e.removeEventListener(`animationend`,i),window.clearTimeout(r),n()}}function M_(e){let{thread:t,sessions:n,board:r,t:i,models:a,modelDefault:o,permissions:s,permissionDefault:c,agents:l,suggestNewAbove:d,focus:f,replyFold:p,repliesFolded:m,drag:h,onPreviewFile:g,onFileMenu:_,onOpenLink:v,onSelectWorkspace:y,onReuse:b,onQuote:x}=e,S=t.sessionId?n.byId[t.sessionId]:void 0,C=(t.sessionId?zg(n,t.sessionId):null)??t.agentPreset,w=C===void 0?``:Sm(i,`agent`,C,l?.find(e=>e.id===C)?.name),T=Lg(n,t.sessionId,o),E=Rg(n,t.sessionId),D=r.pendingFor(t),O=r.pendingElsewhere(t),k=O?r.ownerOf(t.sessionId):void 0,A=`reply:${t.id}`,j=r.draftOf(A),M=Hg(r,i,j?.attachments),[N,P]=Z(j?.open===!0),[ee,te]=Z(j?.text??``),ne=mg(j?.quotes??[],j?.text??``),[re,ie]=Z(!1),[ae,oe]=Z({}),[se,ce]=Z(!1),le=e=>{let n=t.sessionId;n!==void 0&&(oe(t=>({...t,...e})),ce(!0),r.setSessionControls(n,e).catch(()=>!1).then(e=>{ce(!1),e||oe({})}))},[ue,F]=Z(()=>r.allTurnsOf(t)??!1);Y(()=>{r.setAllTurns(t,ue)},[r,t,ue]);let[de,fe]=Z(!1),[I,pe]=Z(!1),me=X(null),L=X(null),he=X(null),ge=X(null),_e=f!==null&&f.threadId===t.id;Y(()=>{if(!_e)return;let e=L.current;if(e===null)return;let t=f.queue===!0||f.turnId===void 0?null:e.querySelector(`[data-turn-id="${f.turnId}"]`),n=f.queue===!0?e.querySelector(`[data-db-queue]`):t,r=n??e;return typeof r.scrollIntoView==`function`&&r.scrollIntoView({block:n===null?`nearest`:`center`,behavior:`smooth`}),j_(r)},[_e,f]);let ve=f===null||_e?0:f.nonce,ye=Math.max(ve,p),be=h?.dragging===!0;Y(()=>{be&&F(!1)},[be]);let xe=ve<p&&m===!1;Y(()=>{if(ee.trim().length===0&&M.attachments.length===0&&!N){r.clearDraft(A);return}r.saveDraft(A,{text:ee,attachments:M.attachments,open:N})},[r,A,ee,M.attachments,N]);let Se=Mm(S),Ce=Ah(t),we=jh(t),R=we[we.length-1],Te=Ph(t),Ee=Lh(t),De=Fh(t),Oe=De??R,ke=!!t.sessionId&&D===void 0,Ae=Se!==null&&Se.percent>=d,je=jm(S),Me=je??t.sessionTitle,Ne=Me??t.title,z=Me!==void 0&&Me!==t.title?t.title:void 0,Pe=X(()=>void 0);Pe.current=M.addFiles,Y(()=>{let e=nm?.browser;if(!(!e||!N))return e.registerTarget({key:`reply:${t.id}`,label:i(`browserReplyTarget`,{title:Ne}),input:he,addFiles:e=>Pe.current(e)})},[N,i,t.id,Ne]);let Fe=Math.max(0,we.length-1),B=new Set;if(R&&B.add(R),R&&!Dh(R))for(let e of we)Dh(e)&&B.add(e);let Ie=Mh(ue?we:we.filter(e=>B.has(e))),V=Mh(we),Le=we.length>=2,[Re,H]=Z(()=>V[0]?.id??null),[ze,Be]=Z(null),Ve=X(null),He=e=>{Ie.some(t=>t.id===e)||F(!0),Be(t=>({id:e,nonce:(t?.nonce??0)+1}))};Y(()=>{if(ze===null||Ve.current===ze)return;let e=L.current?.querySelector(`[data-turn-id="${ze.id}"]`);if(e!=null)return Ve.current=ze,e.scrollIntoView({block:`center`,behavior:L_()}),j_(e)},[ze,Ie.length]),Y(()=>{if(!Le)return;let e=L.current,t=e?.closest(`.db-feed`);if(e==null||t==null)return;let n=0,r=()=>{n=0;let r=t.getBoundingClientRect();if(r.height<=0)return;let i=e.getBoundingClientRect();i.bottom<r.top||i.top>r.bottom||H(pp([...e.querySelectorAll(`[data-turn-id]`)].map(e=>({id:e.dataset.turnId??``,bottom:e.getBoundingClientRect().bottom-r.top})),Math.min(96,r.height*.2)))},i=()=>{n===0&&(n=window.requestAnimationFrame(r))};return r(),t.addEventListener(`scroll`,i,{passive:!0}),()=>{t.removeEventListener(`scroll`,i),n!==0&&window.cancelAnimationFrame(n)}},[Le,Ie.length]);let Ue=X(ue);Y(()=>{if(Ue.current===ue||(Ue.current=ue,ue||be))return;let e=L.current,t=e?.closest(`.db-feed`);if(e==null||t==null)return;let n=window.requestAnimationFrame(()=>{let n=e.getBoundingClientRect(),r=t.getBoundingClientRect();n.top>=r.top||n.bottom<=r.top||e.scrollIntoView({block:`start`})});return()=>window.cancelAnimationFrame(n)},[ue,be]),Y(()=>{N&&r.ensureProjections(t.sessionId)},[r,N,t.sessionId]),Y(()=>{r.ensureProjections(t.sessionId)},[r,t.sessionId]),Y(()=>{r.ensureContext(t.sessionId)},[r,t.sessionId]),Y(()=>{je===void 0||t.sessionTitle===je||r.adoptSessionTitle(t,je)},[r,t,je]);let We=e=>{if(!(e===`model`?(a?.length??0)>0:(s?.length??0)>0)){r.notify(i(e===`model`?`modelUnavailable`:`permissionUnavailable`));return}r.notify(i(`cardSetupMoved`))},Ge=Z_({t:i,board:r,input:he,workspaceId:t.workspaceId,commandSessionId:t.sessionId??``,commandReady:t.sessionId!==void 0&&t.workspaceId.length>0,resolveCommandSession:async()=>t.sessionId??null,attachments:M.attachments,openModel:()=>We(`model`),openPermission:()=>We(`permission`),pickFile:()=>M.pick(),clear:()=>{te(``),he.current?.setText(``),M.clear()}}),Ke=ee,qe=async()=>{if(re||Ke.length===0&&M.attachments.length===0)return;let e=Ke;if(await Ge.runCommandLine(e))return;let n=M.attachments;ie(!0),te(``),he.current?.setText(``),M.clear();try{await r.reply(t,e,n),P(!1),r.clearDraft(A)}catch(t){te(e),he.current?.setText(e),M.restore(n),r.notify(km(t))}finally{ie(!1)}},Je=r.canFile(t);return(0,u.jsxs)(`article`,{className:`db-card${de?` is-filing`:``}${h?.dragging===!0?` is-dragging`:``}`,"data-status":Te,"data-thread-id":t.id,ref:L,onDragOver:h?.onDragOver,onDrop:h?.onDrop,children:[(0,u.jsx)(Jg,{rootRef:L,t:i,onQuote:e=>{if(!(ge.current!==null&&ge.current(e))){if(N){he.current?.insertQuote(e),he.current?.focus();return}x(e)}}}),(0,u.jsxs)(`div`,{className:`db-card-head`,children:[h===void 0?null:(0,u.jsx)(`button`,{type:`button`,className:`db-drag-handle`,draggable:!0,title:i(`feedOrderHint`),"aria-label":i(`feedOrderHint`),onDragStart:h.onDragStart,onDragEnd:h.onDragEnd,children:(0,u.jsxs)(`svg`,{width:`10`,height:`14`,viewBox:`0 0 10 14`,fill:`currentColor`,"aria-hidden":!0,children:[(0,u.jsx)(`circle`,{cx:`2.5`,cy:`2.5`,r:`1.3`}),(0,u.jsx)(`circle`,{cx:`7.5`,cy:`2.5`,r:`1.3`}),(0,u.jsx)(`circle`,{cx:`2.5`,cy:`7`,r:`1.3`}),(0,u.jsx)(`circle`,{cx:`7.5`,cy:`7`,r:`1.3`}),(0,u.jsx)(`circle`,{cx:`2.5`,cy:`11.5`,r:`1.3`}),(0,u.jsx)(`circle`,{cx:`7.5`,cy:`11.5`,r:`1.3`})]})}),(0,u.jsx)(`button`,{className:`db-badge is-workspace`,title:t.workspaceTitle,onClick:()=>y(t.workspaceId),children:t.workspaceTitle}),(0,u.jsxs)(`span`,{className:`db-card-titles`,children:[(0,u.jsxs)(`span`,{className:`db-card-title-row`,children:[t.sessionId?(0,u.jsx)(`button`,{type:`button`,className:`db-card-title is-link`,title:i(`openSession`),onClick:()=>{t.sessionId&&r.openSessionFromBoard(t.sessionId)},children:Ne}):(0,u.jsx)(`span`,{className:`db-card-title`,title:Ne,children:Ne}),w===``?null:(0,u.jsx)(`span`,{className:`db-agent-tag`,title:i(`agentTagHint`,{name:w}),children:w})]}),z===void 0?null:(0,u.jsx)(`span`,{className:`db-card-ask`,title:z,children:z})]}),(0,u.jsx)(`span`,{className:`db-spacer`}),t.sessionId?(0,u.jsx)(f_,{sessionId:t.sessionId,board:r,t:i}):null,t.sessionId?(0,u.jsx)(Cg,{session:S,t:i}):null,(0,u.jsxs)(`span`,{className:`db-status`,children:[(0,u.jsx)(`span`,{className:`db-dot ${og(Te)}`}),ag(Te,i)]}),(0,u.jsx)(`span`,{className:`db-time`,children:Pm(t.updatedAt,i)}),t.filed?null:(0,u.jsxs)(`button`,{className:`db-file-btn${Je?``:` is-locked`}`,title:Je?i(`fileAwayHint`,{title:t.workspaceTitle}):i(`fileBlocked`),"aria-label":i(`fileAway`),disabled:de,onClick:()=>{if(!de){if(!Je){r.notify(i(`fileBlocked`));return}fe(!0),window.setTimeout(()=>r.file(t),200)}},children:[(0,u.jsxs)(`svg`,{width:`11`,height:`11`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.9`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`rect`,{x:`3`,y:`4`,width:`18`,height:`4`,rx:`1`}),(0,u.jsx)(`path`,{d:`M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8`}),(0,u.jsx)(`path`,{d:`M10 13h4`})]}),i(`fileAway`)]})]}),(0,u.jsxs)(`div`,{className:`db-turns`,children:[Le?(0,u.jsx)(`aside`,{className:`db-turn-rail`,children:(0,u.jsxs)(`div`,{className:`db-turn-rail-inner`,children:[(0,u.jsx)(`button`,{type:`button`,className:`db-turn-rail-toggle`,title:ue?i(`collapseTurns`,{n:Fe}):i(`expandTurns`,{n:we.length}),"aria-label":ue?i(`collapseTurns`,{n:Fe}):i(`expandTurns`,{n:we.length}),"aria-expanded":ue,onClick:()=>F(e=>!e),children:(0,u.jsx)(`svg`,{width:`16`,height:`16`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`2.6`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:ue?(0,u.jsx)(`path`,{d:`m7 15 5-5 5 5 M 7 20 l 5-5 5 5`}):(0,u.jsx)(`path`,{d:`m7 9 5 5 5-5 M 7 4 l 5 5 5-5`})})}),(0,u.jsx)(`nav`,{className:`db-turn-rail-marks`,"aria-label":i(`turnRail`),children:V.map(e=>{let t=we.indexOf(e)+1,n=[`db-turn-mark`];return Ie.some(t=>t.id===e.id)||n.push(`is-hidden`),Re===e.id&&n.push(`is-active`),Dh(e)&&n.push(`is-busy`),(0,u.jsx)(`button`,{type:`button`,className:n.join(` `),title:`${i(`turnNo`,{n:t})} · ${Am(e.task,60)}`,"aria-label":i(`turnRailJump`,{n:t}),"aria-current":Re===e.id?`true`:void 0,onClick:()=>He(e.id)},e.id)})})]})}):null,Ie.map(e=>(0,u.jsx)(W_,{thread:t,turn:e,index:we.indexOf(e)+1,latest:e.id===R?.id,pending:e.id===Oe?.id?D:void 0,elsewhere:e.id===Oe?.id?O:!1,elsewhereOwner:e.id===Oe?.id?k:void 0,board:r,t:i,fold:ye,foldOpen:xe,dragged:be,reveal:ze!==null&&ze.id===e.id?ze.nonce:0,onPreviewFile:(n,r,i)=>g(t,e,n,r,i),onFileMenu:(n,r,i,a)=>_(t,e,n,r,i,a),onOpenLink:v,quoteSink:ge},e.id))]}),Ce.length>0?(0,u.jsxs)(`div`,{className:`db-queue`,"data-db-queue":!0,children:[(0,u.jsxs)(`div`,{className:`db-queue-head`,children:[(0,u.jsx)(`span`,{className:`db-queue-title`,children:i(`queueTitle`,{n:Ce.length})}),(0,u.jsx)(`span`,{className:`db-queue-hint`,children:i(`queueHint`)})]}),(0,u.jsx)(`ol`,{className:`db-queue-list`,children:Ce.map((e,n)=>(0,u.jsxs)(`li`,{className:`db-queue-row`,children:[(0,u.jsx)(`span`,{className:`db-queue-no`,children:n+1}),(0,u.jsx)(`span`,{className:`db-queue-text`,title:e.task,children:Am(e.task,120)}),e.attachments&&e.attachments.length>0?(0,u.jsx)(`span`,{className:`db-queue-attach`,children:i(`attachmentsLabel`,{n:e.attachments.length})}):null,e.steering===!0?(0,u.jsx)(`span`,{className:`db-queue-steering`,children:i(`steering`)}):De===void 0?null:(0,u.jsx)(`button`,{type:`button`,className:`db-queue-steer`,title:i(`steerHint`),onClick:()=>void r.steerQueuedTurn(t,e),children:i(`steerAction`)}),(0,u.jsx)(`button`,{type:`button`,className:`db-queue-cancel`,title:i(`cancelQueued`),"aria-label":i(`cancelQueued`),onClick:()=>r.cancelQueuedTurn(t,e),children:`×`})]},e.id))})]}):null,Fe>0?(0,u.jsx)(`button`,{type:`button`,className:`db-turns-toggle`,onClick:()=>F(e=>!e),children:ue?i(`collapseTurns`,{n:Fe}):i(`expandTurns`,{n:we.length})}):null,t.turnsTrimmed===void 0?null:(0,u.jsx)(`div`,{className:`db-turns-note`,children:i(`turnsTrimmed`,{n:t.turnsTrimmed})}),(0,u.jsxs)(`div`,{className:`db-actions`,children:[t.sessionId?(0,u.jsx)(`button`,{className:`db-btn`,onClick:()=>{t.sessionId&&r.openSessionFromBoard(t.sessionId)},children:i(`openSession`)}):null,ke?(0,u.jsx)(`button`,{className:`db-btn`,onClick:()=>P(e=>!e),children:i(`continueFrom`)}):null,Te===`failed`||Te===`stopped`?(0,u.jsx)(`button`,{className:`db-btn`,disabled:se,onClick:()=>r.retry(t),children:i(`retry`)}):null,t.sessionId?(0,u.jsx)(`button`,{className:`db-btn`,title:i(`reuseSetupHint`),onClick:()=>b(t),children:i(`reuseSetup`)}):null,t.sessionId?(0,u.jsxs)(`span`,{className:`db-fork-wrap`,children:[(0,u.jsx)(`button`,{ref:me,className:`db-btn${I?` is-open`:``}`,"aria-haspopup":`dialog`,"aria-expanded":I,onClick:()=>{if(em===null){r.redispatch(t,`fork`);return}pe(e=>!e)},children:i(`forkFrom`)}),I?(0,u.jsx)(o_,{t:i,anchor:me,title:Me??Ne,percent:Se?.percent??null,over:Ae,onCancel:()=>{pe(!1),me.current?.focus()},onFork:()=>{pe(!1),r.redispatch(t,`fork`)},onNew:()=>{pe(!1),r.handoffNew(t)}}):null]}):null,t.sessionId?(0,u.jsx)(Bg,{t:i,models:a,permissions:s,model:ae.model??``,effort:ae.effort??``,permission:ae.permission??``,current:T,currentPermission:E,permissionDefault:c,onApply:le,busy:se}):null,Ee?(0,u.jsxs)(u.Fragment,{children:[(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsxs)(`button`,{className:`db-stop-btn`,title:i(`stopTurnHint`),onClick:()=>r.stop(t),children:[(0,u.jsx)(`svg`,{width:`9`,height:`9`,viewBox:`0 0 24 24`,fill:`currentColor`,"aria-hidden":!0,children:(0,u.jsx)(`rect`,{x:`6`,y:`6`,width:`12`,height:`12`,rx:`2`})}),i(`stopTurn`)]})]}):null]}),N?(0,u.jsxs)(`div`,{className:`db-reply`,onDragOver:e=>e.preventDefault(),onDrop:M.onDrop,children:[(0,u.jsxs)(`div`,{className:`db-reply-input`,children:[(0,u.jsx)(Hd,{ref:he,initialText:ne,placeholder:i(`replyPlaceholder`),label:i(`replyPlaceholder`),className:`db-input db-ta`,boxClassName:`db-input-box`,minHeight:62,find:pg(i),onChange:(e,t)=>{te(e),Ge.scan(t)},removeQuoteLabel:i(`quoteRemove`),onSubmit:()=>{qe()},onEnter:()=>Ge.handleEnter(),onKeyDown:e=>{Ge.handleKey(e)},onFiles:e=>M.addFiles(e),disabled:re}),Ge.menu]}),(0,u.jsx)(Kg,{items:M.attachments,t:i,onRemove:M.remove}),(0,u.jsxs)(`div`,{className:`db-actions`,style:{marginTop:0},children:[(0,u.jsx)(Yg,{t:i,onPick:M.pick,inputRef:M.inputRef,onFiles:M.addFiles}),(0,u.jsx)(`button`,{className:`db-btn is-primary`,disabled:re||Ke.length===0&&M.attachments.length===0,onClick:qe,children:i(`reply`)}),(0,u.jsx)(`button`,{className:`db-btn`,onClick:()=>{P(!1),te(``),he.current?.setText(``),M.clear()},children:i(`close`)})]})]}):null]})}function N_(e){let{thread:t,t:n,board:r,dragging:i,onSelectWorkspace:a,onDragStart:o,onDragEnd:s,onDragOver:c,onDrop:l}=e,d=Ph(t),f=t.sessionTitle??t.title,p=()=>{t.sessionId!==void 0&&r.openSessionFromBoard(t.sessionId)};return(0,u.jsxs)(`article`,{className:`db-tile${i?` is-dragging`:``}`,"data-status":d,"data-thread-id":t.id,draggable:!0,role:`button`,tabIndex:0,title:`${f}\n${n(`openSession`)}`,onDragStart:o,onDragEnd:s,onDragOver:c,onDrop:l,onClick:()=>p(),onKeyDown:e=>{e.key!==`Enter`&&e.key!==` `||(e.preventDefault(),p())},children:[(0,u.jsxs)(`span`,{className:`db-tile-head`,children:[(0,u.jsx)(`button`,{type:`button`,className:`db-badge is-workspace`,title:t.workspaceTitle,onClick:e=>{e.stopPropagation(),a(t.workspaceId)},children:t.workspaceTitle}),(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsxs)(`span`,{className:`db-status`,children:[(0,u.jsx)(`span`,{className:`db-dot ${og(d)}`}),ag(d,n)]})]}),(0,u.jsx)(`span`,{className:`db-tile-title`,children:f})]})}function P_(e){let[,t]=Z(0);Y(()=>{if(!e)return;let n=0,r=()=>{n=window.setTimeout(()=>{t(e=>e+1),r()},1e3-Date.now()%1e3+5)};return r(),()=>window.clearTimeout(n)},[e])}function F_(e){let{turn:t,t:n}=e,r=Im(t);return P_(!0),(0,u.jsxs)(`div`,{className:`db-progress`,children:[(0,u.jsx)(`span`,{className:`db-spinner`}),(0,u.jsxs)(`span`,{children:[n(`runningHint`),` · `,Fm(r)]})]})}function I_(e){return Math.min(480,Math.max(57,Math.round(e)))}function L_(){try{return window.matchMedia(`(prefers-reduced-motion: reduce)`).matches?`auto`:`smooth`}catch{return`auto`}}function R_(e){let{label:t,text:n}=e;return(0,u.jsxs)(`div`,{className:`db-live-detail-block`,children:[t===void 0?null:(0,u.jsx)(`div`,{className:`db-live-detail-label`,children:t}),(0,u.jsx)(`pre`,{className:`db-live-detail-text`,children:n})]})}function z_(e){let{diff:t,t:n}=e,{rows:r,truncated:i}=th(t);return(0,u.jsxs)(`div`,{className:`db-live-diff`,children:[(0,u.jsx)(`div`,{className:`db-diff-head`,children:(0,u.jsx)(`span`,{title:t.path,children:t.path})}),(0,u.jsx)(`div`,{className:`db-live-diff-rows`,children:r.map((e,t)=>(0,u.jsxs)(`div`,{className:`db-diff-row is-${e.kind}`,children:[(0,u.jsx)(`span`,{className:`db-diff-mark`,"aria-hidden":!0,children:e.kind===`add`?`+`:e.kind===`del`?`−`:` `}),(0,u.jsx)(`span`,{className:`db-diff-text`,children:e.text})]},t))}),i?(0,u.jsx)(`div`,{className:`db-live-detail-note`,children:n(`processDetailTruncated`)}):null]})}function B_(e){let{rows:t,rev:n,dropped:r,activityAt:i,anchor:a,waiting:o,thread:s,board:c,t:l}=e,d=X(null),f=X(!0),p=X(!1),[m,h]=Z(!0),[g,_]=Z(!0),[v,y]=Z(()=>new Set),[b,x]=Z(()=>new Map),[S,C]=Z(()=>new Set),w=X(new Map),T=e=>{let t=w.current.get(e),n=d.current;if(t===void 0||n===null)return;let r=t.getBoundingClientRect(),i=n.getBoundingClientRect();r.top<i.top?n.scrollTop+=r.top-i.top:r.bottom>i.bottom&&(n.scrollTop+=r.bottom-i.bottom)},E=e=>{let t=e.id;if(v.has(t)){y(e=>{let n=new Set(e);return n.delete(t),n});return}if(f.current=!1,y(e=>new Set(e).add(t)),b.has(t)||S.has(t)){window.requestAnimationFrame(()=>T(t));return}C(e=>new Set(e).add(t)),c.readProcessBody(s,e).then(e=>{x(n=>{let r=new Map(n);if(r.set(t,e),r.size>8){for(let e of r.keys())if(e!==t){r.delete(e);break}}return r}),C(e=>{let n=new Set(e);return n.delete(t),n}),window.requestAnimationFrame(()=>T(t))})},[D,O]=Z(()=>c.liveHeight()),k=X(D);k.current=D;let[A,j]=Z(!1),M=X(null),N=()=>{let e=d.current;if(e===null)return;let t=e.scrollHeight-e.scrollTop-e.clientHeight<=6;f.current=t,_(t),h(e.scrollTop<=2)};Zp(()=>{let e=d.current;e===null||!f.current||p.current||(e.scrollTop=e.scrollHeight,h(!1),_(!0))},[n]);let P=()=>{f.current=!0,_(!0);let e=d.current;e!==null&&e.scrollTo({top:e.scrollHeight,behavior:`auto`})},ee=()=>{f.current=!1,d.current?.scrollTo({top:0,behavior:L_()})},te=e=>{let t=d.current;t!==null&&(f.current=!1,t.scrollBy({top:e*Math.max(38,t.clientHeight-19),behavior:L_()}))},ne=e=>{if(e.button===0){e.preventDefault(),M.current={y:e.clientY,height:k.current},j(!0);try{e.currentTarget.setPointerCapture?.(e.pointerId)}catch{}document.body.style.cursor=`ns-resize`,document.body.style.userSelect=`none`}},re=e=>{let t=M.current;if(t===null)return;let n=I_(t.height+(e.clientY-t.y));n!==k.current&&(k.current=n,O(n))},ie=()=>{M.current!==null&&(M.current=null,j(!1),document.body.style.cursor=``,document.body.style.userSelect=``,c.setLiveHeight(k.current))};return Y(()=>()=>{M.current!==null&&(M.current=null,document.body.style.cursor=``,document.body.style.userSelect=``,c.setLiveHeight(k.current))},[c]),(0,u.jsxs)(`div`,{className:`db-live${A?` is-resizing`:``}`,children:[(0,u.jsxs)(`div`,{className:`db-live-head`,children:[(0,u.jsx)(`span`,{className:`db-live-title`,children:l(`liveTitle`)}),r>0?(0,u.jsx)(`span`,{className:`db-live-hidden`,children:l(`liveHidden`,{n:r})}):null]}),t.length>0?(0,u.jsxs)(`div`,{className:`db-live-scroll`,children:[(0,u.jsx)(`div`,{className:`db-live-body`,style:{height:D},ref:d,onScroll:N,onMouseEnter:()=>{p.current=!0},onMouseLeave:()=>{p.current=!1},children:t.map(e=>{let t=qm(e,l),n=Jm(e),r=v.has(e.id),i=S.has(e.id),a=b.get(e.id),o=dg(e),s=e.status===`running`?``:ch(e.startedAt,e.endedAt);return n?(0,u.jsxs)(`div`,{className:`db-live-entry`,ref:t=>{t===null?w.current.delete(e.id):w.current.set(e.id,t)},children:[(0,u.jsxs)(`button`,{type:`button`,className:`db-live-row is-${e.status}${r?` is-open`:``}`,"aria-expanded":r,onClick:()=>E(e),children:[o===void 0?(0,u.jsx)(`span`,{className:`db-live-dot is-${e.status}`,"aria-hidden":!0}):(0,u.jsx)(`span`,{className:`db-live-icon is-${e.status}`,"aria-hidden":!0,children:(0,u.jsx)(o,{size:13})}),t===``?null:(0,u.jsx)(`span`,{className:`db-live-name`,children:t}),(0,u.jsx)(`span`,{className:`db-live-summary`,title:e.summary,children:e.summary}),(0,u.jsx)(`span`,{className:`db-live-time`,children:s}),(0,u.jsx)(`svg`,{className:`db-live-chevron${r?` is-open`:``}`,width:`9`,height:`9`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`2.4`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:(0,u.jsx)(`path`,{d:`m6 9 6 6 6-6`})})]}),r?(0,u.jsx)(`div`,{className:`db-live-detail`,children:i?(0,u.jsx)(`div`,{className:`db-live-detail-note`,children:l(`processDetailLoading`)}):a===null?(0,u.jsx)(`div`,{className:`db-live-detail-note`,children:l(`processDetailFailed`)}):(0,u.jsxs)(u.Fragment,{children:[a.diffs===void 0&&a.input!==void 0?(0,u.jsx)(R_,{label:Ym(e,l),text:a.input}):null,a.diffs===void 0?null:a.diffs.map((e,t)=>(0,u.jsx)(z_,{diff:e,t:l},`${e.path}:${t}`)),a.output===void 0?null:(0,u.jsx)(R_,{label:l(`processDetailOutput`),text:a.output}),a.text===void 0?null:(0,u.jsx)(R_,{text:a.text}),a.truncated===!0?(0,u.jsx)(`div`,{className:`db-live-detail-note`,children:l(`processDetailTruncated`)}):null]})}):null]},e.id):(0,u.jsx)(`div`,{className:`db-live-row is-note`,children:(0,u.jsx)(`span`,{className:`db-live-note`,title:e.summary,children:e.summary})},e.id)})}),(0,u.jsxs)(`div`,{className:`db-live-nav`,children:[(0,u.jsx)(`button`,{type:`button`,className:`db-live-navbtn`,title:l(`liveTop`),"aria-label":l(`liveTop`),disabled:m,onClick:ee,children:(0,u.jsxs)(`svg`,{width:`9`,height:`9`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`2.4`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`path`,{d:`m17 11-5-5-5 5`}),(0,u.jsx)(`path`,{d:`m17 18-5-5-5 5`})]})}),(0,u.jsx)(`button`,{type:`button`,className:`db-live-navbtn`,title:l(`livePageUp`),"aria-label":l(`livePageUp`),disabled:m,onClick:()=>te(-1),children:(0,u.jsx)(`svg`,{width:`9`,height:`9`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`2.4`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:(0,u.jsx)(`path`,{d:`m18 15-6-6-6 6`})})}),(0,u.jsx)(`button`,{type:`button`,className:`db-live-navbtn`,title:l(`livePageDown`),"aria-label":l(`livePageDown`),disabled:g,onClick:()=>te(1),children:(0,u.jsx)(`svg`,{width:`9`,height:`9`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`2.4`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:(0,u.jsx)(`path`,{d:`m6 9 6 6 6-6`})})}),(0,u.jsx)(`button`,{type:`button`,className:`db-live-navbtn`,title:l(`liveBottom`),"aria-label":l(`liveBottom`),disabled:g,onClick:P,children:(0,u.jsxs)(`svg`,{width:`9`,height:`9`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`2.4`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`path`,{d:`m7 6 5 5 5-5`}),(0,u.jsx)(`path`,{d:`m7 13 5 5 5-5`})]})})]})]}):null,(0,u.jsx)(V_,{rows:t,activityAt:i,anchor:a,waiting:o,t:l}),t.length>0?(0,u.jsx)(`div`,{className:`db-live-resize`,role:`separator`,"aria-orientation":`horizontal`,"aria-label":l(`liveResize`),title:l(`liveResize`),tabIndex:0,onPointerDown:ne,onPointerMove:re,onPointerUp:ie,onPointerCancel:ie,onKeyDown:e=>{if(e.key!==`ArrowUp`&&e.key!==`ArrowDown`)return;e.preventDefault();let t=I_(k.current+(e.key===`ArrowDown`?19:-19));k.current=t,O(t),c.setLiveHeight(t)}}):null]})}function V_(e){let{rows:t,activityAt:n,anchor:r,waiting:i,t:a}=e;P_(!0);let o=t.find(e=>e.status===`running`),s=o===void 0?n??r:o.startedAt;return i?(0,u.jsxs)(`div`,{className:`db-live-now is-waiting`,children:[(0,u.jsx)(`span`,{className:`db-dot is-warn`}),(0,u.jsx)(`span`,{children:a(`liveWaiting`,{elapsed:Fm(s)})})]}):(0,u.jsxs)(`div`,{className:`db-live-now`,children:[(0,u.jsx)(`span`,{className:`db-spinner`}),(0,u.jsx)(`span`,{children:o===void 0?a(`liveThinking`,{elapsed:Fm(s)}):a(`liveRunningTool`,{name:o.name,elapsed:Fm(s)})})]})}function H_(e){let{target:t,t:n,board:r,onPreview:i,onClose:a}=e,[o,s]=Z(null),[c,d]=Z(null),f=vm(t.path),p=r.openChoice(t.path),m=X(null),h=C_(),g=Math.min(Math.max(8,t.x),Math.max(8,h.width-248-8)),_=Math.min(Math.max(8,t.y),Math.max(8,h.height-Math.min(400,h.height-16)-8));Y(()=>{let e=!0;return r.canOpenDesktop().then(t=>{e&&d(t)}),r.applicationsFor(t.sessionId,t.path).then(t=>{e&&s(t??[])}),()=>{e=!1}},[r,t]),Y(()=>{let e=e=>{let t=e.target;t instanceof Node&&m.current?.contains(t)||a()},t=e=>{e.key===`Escape`&&a()};return document.addEventListener(`mousedown`,e),document.addEventListener(`keydown`,t),()=>{document.removeEventListener(`mousedown`,e),document.removeEventListener(`keydown`,t)}},[a]);let v=e=>{if(a(),e.target===`preview`){i();return}r.openExternally(t.sessionId,t.path,e).then(a=>{if(a.kind===`opened`||a.kind===`revealed`){r.rememberOpenPath(t.sessionId,t.path);return}if(a.kind===`fallback`){r.notify(n(`openFallbackApp`,{name:e.appName??``})),i();return}if(a.kind===`unsupported`){r.notify(n(`openDesktopOnly`)),i();return}r.notify(n(`openFailed`,{message:a.message}))})},y=e=>{r.setOpener(f,e),r.notify(n(`openPinned`,{kind:n(K_(f))})),a()},b=e=>p.target===e.target&&(e.target!==`app`||p.appId===e.appId),x=(e,t,r=!0)=>(0,u.jsxs)(`div`,{className:`db-openmenu-line`,children:[(0,u.jsxs)(`button`,{type:`button`,role:`menuitem`,className:`db-openmenu-row${b(e)?` is-current`:``}`,onClick:()=>v(e),children:[(0,u.jsx)(`span`,{className:`db-openmenu-label`,children:t}),b(e)?(0,u.jsx)(`span`,{className:`db-openmenu-tag`,children:n(`openMenuCurrent`)}):null]}),r?(0,u.jsx)(`button`,{type:`button`,className:`db-openmenu-pin`,title:n(`openMenuPin`),"aria-label":n(`openMenuPin`),onClick:()=>y(e),children:`☆`}):null]},`row-${e.target}-${e.appId??``}`);return l.createPortal((0,u.jsxs)(`div`,{className:`db-openmenu`,role:`menu`,ref:m,style:{left:g,top:_,width:248},onMouseDown:e=>e.stopPropagation(),children:[(0,u.jsx)(`div`,{className:`db-openmenu-head`,title:t.path,children:v_(t.path)}),x({target:`preview`},n(`openTargetPreview`)),(0,u.jsxs)(`div`,{className:c===!1?`is-disabled`:``,children:[x({target:`default`},n(`openTargetDefault`),c!==!1),x({target:`reveal`},n(`openTargetReveal`),c!==!1)]}),(0,u.jsx)(`div`,{className:`db-openmenu-sep`,"aria-hidden":!0}),(0,u.jsx)(`div`,{className:`db-openmenu-sub`,children:n(`openMenuApps`)}),(0,u.jsx)(`div`,{className:`db-openmenu-apps`,children:o===null?(0,u.jsx)(`div`,{className:`db-openmenu-note`,children:n(`filePreviewLoading`)}):o.length===0?(0,u.jsx)(`div`,{className:`db-openmenu-note`,children:n(`openPickNone`)}):o.map(e=>x({target:`app`,...typeof e?.name==`string`?{appName:e.name}:{},...typeof e?.id==`string`?{appId:e.id}:{}},`${String(e?.name??``)}${e?.default===!0?` · ${n(`openAppDefault`)}`:``}`,c!==!1))})]}),document.body)}function U_(e){let{changes:t,t:n,onOpen:r,onMenu:i}=e;return(0,u.jsxs)(`div`,{className:`db-changes`,"data-db-changes":!0,children:[(0,u.jsxs)(`div`,{className:`db-changes-head`,children:[(0,u.jsx)(`span`,{className:`db-changes-title`,children:n(`turnChangesTitle`,{n:t.total})}),(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsxs)(`span`,{className:`db-changes-tally`,children:[(0,u.jsx)(`span`,{className:`is-add`,children:`+${t.added}`}),(0,u.jsx)(`span`,{className:`is-del`,children:`−${t.deleted}`})]})]}),(0,u.jsx)(`ul`,{className:`db-changes-list`,children:t.files.map(e=>(0,u.jsxs)(`li`,{className:`db-change-line`,children:[(0,u.jsxs)(`button`,{type:`button`,className:`db-change-row`,title:e.display,onClick:()=>r(e.path),children:[(0,u.jsx)(`span`,{className:`db-change-name`,children:v_(e.path)}),(0,u.jsx)(`span`,{className:`db-change-path`,children:e.display}),(0,u.jsxs)(`span`,{className:`db-change-counts`,children:[(0,u.jsx)(`span`,{className:`is-add`,children:`+${e.added}`}),(0,u.jsx)(`span`,{className:`is-del`,children:`−${e.deleted}`})]})]}),(0,u.jsxs)(`button`,{type:`button`,className:`db-change-open`,title:n(`openMenuOpenWith`),"aria-label":n(`openMenuOpenWith`),onClick:t=>{t.stopPropagation();let n=t.currentTarget.getBoundingClientRect();i(e.path,{x:n.left-208,y:n.bottom+4})},children:[(0,u.jsxs)(`svg`,{width:`11`,height:`11`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`2`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`path`,{d:`M15 4h5v5`}),(0,u.jsx)(`path`,{d:`M20 4l-7 7`}),(0,u.jsx)(`path`,{d:`M19 14v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5`})]}),(0,u.jsx)(`span`,{className:`db-change-open-caret`,"aria-hidden":!0,children:`▾`})]})]},e.path))})]})}function W_(e){let{thread:t,turn:n,index:r,latest:i,pending:a,elsewhere:o,elsewhereOwner:s,board:c,t:l,fold:d,foldOpen:f,dragged:p=!1,reveal:m=0,onPreviewFile:h,onFileMenu:g,onOpenLink:_,quoteSink:v}=e,[y,b]=Z(!1),[x,S]=Z(()=>c.finishedWhileAway(n)||(c.replyOpenOf(t,n)??i));Y(()=>{c.setReplyOpen(t,n,x)},[c,t,n,x]),Y(()=>{m>0&&S(!0)},[m]);let C=n.task.length>260||n.task.split(`
`).length>4,w=X(d);Y(()=>{d!==w.current&&(w.current=d,S(f))},[d,f]),Y(()=>{p&&S(!1)},[p]);let T=Nh(t,n),E=X(T);Y(()=>{let e=E.current;E.current=T,e!==T&&(T!==`done`&&T!==`failed`&&T!==`stopped`||S(!0))},[T]);let D=T,O=c.processView(t,n),k=a===void 0?``:c.pendingContext(t,n),A=n.resumeOf===void 0?0:t.turns.findIndex(e=>e.id===n.resumeOf)+1;return(0,u.jsxs)(`section`,{className:`db-turn`,"data-status":D,"data-turn-id":n.id,children:[(0,u.jsxs)(`div`,{className:`db-turn-meta`,children:[(0,u.jsx)(`span`,{className:`db-turn-no`,children:l(`turnNo`,{n:r})}),A>0?(0,u.jsx)(`span`,{className:`db-turn-tag`,children:l(`resumeTag`,{n:A})}):null,(0,u.jsx)(`span`,{className:`db-turn-time`,children:Pm(n.createdAt,l)}),(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsxs)(`span`,{className:`db-turn-status`,children:[(0,u.jsx)(`span`,{className:`db-dot ${og(D)}`}),ag(D,l)]})]}),(0,u.jsx)(`div`,{className:`db-task${C&&!y?` is-clamped`:``}`,"data-db-quote-source":!0,children:n.task}),C?(0,u.jsx)(`button`,{className:`db-task-toggle`,onClick:()=>b(e=>!e),children:l(y?`collapse`:`expand`)}):null,n.attachments&&n.attachments.length>0?(0,u.jsxs)(`div`,{className:`db-attach-summary`,children:[(0,u.jsx)(`span`,{className:`db-attach-label`,children:l(`attachmentsLabel`,{n:n.attachments.length})}),n.attachments.map((e,t)=>(0,u.jsx)(a_,{attachment:e,t:l},`${e.name}-${t}`))]}):null,n.steers&&n.steers.length>0?(0,u.jsx)(`div`,{className:`db-steers`,children:n.steers.map((e,t)=>(0,u.jsxs)(`div`,{className:`db-steer`,children:[(0,u.jsx)(`span`,{className:`db-steer-tag`,children:l(`steerTag`)}),(0,u.jsx)(`span`,{className:`db-steer-text`,children:e.text})]},`${e.at}-${t}`))}):null,(0,u.jsxs)(`div`,{className:`db-turn-answer`,children:[a===void 0?o?(0,u.jsxs)(`div`,{className:`db-pending is-quiet`,children:[(0,u.jsxs)(`div`,{className:`db-pending-head`,children:[(0,u.jsx)(`span`,{className:`db-dot is-warn`}),(0,u.jsx)(`span`,{children:l(`needsInput`)})]}),(0,u.jsx)(`div`,{className:`db-pending-note`,children:s?l(`pendingElsewhere`,{title:s.title}):l(`pendingWaiting`)}),(0,u.jsx)(`div`,{className:`db-pending-actions`,children:(0,u.jsx)(`button`,{className:`db-btn`,onClick:()=>{t.sessionId&&c.openSessionFromBoard(t.sessionId)},children:l(`answerOpen`)})})]}):D===`queued`?(0,u.jsxs)(`div`,{className:`db-progress`,children:[(0,u.jsx)(`span`,{className:`db-spinner`}),(0,u.jsx)(`span`,{children:l(`turnQueuedHint`)}),(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`button`,{className:`db-btn`,onClick:()=>c.cancelQueuedTurn(t,n),children:l(`cancelQueued`)})]}):D===`running`?(0,u.jsx)(F_,{turn:n,t:l}):D===`needs-input`?(0,u.jsxs)(`div`,{className:`db-progress`,children:[(0,u.jsx)(`span`,{className:`db-dot is-warn`}),(0,u.jsx)(`span`,{children:l(`needsInputHint`)})]}):null:null,n.report===void 0&&(D===`running`||D===`needs-input`&&O.rows.length>0)?(0,u.jsx)(B_,{waiting:D===`needs-input`,rows:O.rows,rev:O.rev,dropped:O.dropped,anchor:Im(n),...O.activityAt===void 0?{}:{activityAt:O.activityAt},thread:t,board:c,t:l}):null,a===void 0?null:(0,u.jsxs)(u.Fragment,{children:[k===``?null:(0,u.jsx)(Dg,{text:k,t:l,onOpenFile:(e,t)=>h(e,t,n.changes),onFileMenu:(e,t,r)=>g(e,t,n.changes,r),onOpenLink:_}),(0,u.jsx)(Og,{thread:t,pending:a,board:c,t:l,quoteSink:v})]}),n.report?(0,u.jsxs)(`div`,{className:`db-report${x?``:` is-collapsed`}`,children:[(0,u.jsxs)(`button`,{type:`button`,className:`db-report-head`,"aria-expanded":x,title:l(x?`collapse`:`expand`),onClick:()=>S(e=>!e),children:[(0,u.jsx)(`strong`,{children:`@你`}),(0,u.jsx)(`span`,{children:l(`report`)}),(0,u.jsx)(`svg`,{className:`db-chevron${x?``:` is-collapsed`}`,width:`10`,height:`10`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`2.4`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:(0,u.jsx)(`path`,{d:`m6 9 6 6 6-6`})})]}),(0,u.jsx)(`div`,{className:`db-report-wrap`,children:(0,u.jsx)(`div`,{className:`db-report-inner`,children:(0,u.jsx)(Sg,{text:n.report,t:l,onOpenFile:(e,t)=>h(e,t,n.changes),onFileMenu:(e,t,r)=>g(e,t,n.changes,r),onOpenLink:_})})})]}):null,n.error?(0,u.jsx)(`div`,{className:`db-error-text`,"data-db-quote-source":!0,children:n.error}):null,n.sessionContinues===void 0?null:(0,u.jsx)(`div`,{className:`db-turn-note db-continues`,children:l(`sessionContinuesNote`)}),n.status===`stopped`&&!n.report&&!n.error?(0,u.jsx)(`div`,{className:`db-turn-note`,children:l(`turnStopped`)}):null,n.changes===void 0?null:(0,u.jsx)(U_,{changes:n.changes,t:l,onOpen:e=>h(e,void 0,n.changes),onMenu:(e,t)=>g(e,void 0,n.changes,t)})]})]})}function G_(e){let{value:t,options:n,onChange:r,label:i}=e,[a,o]=Z(!1),[s,c]=Z(null),d=X(null),f=X(null),p=n.find(e=>e.value===t);return Y(()=>{if(!a)return;let e=e=>{let t=e.target;t instanceof Node&&(f.current?.contains(t)||d.current?.contains(t)||o(!1))},t=e=>{e.key===`Escape`&&o(!1)};return document.addEventListener(`mousedown`,e),document.addEventListener(`keydown`,t),()=>{document.removeEventListener(`mousedown`,e),document.removeEventListener(`keydown`,t)}},[a]),(0,u.jsxs)(u.Fragment,{children:[(0,u.jsxs)(`button`,{ref:d,type:`button`,className:`db-select${a?` is-open`:``}`,"aria-label":i,"aria-haspopup":`listbox`,"aria-expanded":a,onClick:()=>{if(a){o(!1);return}let e=d.current?.getBoundingClientRect();if(e!==void 0){let t=Math.min(320,n.length*30+8);c({left:Math.min(Math.max(8,e.left),Math.max(8,C_().width-e.width-8)),top:Math.min(e.bottom+4,Math.max(8,C_().height-t-8)),width:e.width})}o(!0)},children:[(0,u.jsx)(`span`,{className:`db-select-label`,children:p?.label??``}),(0,u.jsx)(`span`,{className:`db-select-caret`,"aria-hidden":!0,children:`▾`})]}),a&&s!==null?l.createPortal((0,u.jsx)(`div`,{ref:f,className:`db-select-menu`,role:`listbox`,"aria-label":i,style:{left:s.left,top:s.top,width:s.width},onMouseDown:e=>e.stopPropagation(),children:n.map(e=>(0,u.jsx)(`button`,{type:`button`,role:`option`,"aria-selected":e.value===t,disabled:e.disabled===!0,className:`db-select-option${e.value===t?` is-active`:``}`,title:e.disabled===!0?e.label:void 0,onClick:()=>{o(!1),e.disabled!==!0&&r(e.value)},children:e.label},e.value))}),document.body):null]})}function K_(e){return e===null?`openKindDefault`:e===`web`?`openKindWeb`:e===`markdown`?`openKindMarkdown`:e===`image`?`openKindImage`:e===`video`?`openKindVideo`:e===`code`?`openKindCode`:`openKindOther`}function q_(e){let{kind:t,t:n,board:r}=e,i=r.getSettings(),a=t===null?i.openers.fallback:i.openers.kinds[t]??{target:`preview`},[o,s]=Z(null),[c,l]=Z(null),[d,f]=Z(!1);Y(()=>{let e=!0;return r.canOpenDesktop().then(t=>{e&&s(t)}),()=>{e=!1}},[r]);let p=o,m=e=>{r.setOpener(t,e===`app`&&a.target===`app`?a:{target:e}),e!==`app`&&l(null)},h=async()=>{let e=r.lastOpenOf(t);if(e===void 0){r.notify(n(`openPickNeedFile`));return}f(!0);let i=await r.probeFileApplications(e.sessionId,e.path);if(f(!1),i===null){r.notify(n(`openAppListFailed`)),l([]);return}l(i)};return(0,u.jsxs)(`div`,{className:`db-field db-opener`,"data-db-opener":t??`default`,children:[(0,u.jsx)(`span`,{className:`db-field-label`,children:n(K_(t))}),(0,u.jsx)(G_,{label:n(K_(t)),value:a.target,options:[{value:`preview`,label:n(`openTargetPreview`)},{value:`default`,label:n(`openTargetDefault`),disabled:p===!1},{value:`app`,label:n(`openTargetApp`),disabled:p===!1},{value:`reveal`,label:n(`openTargetReveal`),disabled:p===!1}],onChange:m}),a.target===`app`?(0,u.jsxs)(`div`,{className:`db-opener-app`,children:[(0,u.jsx)(`button`,{type:`button`,className:`db-btn is-quiet`,disabled:d,onClick:()=>{h()},children:a.appName===void 0?n(`openPickApp`):a.appName}),c===null?null:(0,u.jsx)(`div`,{className:`db-opener-apps`,role:`listbox`,"aria-label":n(`openPickApp`),children:c.length===0?(0,u.jsx)(`span`,{className:`db-opener-empty`,children:n(`openPickNone`)}):c.map(e=>(0,u.jsxs)(`button`,{type:`button`,role:`option`,"aria-selected":e?.id===a.appId,className:`db-opener-app-row${e?.id===a.appId?` is-active`:``}`,onClick:()=>{r.setOpener(t,{target:`app`,...typeof e?.name==`string`?{appName:e.name}:{},...typeof e?.id==`string`?{appId:e.id}:{}}),l(null)},children:[(0,u.jsx)(`span`,{className:`db-opener-app-name`,children:String(e?.name??``)}),e?.default===!0?(0,u.jsx)(`span`,{className:`db-opener-app-tag`,children:n(`openAppDefault`)}):null]},String(e?.id??e?.name)))})]}):null]})}function J_(e){let{t,board:n,onClose:r}=e,i=n.getSettings(),a=X(null);return Y(()=>{let e=e=>{let t=e.target;t instanceof Node&&(a.current?.contains(t)||t instanceof Element&&t.closest(`[data-db="settings-trigger"]`)||r())},t=e=>{e.key===`Escape`&&r()};return document.addEventListener(`mousedown`,e),document.addEventListener(`keydown`,t),()=>{document.removeEventListener(`mousedown`,e),document.removeEventListener(`keydown`,t)}},[r]),(0,u.jsxs)(`div`,{className:`db-settings`,role:`dialog`,"aria-label":t(`settings`),ref:a,children:[(0,u.jsxs)(`header`,{className:`db-settings-head`,children:[(0,u.jsx)(`span`,{className:`db-settings-icon`,"aria-hidden":!0,children:(0,u.jsxs)(`svg`,{width:`15`,height:`15`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.7`,strokeLinecap:`round`,strokeLinejoin:`round`,children:[(0,u.jsx)(`circle`,{cx:`12`,cy:`12`,r:`3.2`}),(0,u.jsx)(`path`,{d:`M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.56V21a2 2 0 1 1-4 0v-.08a1.7 1.7 0 0 0-1.11-1.56 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.56-1H3a2 2 0 1 1 0-4h.08A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6h.08A1.7 1.7 0 0 0 10 3.04V3a2 2 0 1 1 4 0v.08A1.7 1.7 0 0 0 15 4.6a1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9v.08a1.7 1.7 0 0 0 1.56 1H21a2 2 0 1 1 0 4h-.08a1.7 1.7 0 0 0-1.52 1Z`})]})}),(0,u.jsxs)(`span`,{className:`db-settings-titles`,children:[(0,u.jsx)(`strong`,{children:t(`settings`)}),(0,u.jsx)(`span`,{children:t(`settingsHint`)})]}),(0,u.jsx)(`button`,{type:`button`,className:`db-settings-close`,"aria-label":t(`close`),onClick:r,children:`×`})]}),(0,u.jsxs)(`div`,{className:`db-settings-body`,children:[(0,u.jsxs)(`div`,{className:`db-field`,children:[(0,u.jsx)(`span`,{className:`db-field-label`,children:t(`settingsDefaultMode`)}),(0,u.jsx)(`div`,{className:`db-seg`,role:`group`,"aria-label":t(`settingsDefaultMode`),children:[`new`,`continue`,`fork`].map(e=>(0,u.jsx)(`button`,{type:`button`,"aria-pressed":i.defaultMode===e,className:i.defaultMode===e?`is-active`:``,onClick:()=>n.updateSettings({defaultMode:e}),children:t(e===`new`?`modeNew`:e===`continue`?`modeContinue`:`modeFork`)},e))})]}),(0,u.jsxs)(`div`,{className:`db-field`,children:[(0,u.jsx)(`span`,{className:`db-field-label`,children:t(`settingsThreshold`)}),(0,u.jsx)(`input`,{type:`number`,min:50,max:95,step:5,defaultValue:i.suggestNewAbove,onBlur:e=>n.updateSettings({suggestNewAbove:Number(e.target.value)})},`threshold-${i.suggestNewAbove}`)]}),(0,u.jsxs)(`div`,{className:`db-field`,children:[(0,u.jsx)(`span`,{className:`db-field-label`,children:t(`settingsMaxHandoff`)}),(0,u.jsx)(`input`,{type:`number`,min:500,max:8e3,step:500,defaultValue:i.maxHandoffChars,onBlur:e=>n.updateSettings({maxHandoffChars:Number(e.target.value)})},`handoff-${i.maxHandoffChars}`)]}),(0,u.jsxs)(`div`,{className:`db-field db-field-note`,children:[(0,u.jsx)(`span`,{className:`db-field-label`,children:t(`settingsOpeners`)}),(0,u.jsx)(`span`,{className:`db-field-hint`,children:t(`settingsOpenersHint`)})]}),lm.map(e=>e===null?(0,u.jsx)(q_,{kind:null,t,board:n},`default`):null),(0,u.jsxs)(`div`,{className:`db-field`,children:[(0,u.jsx)(`span`,{className:`db-field-label`,children:t(`settingsLinkRule`)}),(0,u.jsx)(G_,{label:t(`settingsLinkRule`),value:i.openers.link,options:[{value:`local-browser`,label:t(`openLinkLocal`)},{value:`browser`,label:t(`openLinkBrowser`)},{value:`system`,label:t(`openLinkSystem`)}],onChange:e=>n.setLinkRule(e)})]}),(0,u.jsxs)(`details`,{className:`db-opener-more`,children:[(0,u.jsx)(`summary`,{children:t(`settingsOpenersMore`)}),lm.map(e=>e===null?null:(0,u.jsx)(q_,{kind:e,t,board:n},e))]})]}),(0,u.jsxs)(`footer`,{className:`db-settings-foot`,children:[(0,u.jsx)(`button`,{className:`db-btn`,onClick:()=>n.resetSettings(),children:t(`settingsReset`)}),(0,u.jsx)(`button`,{className:`db-btn is-primary`,onClick:r,children:t(`close`)})]})]})}function Y_(e){let{item:t,active:n,index:r,t:i,onPick:a}=e;if(t.kind===`file`){let e=t.path.lastIndexOf(`/`),i=e>=0?t.path.slice(e+1):t.path;e>=0&&t.path.slice(0,e);let o=t.fileKind===`directory`;return(0,u.jsxs)(`button`,{className:`db-mention-item is-file${n?` is-active`:``}`,role:`option`,"aria-selected":n,"data-index":r,onMouseDown:e=>{e.preventDefault(),a(t)},children:[(0,u.jsx)(`span`,{className:`db-mention-glyph`,"aria-hidden":!0,children:o?(0,u.jsx)(`svg`,{width:`13`,height:`13`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.8`,strokeLinecap:`round`,strokeLinejoin:`round`,children:(0,u.jsx)(`path`,{d:`M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z`})}):(0,u.jsxs)(`svg`,{width:`13`,height:`13`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.8`,strokeLinecap:`round`,strokeLinejoin:`round`,children:[(0,u.jsx)(`path`,{d:`M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z`}),(0,u.jsx)(`path`,{d:`M14 3v5h5`})]})}),(0,u.jsxs)(`span`,{className:`db-mention-main`,children:[(0,u.jsx)(`span`,{className:`db-mention-title`,children:o?`${i}/`:i}),t.path===`${i}${o?`/`:``}`?null:(0,u.jsx)(`span`,{className:`db-mention-sub`,children:o?`${t.path}/`:t.path})]})]})}if(t.kind===`command`||t.kind===`skill`){let e=t.kind===`command`?t:null;return(0,u.jsxs)(`button`,{className:`db-mention-item is-${t.kind}${n?` is-active`:``}`,role:`option`,"aria-selected":n,"data-index":r,onMouseDown:e=>{e.preventDefault(),a(t)},children:[(0,u.jsx)(`span`,{className:`db-mention-glyph is-slash`,"aria-hidden":!0,children:`/`}),(0,u.jsxs)(`span`,{className:`db-mention-main`,children:[(0,u.jsx)(`span`,{className:`db-mention-title`,children:t.name}),t.description?(0,u.jsx)(`span`,{className:`db-mention-sub`,children:t.description}):null]}),(0,u.jsxs)(`span`,{className:`db-mention-meta`,children:[e?.hint?(0,u.jsx)(`span`,{className:`db-mention-hint`,children:e.hint}):null,t.kind===`skill`&&!t.modelInvocable?(0,u.jsx)(`span`,{className:`db-mention-tag`,children:i(`mentionSkillUserOnly`)}):null]})]})}let o=t.kind===`session`?t:null,s=t.kind===`workspace`?t:null;return(0,u.jsxs)(`button`,{className:`db-mention-item${t.kind===`session`?` is-session`:``}${n?` is-active`:``}`,role:`option`,"aria-selected":n,"data-index":r,onMouseDown:e=>{e.preventDefault(),a(t)},children:[(0,u.jsxs)(`span`,{className:`db-mention-main`,children:[(0,u.jsx)(`span`,{className:`db-mention-title`,children:o?o.title:s?.title}),(0,u.jsx)(`span`,{className:`db-mention-sub`,children:o?o.workspaceTitle:s?.path})]}),(0,u.jsx)(`span`,{className:`db-mention-meta`,children:o?(0,u.jsxs)(u.Fragment,{children:[o.running?(0,u.jsx)(`span`,{className:`db-dot is-running`}):null,(0,u.jsx)(`span`,{children:Pm(o.lastActiveAt,i)}),o.percent===null?null:(0,u.jsxs)(`span`,{className:`db-mention-ctx`,children:[o.percent,`%`]})]}):(0,u.jsxs)(u.Fragment,{children:[s&&s.runningCount>0?(0,u.jsx)(`span`,{className:`db-dot is-running`}):null,(0,u.jsx)(`span`,{children:i(`workspaceSessions`,{n:s?.sessionCount??0})})]})})]})}function X_(e){let{t,kind:n,items:r,index:i,loading:a,drillPath:o,onUp:s,empty:c,onPick:l}=e,d=X(null);if(Y(()=>{let e=d.current;if(e===null)return;let t=e.querySelector(`[data-index="${i}"]`);if(t===null)return;let n=e.getBoundingClientRect(),r=t.getBoundingClientRect();r.top<n.top?e.scrollTop-=n.top-r.top:r.bottom>n.bottom&&(e.scrollTop+=r.bottom-n.bottom)},[i,r.length]),r.length===0)return(0,u.jsx)(`div`,{className:`db-mention`,children:(0,u.jsx)(`div`,{className:`db-mention-empty`,children:a?t(`mentionLoading`):c??t(n===`@`?`mentionNoFiles`:n===`/`?`mentionNoCommands`:`mentionEmpty`)})});let f=[],p=null,m=e=>{switch(e.kind){case`session`:return t(`mentionSessions`);case`workspace`:return t(`mentionWorkspaces`);case`file`:return t(`mentionFiles`);case`command`:return t(`mentionCommands`);case`skill`:return t(`mentionSkills`);default:return``}};return r.forEach((e,n)=>{e.kind!==p&&(f.push((0,u.jsx)(`div`,{className:`db-mention-section`,children:m(e)},`section-${e.kind}`)),p=e.kind);let r=e.kind===`session`?`s-${e.id}`:e.kind===`workspace`?`w-${e.workspaceId}`:e.kind===`file`?`f-${e.path}`:e.kind===`command`?`c-${e.name}`:`k-${e.name}`;f.push((0,u.jsx)(Y_,{item:e,active:n===i,index:n,t,onPick:l},r))}),(0,u.jsxs)(`div`,{className:`db-mention`,role:`listbox`,ref:d,children:[n===`@`&&o?(0,u.jsxs)(`div`,{className:`db-mention-crumb`,children:[s?(0,u.jsx)(`button`,{type:`button`,className:`db-mention-up`,title:t(`mentionUp`),"aria-label":t(`mentionUp`),onMouseDown:e=>{e.preventDefault(),s()},children:(0,u.jsxs)(`svg`,{width:`11`,height:`11`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`2`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`path`,{d:`m12 19V5`}),(0,u.jsx)(`path`,{d:`m5 12 7-7 7 7`})]})}):null,(0,u.jsxs)(`span`,{className:`db-mention-path`,children:[`@`,o]})]}):null,f,(0,u.jsx)(`div`,{className:`db-mention-foot`,children:t(`mentionHint`)})]})}function Z_(e){let{t,board:n,input:r,workspaceId:i,commandSessionId:a,commandReady:o,resolveCommandSession:s,attachments:c,targets:l,onTarget:d,openModel:f,openPermission:p,pickFile:m,clear:h}=e,[g,_]=Z(null),[v,y]=Z(0),[b,x]=Z([]),[S,C]=Z([]),[w,T]=Z([]),[E,D]=Z(!1);Y(()=>{if(!g||g.kind!==`@`)return;if(!i){x([]),D(!1);return}let e=new AbortController;D(!0);let t=window.setTimeout(()=>{n.loadFileReferences(i,g.query,g.quoted===!0,e.signal).then(t=>{e.signal.aborted||x(t)}).finally(()=>{e.signal.aborted||D(!1)})},100);return()=>{window.clearTimeout(t),e.abort()}},[g?.kind,g?.query,g?.quoted,i,n]),Y(()=>{if(!g||g.kind!==`/`)return;if(!o){C([]),T([]),D(!1);return}let e=new AbortController;return D(!0),n.loadCommandsAndSkills(i,a.length>0?a:null,e.signal).then(t=>{e.signal.aborted||(C(t.commands),T(t.skills))}).finally(()=>{e.signal.aborted||D(!1)}),()=>e.abort()},[g?.kind,i,o,a,n]);let O=Qp(()=>{if(!g)return[];if(g.kind===`#`)return l===void 0?[]:l(g.query);let e=g.query.trim().toLowerCase(),n=t=>e.length===0||t.toLowerCase().includes(e);if(g.kind===`@`)return b.filter(e=>n(e.path));let r=[];f!==void 0&&r.push({kind:`command`,name:`model`,description:t(`commandModelHint`),attachments:!1}),m!==void 0&&r.push({kind:`command`,name:`file`,description:t(`commandFileHint`),attachments:!1});let i=r.filter(e=>n(`${e.name} ${e.description??``}`)),a=S.filter(e=>n(`${e.name} ${e.description??``}`)).map(e=>e),o=w.filter(e=>n(`${e.name} ${e.description??``}`)).map(e=>e);return[...i,...a,...o]},[g,l,b,S,w,t,f,m]),k=g?.kind===`@`&&g.query.includes(`/`)?g.query.slice(0,g.query.lastIndexOf(`/`)+1):void 0;Y(()=>{y(e=>Math.min(e,Math.max(0,O.length-1)))},[O.length]),Y(()=>{x([]),C([]),T([]),_(null),y(0)},[i]);let A=()=>{if(!g||g.kind!==`@`||k===void 0)return;let e=k.replace(/\/+$/u,``),t=e.lastIndexOf(`/`),n=t>=0?e.slice(0,t+1):``,i=n.length>0?g.quoted?`@"${n}`:`@${n}`:`@`;r.current?.replaceWithText(g.start,g.caret,i),_({kind:`@`,start:g.start,caret:g.start+i.length,query:n,quoted:g.quoted===!0}),y(0),r.current?.focus()},j=async e=>{if(!g)return;let i=g.start,a=g.caret,o=()=>{_(null),y(0)},l=e=>{r.current?.replaceWithChip(i,a,e),o()},u=e=>{r.current?.replaceWithText(i,a,e),o()};if(e.kind===`file`){let t=dh(e.path,e.fileKind,g.quoted===!0);if(t===void 0)return;if(e.fileKind===`directory`){r.current?.replaceWithText(i,a,t),y(0);return}l({kind:`file`,text:t,label:e.path.split(`/`).at(-1)??e.path});return}if(e.kind===`skill`){l({kind:`skill`,text:`/${e.name} `,label:`/${e.name}`});return}if(e.kind===`command`){if(e.name===`model`&&f!==void 0){u(``),f();return}if(e.name===`file`&&m!==void 0){u(``),m();return}if(e.name===`permission`&&p!==void 0){u(``),p();return}if(e.attachments===!1&&c.length>0){n.notify(t(`commandAttachmentsUnsupported`));return}if(e.hint===void 0){let i=await s();if(!i){n.notify(t(`commandNeedsWorkspace`));return}u(``);try{let t=await n.executeCommand(i,`/${e.name}`,c);t.length>0&&n.notify(t),h!==void 0&&(r.current?.text().trim().length??1)===0&&h()}catch(e){n.notify(km(e))}return}l({kind:`command`,text:`/${e.name} `,label:`/${e.name}`});return}r.current?.replaceWithText(i,a,``),o(),d?.(e),r.current?.focus()},M=async e=>{let o=e.trim();if(!o.startsWith(`/`))return!1;let l=S,u=w;if(l.length===0&&u.length===0){let e=await n.loadCommandsAndSkills(i,a.length>0?a:null);l=e.commands,u=e.skills}let d=o.slice(1).split(/\s+/u)[0]??``,g=l.find(e=>e.name===d);if(g===void 0)return!1;let _=o.slice(1+d.length).trim(),v=()=>{ee(),r.current?.setText(``)};if(d===`model`&&f!==void 0)return v(),f(),!0;if(d===`file`&&m!==void 0)return v(),m(),!0;if(d===`permission`&&_.length===0&&p!==void 0)return v(),p(),!0;if(!g.attachments&&c.length>0)return n.notify(t(`commandAttachmentsUnsupported`)),!0;let y=await s();if(!y)return n.notify(t(`commandNeedsWorkspace`)),!0;try{let e=await n.executeCommand(y,o,c);e.length>0&&n.notify(e),v(),h?.()}catch(e){n.notify(km(e))}return!0},N=e=>{let t=e===null?null:lh(e.text,e.caret);_(t!==null&&t.kind===`#`&&l===void 0?null:t),y(0)},P=e=>{if(g!==null){if(e.key===`ArrowDown`){e.preventDefault(),y(e=>Math.min(O.length-1,e+1));return}if(e.key===`ArrowUp`){e.preventDefault(),y(e=>Math.max(0,e-1));return}e.key===`Escape`&&(e.preventDefault(),ee())}},ee=()=>{_(null),y(0)};return{menu:g===null?null:(0,u.jsx)(X_,{t,kind:g.kind,items:O,index:v,loading:E,drillPath:g.kind===`@`?k:void 0,onUp:g.kind===`@`&&k!==void 0?A:void 0,empty:i===null&&g.kind!==`#`?t(`mentionNoWorkspace`):void 0,onPick:e=>{j(e)}}),scan:N,handleKey:P,handleEnter:()=>{if(g===null)return!1;let e=O[v];return e===void 0?!1:(j(e),!0)},runCommandLine:M,commands:S,skills:w,close:ee}}function Q_(e){let{t,rows:n,totalSessions:r,selectedId:i,auto:a,onPick:o,onClose:s}=e,[c,l]=Z(``),[d,f]=Z(20);Y(()=>{f(20)},[c,n]);let p=c.trim(),m=Qp(()=>{if(p.length===0)return n;let e=p.toLowerCase();return n.filter(t=>t.displayTitle.toLowerCase().includes(e))},[n,p]),h=m.slice(0,d),g=m.length-h.length,_=Math.max(0,r-n.length),v=p.length>0?t(`targetMatched`,{n:m.length,total:n.length}):_>0?`${t(`targetCount`,{n:n.length})} · ${t(`targetHidden`,{n:_})}`:t(`targetCount`,{n:n.length}),y=()=>{g<=0||f(e=>e+20)};return(0,u.jsxs)(`div`,{className:`db-picker db-picker-target`,role:`listbox`,"aria-label":t(`targetPick`),children:[(0,u.jsxs)(`div`,{className:`db-picker-search`,onMouseDown:e=>e.stopPropagation(),children:[(0,u.jsxs)(`svg`,{width:`12`,height:`12`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.9`,strokeLinecap:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`circle`,{cx:`11`,cy:`11`,r:`6.5`}),(0,u.jsx)(`path`,{d:`m16 16 4.5 4.5`})]}),(0,u.jsx)(`input`,{autoFocus:!0,value:c,placeholder:t(`targetSearch`),"aria-label":t(`targetSearch`),onChange:e=>l(e.target.value),onMouseDown:e=>e.stopPropagation(),onKeyDown:e=>{if(e.key===`Escape`){e.preventDefault(),s();return}if(e.key===`Enter`){e.preventDefault();let t=m[0];t&&(o(t.id),s())}}}),c.length>0?(0,u.jsx)(`button`,{type:`button`,"aria-label":t(`targetSearchClear`),onMouseDown:e=>e.preventDefault(),onClick:()=>l(``),children:`×`}):null]}),(0,u.jsx)(`div`,{className:`db-picker-note`,children:v}),(0,u.jsxs)(`div`,{className:`db-picker-list`,onScroll:e=>{let t=e.currentTarget;g>0&&t.scrollTop+t.clientHeight>=t.scrollHeight-32&&y()},children:[p.length===0?(0,u.jsx)(`button`,{className:`db-mention-item${i===``?` is-active`:``}`,role:`option`,"aria-selected":i===``,onMouseDown:e=>{e.preventDefault(),o(``),s()},children:(0,u.jsxs)(`span`,{className:`db-mention-main`,children:[(0,u.jsx)(`span`,{className:`db-mention-title`,children:a?t(`targetAuto`,{title:a.displayTitle}):t(`targetAutoEmpty`)}),(0,u.jsx)(`span`,{className:`db-mention-sub`,children:t(`autoSession`)})]})}):null,(0,u.jsx)(`div`,{className:`db-mention-section`,children:t(`mentionSessions`)}),n.length===0?(0,u.jsx)(`div`,{className:`db-mention-empty`,children:t(`noTarget`)}):null,n.length>0&&m.length===0?(0,u.jsx)(`div`,{className:`db-mention-empty`,children:t(`targetSearchEmpty`)}):null,h.map(e=>{let n=Mm(e);return(0,u.jsxs)(`button`,{className:`db-mention-item is-session${i===e.id?` is-active`:``}`,role:`option`,"aria-selected":i===e.id,onMouseDown:t=>{t.preventDefault(),o(e.id),s()},children:[(0,u.jsxs)(`span`,{className:`db-mention-main`,children:[(0,u.jsx)(`span`,{className:`db-mention-title`,children:e.displayTitle}),(0,u.jsx)(`span`,{className:`db-mention-sub`,children:Pm(Vm(e),t)})]}),(0,u.jsxs)(`span`,{className:`db-mention-meta`,children:[e.running?(0,u.jsx)(`span`,{className:`db-dot is-running`}):null,n?(0,u.jsxs)(`span`,{className:`db-mention-ctx`,children:[n.percent,`%`]}):null]})]},e.id)})]}),g>0?(0,u.jsx)(`button`,{type:`button`,className:`db-picker-more`,onMouseDown:e=>e.preventDefault(),onClick:y,children:t(`targetMore`,{n:g})}):null]})}function $_(e){let{t,choice:n,sources:r,onPick:i,onClose:a}=e,[o,s]=Z(``),[c,l]=Z(20);Y(()=>{l(20)},[o,r]);let d=o.trim().toLowerCase(),f=Qp(()=>d.length===0?r:r.filter(e=>`${e.title} ${e.workspaceTitle}`.toLowerCase().includes(d)),[r,d]),p=f.slice(0,c),m=f.length-p.length,h=d.length>0?t(`handoffMatched`,{n:f.length,total:r.length}):t(`handoffCount`,{n:r.length}),g=(e,t,n,r,i)=>(0,u.jsx)(`button`,{type:`button`,className:`db-handoff-item${r?` is-active`:``}`,role:`option`,"aria-selected":r,onMouseDown:e=>{e.preventDefault(),i()},children:(0,u.jsxs)(`span`,{className:`db-mention-main`,children:[(0,u.jsx)(`span`,{className:`db-mention-title`,children:t}),n?(0,u.jsx)(`span`,{className:`db-mention-sub`,children:n}):null]})},e);return(0,u.jsxs)(`div`,{className:`db-picker db-picker-target db-handoff-menu`,role:`listbox`,"aria-label":t(`handoffPick`),children:[(0,u.jsxs)(`div`,{className:`db-picker-search`,onMouseDown:e=>e.stopPropagation(),children:[(0,u.jsxs)(`svg`,{width:`12`,height:`12`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.9`,strokeLinecap:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`circle`,{cx:`11`,cy:`11`,r:`6.5`}),(0,u.jsx)(`path`,{d:`m16 16 4.5 4.5`})]}),(0,u.jsx)(`input`,{autoFocus:!0,value:o,placeholder:t(`handoffSearch`),"aria-label":t(`handoffSearch`),onChange:e=>s(e.target.value),onMouseDown:e=>e.stopPropagation(),onKeyDown:e=>{if(e.key===`Escape`){e.preventDefault(),a();return}if(e.key===`Enter`){e.preventDefault();let t=f[0];t&&i(t.sessionId)}}}),o.length>0?(0,u.jsx)(`button`,{type:`button`,"aria-label":t(`searchClear`),onMouseDown:e=>e.preventDefault(),onClick:()=>s(``),children:`×`}):null]}),(0,u.jsx)(`div`,{className:`db-picker-note`,children:h}),(0,u.jsxs)(`div`,{className:`db-picker-list`,onScroll:e=>{let t=e.currentTarget;m>0&&t.scrollTop+t.clientHeight>=t.scrollHeight-32&&l(e=>e+20)},children:[r.length===0?(0,u.jsx)(`div`,{className:`db-mention-empty`,children:t(`handoffEmpty`)}):null,r.length>0&&f.length===0?(0,u.jsx)(`div`,{className:`db-mention-empty`,children:t(`handoffSearchEmpty`)}):null,p.map(e=>g(e.sessionId,e.title,`${t(`handoffMeta`,{workspace:e.workspaceTitle,time:Pm(e.at,t)})}${e.percent===null?``:` · ${e.percent}%`}`,n===e.sessionId,()=>i(e.sessionId)))]}),m>0?(0,u.jsx)(`button`,{type:`button`,className:`db-picker-more`,onMouseDown:e=>e.preventDefault(),onClick:()=>l(e=>e+20),children:t(`targetMore`,{n:m})}):null,(0,u.jsx)(`div`,{className:`db-mention-foot`,children:t(`handoffMenuHint`)})]})}function ev(e){let{t,board:n,workspaces:r,sessions:i,settings:a,models:o,modelDefault:s,permissions:c,permissionDefault:l,agents:d,workspaceId:f,onWorkspace:p,todos:m,prefill:h,quote:g}=e,_=n.draftOf(`composer`),[v,y]=Z(_?.text??``),[b,x]=Z(_?.mode??a.defaultMode),[S,C]=Z(_?.targetSessionId??``),[w,T]=Z(null),[E,D]=Z(_?.handoff===void 0?{status:`idle`}:{status:`ready`,source:_.handoff.source,text:_.handoff.text}),[O,k]=Z(!1),A=X(0),[j,M]=Z(_?.model??``),[N,P]=Z(_?.effort??``),[ee,te]=Z(_?.permission??``),[ne,re]=Z(_?.agent??``),[ie,ae]=Z(_?.todoId??``),[oe,se]=Z(!1),[ce,le]=Z(!1),[ue,F]=Z(!1),de=Hg(n,t,_?.attachments),fe=X(mg(_?.quotes??[],_?.text??``)).current,I=X(null),pe=X(f),me=X(()=>void 0);me.current=de.addFiles,Y(()=>{let e=nm?.browser;if(e)return e.registerTarget({key:`composer`,label:t(`browserComposer`),input:I,addFiles:e=>me.current(e)})},[t]);let L=r.find(e=>e.workspaceId===f),he=ie.length>0?m.find(e=>e.id===ie):void 0;Y(()=>{f&&!L&&r.length>0&&p(null)},[f,L,r.length,p]),Y(()=>{if(!ce&&!ue)return;let e=()=>{le(!1),F(!1)};return document.addEventListener(`mousedown`,e),()=>document.removeEventListener(`mousedown`,e)},[ce,ue]),Y(()=>{let e=I.current;e!==null&&e.text()!==v&&e.setText(v)},[v]),Y(()=>{g!==null&&I.current?.insertQuote(g.text)},[g]),Y(()=>{let e=pe.current;pe.current=f,!(e===null||e===f)&&y(e=>uh(e))},[f]),Y(()=>{if(v.trim().length===0&&de.attachments.length===0&&ie.length===0&&S.length===0&&b===a.defaultMode&&ne.length===0&&E.status===`idle`){n.clearDraft(`composer`);return}n.saveDraft(`composer`,{text:v,attachments:de.attachments,mode:b,targetSessionId:S,model:j,effort:N,permission:ee,agent:ne,...ie.length===0?{}:{todoId:ie},...E.status===`ready`?{handoff:{source:E.source,text:E.text}}:{}})},[n,v,de.attachments,b,S,j,N,ee,ne,ie,E,a.defaultMode]),Y(()=>{S.length!==0&&Object.keys(i.byId).length!==0&&(i.byId[S]||C(``))},[i,S]);let ge=Qp(()=>{let e=[];for(let t of r)for(let n of t.sessionIds){let r=i.byId[n];!r||r.blank||e.push({row:r,workspace:t})}return e.sort((e,t)=>Vm(t.row)-Vm(e.row)),e},[r,i]),_e=Qp(()=>(L?.sessionIds??[]).map(e=>i.byId[e]).filter(Boolean).filter(e=>!e.blank).sort((e,t)=>Vm(t)-Vm(e)),[L,i]),ve=_e.find(e=>!e.running)??_e[0]??null,ye=S?i.byId[S]??null:ve,be=Mm(ye),xe=Lg(i,b===`new`?void 0:ye?.id,s),Se=Rg(i,b===`new`?void 0:ye?.id),Ce=zg(i,b===`new`?void 0:ye?.id),we=X(new Set);Y(()=>{let e=b===`new`?void 0:ye?.id;!e||we.current.has(e)||(we.current.add(e),n.ensureProjections(e))},[n,b,ye?.id]);let R=E.status!==`idle`,Te=E.status===`ready`,Ee=Qp(()=>ge.map(e=>({sessionId:e.row.id,title:e.row.displayTitle,workspaceTitle:e.workspace.title,workspacePath:e.workspace.path,at:Vm(e.row),percent:Mm(e.row)?.percent??null})),[ge]),De=async e=>{let r=A.current+1;A.current=r,D({status:`loading`,source:e});try{let i=await n.readSessionEvents(e.sessionId);if(A.current!==r)return;let o=xh({sessionId:e.sessionId,title:e.title,workspaceTitle:e.workspaceTitle,when:Pm(e.at,t),events:i.events,workspacePath:e.workspacePath,budget:a.maxHandoffChars,partial:i.partial});if(o.length===0)throw Error(t(`handoffEmptySession`));D({status:`ready`,source:e,text:o})}catch(t){if(A.current!==r)return;D({status:`error`,source:e,message:km(t)})}},Oe=e=>{if(F(!1),E.status===`ready`&&E.source.sessionId===e)return;let t=e===`none`?void 0:Ee.find(t=>t.sessionId===e);if(!t){A.current+=1,D({status:`idle`});return}De(t)},ke=()=>{A.current+=1,D({status:`idle`}),F(!1),k(!1)},Ae=e=>{let t=Ee.find(t=>t.sessionId===e);if(t!==void 0)return t;let n=i.byId[e];if(n===void 0)return;let a=r.find(t=>t.sessionIds.includes(e));return{sessionId:e,title:n.displayTitle,workspaceTitle:a===void 0?``:Sh(a),workspacePath:a?.path??``,at:Vm(n),percent:Mm(n)?.percent??null}};Y(()=>{if(h){if(p(h.workspaceId),F(!1),le(!1),h.kind===`todo`&&h.todo!==void 0)pe.current=h.workspaceId,C(``),x(`new`),M(h.todo.model),P(h.todo.effort),te(h.todo.permission),re(h.todo.agentPreset),A.current+=1,D({status:`idle`}),k(!1),ae(h.todo.id),y(h.todo.prompt);else if(h.kind===`continue`)ae(``),C(h.sessionId),x(`continue`);else{ae(``),C(``),x(`new`);let e=Lg(i,h.sessionId,s);M(e===null?``:`${e.provider}/${e.model}`),P(e?.reasoningEffort??``),te(Rg(i,h.sessionId)??``),re(h.agentPreset??zg(i,h.sessionId)??``);let t=Ae(h.sessionId);t===void 0?(A.current+=1,D({status:`idle`})):De(t)}window.requestAnimationFrame(()=>{I.current?.focus()})}},[h?.nonce]);let je=Xp(e=>{let t=e.trim().toLowerCase(),n=e=>t.length===0||e.toLowerCase().includes(t),a=ge.filter(e=>n(`${e.row.displayTitle} ${e.workspace.title}`)).sort((e,t)=>{let n=e.workspace.workspaceId===f?0:1,r=t.workspace.workspaceId===f?0:1;return n===r?Vm(t.row)-Vm(e.row):n-r}).slice(0,5).map(e=>({kind:`session`,id:e.row.id,title:e.row.displayTitle,workspaceId:e.workspace.workspaceId,workspaceTitle:e.workspace.title,lastActiveAt:Vm(e.row),percent:Mm(e.row)?.percent??null,running:e.row.running}));return[...r.filter(e=>n(`${e.title} ${e.path}`)).map(e=>{let t=e.sessionIds.map(e=>i.byId[e]).filter(Boolean);return{kind:`workspace`,workspaceId:e.workspaceId,title:Sh(e),path:e.path,sessionCount:t.length,runningCount:t.filter(e=>e.running).length,lastActiveAt:t.reduce((e,t)=>Math.max(e,Vm(t)),0)}}).sort((e,t)=>t.lastActiveAt-e.lastActiveAt).slice(0,6),...a]},[ge,r,i,f]),Me=e=>{if(e===`model`&&(o?.length??0)===0){n.notify(t(`modelUnavailable`));return}if(e===`permission`&&(c?.length??0)===0){n.notify(t(`permissionUnavailable`));return}T({kind:e,nonce:Date.now()})},Ne=b===`new`?``:S||ve?.id||``,z=Z_({t,board:n,input:I,workspaceId:f,commandSessionId:Ne,commandReady:L!==void 0&&(b===`new`||Ne.length>0),resolveCommandSession:()=>n.commandSessionId(L?.workspaceId??null,b===`new`?null:S||ve?.id||null),attachments:de.attachments,targets:je,onTarget:e=>{e.kind===`session`?(p(e.workspaceId),C(e.id),x(`continue`)):(p(e.workspaceId),C(``),x(`new`))},openModel:()=>Me(`model`),openPermission:()=>Me(`permission`),pickFile:()=>de.pick(),clear:()=>de.clear()}),Pe=()=>{C(``),x(`new`),ke()},Fe=()=>{p(null),C(``),x(`new`),ke()},B=async()=>{let e=v.trim(),r=e;if(oe||!L||e.length===0&&de.attachments.length===0)return;let i=de.attachments,a=v.startsWith(`> `)?[e]:[],o=he;se(!0);let s=!1;try{if(ie.length>0&&o===void 0)throw Error(t(`todoLinkMissing`));if(o===void 0&&a.length===0&&r.startsWith(`/`)&&await z.runCommandLine(r))return;let c=e.length>0?e:`请看附件。`,l=b===`new`?void 0:S||ve?.id,u;if(o!==void 0){if(o.stage!==`open`)throw Error(t(`todoErrNotOpen`));let e=n.todoRunsOf(o.id);if(e.some(e=>jp.has(e.status)))throw Error(t(`todoErrActiveRun`));if(!o.rerunnable&&e.some(e=>e.status===`succeeded`))throw Error(t(`todoErrNotRerunnable`));let r=l===void 0?void 0:n.getThreads().find(e=>e.sessionId===l);if(b!==`new`&&n.threadHasTodoRun(r?.id,l))throw Error(t(`todoErrThreadTaken`));let i=Up({...o.policy,model:j,effort:N,permission:ee,agentPreset:b===`new`?ne:r?.agentPreset??``}),a={...Wp(o),workspaceId:L.workspaceId,workspacePath:L.path};u=await n.createTodoRun({todoId:o.id,launch:`composer`,brief:a,policy:i,prompt:c})}s=!0;let d=await n.dispatch({workspaceId:L.workspaceId,workspaceTitle:Sh(L),task:c,mode:b,sessionId:l,...b===`new`?{reuseSessionId:n.draftSessionIdFor(L.workspaceId)}:{},...b===`new`&&Te?{handoff:{text:E.text}}:{},...b===`new`&&ne.length>0?{agentPreset:ne}:{},attachments:i,controls:{model:j,effort:N,permission:ee},...o===void 0||u===void 0?{}:{displayTitle:o.title,onThread:async(e,t)=>{await n.updateTodoRun(u.id,{threadId:e.id,startTurnId:t.id,...e.sessionId===void 0?{}:{sessionId:e.sessionId}})}}});if(u!==void 0)try{await n.updateTodoRun(u.id,{threadId:d.thread.id,...d.turnId===void 0?{}:{startTurnId:d.turnId},...d.thread.sessionId===void 0?{}:{sessionId:d.thread.sessionId}})}catch{}y(``),z.close(),de.clear(),n.clearDraft(`composer`),ke(),ae(``)}catch(e){s||n.setError(km(e))}finally{se(!1)}},Ie=b===`new`&&R&&!Te,V=E.status===`idle`?t(`handoffPick`):E.status===`loading`?t(`handoffGenerating`):E.status===`error`?t(`handoffFailed`):t(`handoffChip`,{title:E.source.title}),Le=E.status===`idle`?t(`handoffNone`):E.status===`loading`?t(`handoffGeneratingHint`,{title:E.source.title}):E.status===`error`?t(`handoffFailedHint`,{message:E.message}):t(`handoffChip`,{title:E.source.title}),Re=!!L&&!oe&&!Ie&&(v.trim().length>0||de.attachments.length>0)&&(b===`new`||!!(S||ve)),H=``,ze=!1;return L?Ie?(H=E.status===`error`?t(`handoffFailedHint`,{message:E.message}):t(`handoffNeedReady`),ze=!0):b===`new`?H=``:ye?be!==null&&be.percent>=a.suggestNewAbove&&(H=t(`suggestNew`,{percent:be.percent}),ze=!0):(H=t(`noTarget`),ze=!0):H=t(`noWorkspace`),(0,u.jsxs)(`div`,{className:`db-composer`,children:[(0,u.jsxs)(`div`,{className:`db-composer-box`,onDragOver:e=>e.preventDefault(),onDrop:de.onDrop,children:[(0,u.jsxs)(`div`,{className:`db-composer-head`,children:[(0,u.jsx)(`div`,{className:`db-modes`,role:`tablist`,children:[`new`,`continue`,`fork`].map(e=>(0,u.jsx)(`button`,{role:`tab`,"aria-selected":b===e,className:`db-mode${b===e?` is-active`:``}`,onClick:()=>x(e),children:t(e===`new`?`modeNew`:e===`continue`?`modeContinue`:`modeFork`)},e))}),(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(Vg,{t,agents:d,value:ne,mode:b,current:Ce,onChange:re,onRefresh:()=>n.refreshAgents()})]}),L?(0,u.jsxs)(`span`,{className:`db-target`,children:[(0,u.jsxs)(`span`,{className:`db-target-chip`,children:[(0,u.jsxs)(`span`,{className:`db-target-label`,title:L.path,children:[`#`,Sh(L)]}),(0,u.jsx)(`button`,{type:`button`,"aria-label":t(`clearWorkspace`),title:t(`clearWorkspace`),onClick:Fe,children:`×`})]}),b!==`new`&&ye?(0,u.jsxs)(`span`,{className:`db-target-chip is-session`,children:[(0,u.jsxs)(`span`,{className:`db-target-session`,title:ye.displayTitle,children:[`「`,ye.displayTitle,`」`]}),(0,u.jsx)(`button`,{type:`button`,"aria-label":t(`clearSession`),title:t(`clearSession`),onClick:Pe,children:`×`})]}):null,b===`new`?(0,u.jsxs)(`span`,{className:`db-handoff-wrap`,onMouseDown:e=>e.stopPropagation(),children:[(0,u.jsxs)(`span`,{className:`db-handoff-chip${R?``:` is-off`}${E.status===`error`?` is-error`:``}${E.status===`loading`?` is-busy`:``}`,children:[(0,u.jsxs)(`button`,{type:`button`,className:`db-handoff-btn`,"aria-label":t(`handoffPick`),"aria-expanded":ue,title:Le,onClick:e=>{e.stopPropagation(),F(e=>!e)},children:[(0,u.jsxs)(`svg`,{width:`12`,height:`12`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.9`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`path`,{d:`M4 6h9a3 3 0 0 1 3 3v9`}),(0,u.jsx)(`path`,{d:`m13 15 3 3 3-3`})]}),(0,u.jsx)(`span`,{className:`db-handoff-title`,children:V}),(0,u.jsx)(`span`,{className:`db-caret`,children:`▾`})]}),E.status===`ready`?(0,u.jsx)(`button`,{type:`button`,className:`db-handoff-act`,"aria-label":t(`handoffPreview`),title:t(`handoffPreview`),onClick:e=>{e.stopPropagation(),k(!0)},children:(0,u.jsxs)(`svg`,{width:`11`,height:`11`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.9`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`path`,{d:`M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z`}),(0,u.jsx)(`circle`,{cx:`12`,cy:`12`,r:`2.6`})]})}):null,E.status===`error`?(0,u.jsx)(`button`,{type:`button`,className:`db-handoff-act`,"aria-label":t(`handoffRetry`),title:t(`handoffRetry`),onClick:e=>{e.stopPropagation(),De(E.source)},children:(0,u.jsxs)(`svg`,{width:`11`,height:`11`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.9`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`path`,{d:`M20 11a8 8 0 1 0-2.3 5.7`}),(0,u.jsx)(`path`,{d:`M20 5v6h-6`})]})}):null,R?(0,u.jsx)(`button`,{type:`button`,className:`db-handoff-x`,"aria-label":t(`handoffClear`),title:t(`handoffClear`),onClick:e=>{e.stopPropagation(),ke()},children:`×`}):null]}),ue?(0,u.jsx)(`span`,{onMouseDown:e=>e.stopPropagation(),children:(0,u.jsx)($_,{t,choice:R?E.source.sessionId:`none`,sources:Ee,onPick:Oe,onClose:()=>F(!1)})}):null]}):null]}):null,he?(0,u.jsxs)(`div`,{className:`db-todo-link`,"data-db":`todo-link`,children:[(0,u.jsx)(`span`,{className:`db-todo-link-label`,children:t(`todoLinkPrefix`)}),(0,u.jsx)(`span`,{className:`db-todo-link-title`,title:he.goal,children:he.title}),(0,u.jsx)(`button`,{type:`button`,"aria-label":t(`todoUnlink`),title:t(`todoUnlink`),onClick:()=>ae(``),children:`×`})]}):null,(0,u.jsx)(Kg,{items:de.attachments,t,onRemove:de.remove}),(0,u.jsx)(Hd,{ref:I,initialText:fe,placeholder:t(`composerPlaceholder`),label:t(`composerPlaceholder`),className:`db-composer-ta db-input`,boxClassName:`db-input-box is-flush`,minHeight:52,removeQuoteLabel:t(`quoteRemove`),find:pg(t),onChange:(e,t)=>{y(e),z.scan(t)},onSubmit:B,onFiles:e=>de.addFiles(e),onEnter:()=>z.handleEnter(),onKeyDown:e=>{z.handleKey(e)}}),z.menu,(0,u.jsxs)(`div`,{className:`db-composer-bar`,children:[(0,u.jsx)(Yg,{t,onPick:de.pick,inputRef:de.inputRef,onFiles:de.addFiles}),(0,u.jsx)(Bg,{t,models:o,permissions:c,model:j,effort:N,permission:ee,current:xe,currentPermission:Se,permissionDefault:l,request:w,onModel:e=>{M(e),P(``)},onEffort:P,onPermission:te}),L?b===`new`?null:(0,u.jsxs)(`span`,{className:`db-target-wrap`,onMouseDown:e=>e.stopPropagation(),children:[(0,u.jsxs)(`button`,{className:`db-target-btn`,"aria-label":t(`targetPick`),title:ye===null?t(`targetPick`):b===`fork`?t(`targetHintFork`,{title:ye.displayTitle}):t(`targetHintContinue`,{title:ye.displayTitle,time:Pm(Vm(ye),t)}),onClick:e=>{e.stopPropagation(),le(e=>!e)},children:[(0,u.jsx)(`span`,{className:`db-target-btn-title`,children:ye?ye.displayTitle:t(`noTarget`)}),ye?(0,u.jsxs)(`span`,{className:`db-target-btn-meta`,children:[Pm(Vm(ye),t),be?` · ${be.percent}%`:``]}):null,(0,u.jsx)(`span`,{className:`db-caret`,children:`▾`})]}),ce?(0,u.jsx)(`span`,{onMouseDown:e=>e.stopPropagation(),children:(0,u.jsx)(Q_,{t,rows:_e,totalSessions:L?.sessionIds.length??0,selectedId:S,auto:ve,onPick:e=>C(e),onClose:()=>le(!1)})}):null]}):null,H.length>0?(0,u.jsx)(`span`,{className:`db-hint${ze?` is-warn`:``}`,children:H}):(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`button`,{className:`db-btn is-primary`,disabled:!Re,onClick:B,children:t(`send`)})]})]}),O&&E.status===`ready`?(0,u.jsx)(tv,{t,title:E.source.title,text:E.text,onChange:e=>D({status:`ready`,source:E.source,text:e}),onRegenerate:()=>{k(!1),De(E.source)},onClose:()=>k(!1)}):null]})}function tv(e){let{t,title:n,text:r,onChange:i,onRegenerate:a,onClose:o}=e;return Y(()=>{let e=e=>{e.key===`Escape`&&o()};return document.addEventListener(`keydown`,e),()=>document.removeEventListener(`keydown`,e)},[o]),(0,u.jsx)(`div`,{className:`db-modal-mask`,onMouseDown:o,children:(0,u.jsxs)(`div`,{className:`db-modal db-handoff-preview`,role:`dialog`,"aria-modal":`true`,"aria-label":t(`handoffPreviewTitle`,{title:n}),onMouseDown:e=>e.stopPropagation(),children:[(0,u.jsxs)(`header`,{className:`db-modal-head`,children:[(0,u.jsxs)(`span`,{className:`db-modal-titles`,children:[(0,u.jsx)(`strong`,{children:t(`handoffPreviewTitle`,{title:n})}),(0,u.jsx)(`span`,{children:t(`handoffPreviewHint`)})]}),(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`button`,{type:`button`,className:`db-modal-close`,"aria-label":t(`close`),onClick:o,children:`×`})]}),(0,u.jsx)(`textarea`,{className:`db-handoff-preview-text`,value:r,onChange:e=>i(e.target.value),spellCheck:!1}),(0,u.jsxs)(`footer`,{className:`db-modal-foot`,children:[(0,u.jsx)(`button`,{type:`button`,className:`db-btn`,onClick:a,children:t(`handoffPreviewReset`)}),(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`button`,{type:`button`,className:`db-btn is-primary`,onClick:o,children:t(`close`)})]})]})})}const nv=e=>e,rv=new Map,iv=e=>e(rv);function av(e){let{t,running:n,waiting:r,done:i,failed:a,stopped:o}=e,s=[{status:`running`,value:n},{status:`needs-input`,value:r},{status:`done`,value:i},{status:`failed`,value:a},{status:`stopped`,value:o}].filter(e=>e.value>0);return s.length===0?null:(0,u.jsx)(`span`,{className:`db-tally`,children:s.map(e=>{let n=ag(e.status,t);return(0,u.jsxs)(`span`,{className:`db-tally-item`,role:`img`,"aria-label":`${n} ${e.value}`,title:`${n} ${e.value}`,children:[(0,u.jsx)(`span`,{className:`db-dot ${og(e.status)}`,"aria-hidden":!0}),(0,u.jsx)(`span`,{className:`db-tally-value`,"aria-hidden":!0,children:e.value})]},e.status)})})}function ov({size:e=11}){return(0,u.jsx)(`svg`,{width:e,height:e,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.8`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:(0,u.jsx)(`path`,{d:`M4 5h16l-6 7v6l-4 2v-8Z`})})}const sv=[`all`,`running`,`needs-input`,`done`,`failed`,`stopped`];function cv(e,t){return t(e===`all`?`statusAll`:e===`running`?`running`:e===`needs-input`?`needsInput`:e===`done`?`done`:e===`failed`?`failed`:`stopped`)}function lv(e){let{t,value:n,onChange:r}=e,[i,a]=Z(!1);return(0,u.jsx)(Fg,{t,label:t(`taskFilter`),glyph:(0,u.jsx)(ov,{}),value:cv(n,t),hideLabel:!0,open:i,onOpenChange:a,children:e=>(0,u.jsx)(`div`,{className:`db-popup-list`,children:sv.map(i=>(0,u.jsx)(Ig,{active:i===n,title:cv(i,t),onPick:()=>{r(i),e()}},i))})})}function uv(e,t){return t(e===`needs-input`?`workspaceTagNeedsInput`:e===`running`?`workspaceTagRunning`:e===`failed`?`workspaceTagFailed`:e===`done`?`workspaceTagDone`:e===`idle`?`workspaceTagIdle`:`workspaceTagStopped`)}function dv(e){return e===`needs-input`?`is-warn`:e===`running`?`is-running`:e===`failed`?`is-error`:e===`done`?`is-ok`:``}function fv(e){let{t,workspace:n,status:r,selected:i,where:a,onToggle:o}=e,s=Sh(n);return(0,u.jsxs)(`button`,{type:`button`,className:`db-wstag is-${r}${i?` is-selected`:``}${a===`panel`?` is-panel`:``}${a===`order`?` is-order`:``}`,"data-db":a===`order`?`ws-order-tag`:a===`panel`?`ws-filter-tag`:`workspace-status-tag`,"data-workspace-id":n.workspaceId,"data-status":r,"aria-pressed":i,title:`${s} · ${uv(r,t)}`,onClick:o,children:[(0,u.jsx)(`span`,{className:`db-dot ${dv(r)}`,"aria-hidden":!0}),(0,u.jsx)(`span`,{className:`db-wstag-name`,children:s}),r===`stopped`?(0,u.jsx)(`span`,{className:`db-wstag-state`,"aria-hidden":!0,children:t(`workspaceTagStopped`)}):null,(0,u.jsx)(`span`,{className:`db-wstag-check`,"aria-hidden":!0,children:`✓`})]})}const pv={overflow:!1,max:0,left:0,clientWidth:0,scrollWidth:0};function mv(e){let t=Math.max(0,Math.round(e.scrollWidth-e.clientWidth));return{overflow:t>0,max:t,left:Math.max(0,Math.min(t,Math.round(e.scrollLeft))),clientWidth:e.clientWidth,scrollWidth:e.scrollWidth}}function hv(e){return!e.overflow||e.clientWidth<=0?0:Math.min(e.clientWidth,Math.max(20,Math.round(e.clientWidth*e.clientWidth/Math.max(1,e.scrollWidth))))}function gv(e){let{t,orderedTags:n,groups:r,filterIds:i,tagWidth:a,manualOrder:o,onToggle:s,onSetFilter:l,onTagWidth:d,onReorder:f,onResetOrder:p}=e,[m,h]=Z(!1),g=X(null),_=X(null),v=X(null),y=c.useId(),b=Qp(()=>n.map(e=>e.workspace.workspaceId),[n]),x=Qp(()=>new Set(i),[i]),S=b.reduce((e,t)=>e+ +!!x.has(t),0),C=b.length>0&&S===b.length,w=S===0,T=o!==void 0&&o.length>0,[E,D]=Z(null),[O,k]=Z(pv),[A,j]=Z(null),[M,N]=Z(a),[P,ee]=Z(!1),[te,ne]=Z(0),re=X(M);re.current=M;let ie=X(d);ie.current=d;let ae=X(null),oe=X(null),se=M===void 0?void 0:wp(M,A??1600),ce=se??(O.clientWidth>0?O.clientWidth:void 0),le=hv(O),ue=O.max>0?Math.round(O.left/O.max*Math.max(0,O.clientWidth-le)):0,F=()=>{let e=_.current,t=v.current;if(e===null||t===null)return Cp;let n=e.closest(`.db-zone-head`);if(n===null)return Cp;let r=Array.from(n.children).find(e=>e.classList.contains(`db-spacer`));if(r===void 0)return Cp;let i=e.style.width;e.style.width=`200px`;let a=e.getBoundingClientRect().width+r.getBoundingClientRect().width;return e.style.width=i,wp(a,Cp)},de=(e,t)=>e.overflow===t.overflow&&e.max===t.max&&e.left===t.left&&e.clientWidth===t.clientWidth&&e.scrollWidth===t.scrollWidth,fe=()=>{let e=v.current;if(e===null)return;let t=mv(e);k(e=>de(e,t)?e:t)};Zp(()=>{let e=v.current;if(e===null)return;let t=F();j(e=>e===t?e:t);let n=mv(e);k(e=>de(e,n)?e:n)},[r,i,se,A,te]),Y(()=>{let e=()=>ne(e=>e+1);window.addEventListener(`resize`,e);let t=g.current?.closest(`.db-zone-head`)??null,n;return typeof ResizeObserver<`u`&&t!==null&&(n=new ResizeObserver(e),n.observe(t)),()=>{window.removeEventListener(`resize`,e),n?.disconnect()}},[]),Y(()=>{N(a)},[a]),Y(()=>()=>{ae.current!==null&&(ae.current=null,document.body.style.cursor=``,document.body.style.userSelect=``,re.current!==void 0&&ie.current(re.current))},[]);let I=e=>{if(e.button!==0)return;let t=v.current;if(t===null)return;e.preventDefault();let n=F(),r=wp(t.getBoundingClientRect().width,n);ae.current={startX:e.clientX,startWidth:r,max:n},re.current=r,N(r),ee(!0);try{e.currentTarget.setPointerCapture?.(e.pointerId)}catch{}document.body.style.cursor=`col-resize`,document.body.style.userSelect=`none`},pe=e=>{let t=ae.current;if(t===null)return;let n=wp(t.startWidth+(e.clientX-t.startX),t.max);n!==re.current&&(re.current=n,N(n))},me=()=>{ae.current!==null&&(ae.current=null,ee(!1),document.body.style.cursor=``,document.body.style.userSelect=``,re.current!==void 0&&ie.current(re.current))},L=e=>{if(e.key!==`ArrowLeft`&&e.key!==`ArrowRight`)return;e.preventDefault();let t=e.shiftKey?40:10,n=wp((ce??200)+(e.key===`ArrowRight`?t:-t),F());re.current=n,N(n),ie.current(n)},he=e=>{if(e.button!==0)return;let t=v.current;if(t===null)return;e.preventDefault();let n=hv(O),r=Math.max(0,O.clientWidth-n);if(!(r<=0)){if(!(e.target instanceof Element&&e.target.classList.contains(`db-wsstrip-scroll-thumb`))){let i=e.currentTarget.getBoundingClientRect(),a=(e.clientX-i.left-n/2)/r;t.scrollLeft=Math.max(0,Math.min(O.max,a*O.max))}oe.current={startX:e.clientX,startLeft:t.scrollLeft,max:O.max,travel:r};try{e.currentTarget.setPointerCapture?.(e.pointerId)}catch{}}},ge=e=>{let t=oe.current,n=v.current;t===null||n===null||(n.scrollLeft=t.startLeft+(e.clientX-t.startX)*(t.max/t.travel),fe())},_e=()=>{oe.current=null},ve=e=>{let t=v.current;if(t===null)return;let n=Math.max(0,t.scrollWidth-t.clientWidth),r=null;e.key===`ArrowLeft`?r=t.scrollLeft-24:e.key===`ArrowRight`?r=t.scrollLeft+24:e.key===`Home`?r=0:e.key===`End`?r=n:e.key===`PageUp`?r=t.scrollLeft-Math.max(24,t.clientWidth*.8):e.key===`PageDown`&&(r=t.scrollLeft+Math.max(24,t.clientWidth*.8)),r!==null&&(e.preventDefault(),t.scrollLeft=Math.max(0,Math.min(n,r)),fe())};Y(()=>{if(!m)return;let e=e=>{let t=e.target;t instanceof Node&&g.current?.contains(t)===!0||h(!1)},t=e=>{e.key===`Escape`&&h(!1)};return document.addEventListener(`mousedown`,e),document.addEventListener(`keydown`,t),()=>{document.removeEventListener(`mousedown`,e),document.removeEventListener(`keydown`,t)}},[m]);let ye=(e,t)=>{try{e.dataTransfer.effectAllowed=`move`,e.dataTransfer.setData(`text/plain`,t)}catch{}D({id:t,overId:null,after:!1})},be=e=>{let t=e.currentTarget.getBoundingClientRect();return e.clientY>=t.top+t.height/2},xe=(e,t)=>{if(E===null||E.id===t)return;e.preventDefault(),e.dataTransfer.dropEffect=`move`;let n=be(e);E.overId===t&&E.after===n||D({...E,overId:t,after:n})},Se=(e,t)=>{if(E===null||E.id===t)return;e.preventDefault();let n=E.overId===t?E.after:be(e);f(Dp(b,E.id,t,n)),D(null)};return(0,u.jsxs)(`span`,{className:`db-wsstrip${m?` is-open`:``}${P?` is-resizing`:``}`,"data-db":`workspace-status-strip`,ref:g,children:[(0,u.jsx)(`span`,{className:`db-wsstrip-label`,children:t(`workspacesZone`)}),(0,u.jsxs)(`span`,{className:`db-wsstrip-tagbox`,ref:_,style:se===void 0?void 0:{width:`${se}px`,maxWidth:`${se}px`},children:[(0,u.jsx)(`span`,{className:`db-wsstrip-tags`,id:y,ref:v,onScroll:fe,children:n.length===0?(0,u.jsx)(`span`,{className:`db-wsstrip-empty`,children:t(`workspaceTagEmpty`)}):n.map(e=>(0,u.jsx)(fv,{t,workspace:e.workspace,status:e.status,selected:x.has(e.workspace.workspaceId),where:`strip`,onToggle:()=>s(e.workspace.workspaceId)},`strip:${e.workspace.workspaceId}`))}),O.overflow?(0,u.jsx)(`span`,{className:`db-wsstrip-scroll`,role:`scrollbar`,"aria-orientation":`horizontal`,"aria-label":t(`wsFilterScroll`),"aria-controls":y,"aria-valuemin":0,"aria-valuemax":O.max,"aria-valuenow":O.left,tabIndex:0,onPointerDown:he,onPointerMove:ge,onPointerUp:_e,onPointerCancel:_e,onKeyDown:ve,children:(0,u.jsx)(`span`,{className:`db-wsstrip-scroll-thumb`,"aria-hidden":!0,style:{width:`${le}px`,transform:`translateX(${ue}px)`}})}):null]}),(0,u.jsx)(`span`,{className:`db-wsstrip-resize`,role:`separator`,"aria-orientation":`vertical`,"aria-label":t(`wsFilterResize`),title:t(`wsFilterResize`),"aria-controls":y,"aria-valuemin":200,"aria-valuemax":A??1600,"aria-valuenow":ce===void 0?void 0:Math.round(ce),tabIndex:0,onPointerDown:I,onPointerMove:pe,onPointerUp:me,onPointerCancel:me,onKeyDown:L}),(0,u.jsx)(`span`,{className:`db-wsstrip-rule`,"aria-hidden":!0}),(0,u.jsx)(`button`,{type:`button`,className:`db-wsstrip-btn`,"data-db":`ws-filter-all`,disabled:C||b.length===0,onClick:()=>l(b),children:t(`wsFilterAll`)}),(0,u.jsx)(`button`,{type:`button`,className:`db-wsstrip-btn`,"data-db":`ws-filter-clear`,disabled:w,onClick:()=>l([]),children:t(`wsFilterClear`)}),(0,u.jsxs)(`span`,{className:`db-wsstrip-morewrap`,children:[(0,u.jsxs)(`button`,{type:`button`,className:`db-wsstrip-more`,"data-db":`ws-filter-more`,"aria-haspopup":`dialog`,"aria-expanded":m,"aria-label":`${t(`wsFilterPanel`)} · ${S}/${b.length}`,title:t(`wsFilterPanelHint`),onClick:()=>h(e=>!e),children:[(0,u.jsxs)(`span`,{className:`db-wsstrip-count`,"aria-hidden":!0,children:[S,`/`,b.length]}),(0,u.jsx)(`svg`,{className:`db-wsstrip-chevron`,viewBox:`0 0 12 12`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.6`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:(0,u.jsx)(`path`,{d:`m2.5 4.5 3.5 3.5 3.5-3.5`})})]}),m?(0,u.jsxs)(`div`,{className:`db-wsdrop`,role:`dialog`,"aria-label":t(`wsFilterPanel`),"data-db":`ws-filter-panel`,children:[(0,u.jsxs)(`header`,{className:`db-wsdrop-headbar`,children:[(0,u.jsx)(`span`,{className:`db-wsdrop-headtitle`,children:t(`wsFilterPanelTitle`)}),(0,u.jsx)(`span`,{className:`db-wsdrop-headsub`,children:t(`wsFilterPanelSub`)}),(0,u.jsx)(`button`,{type:`button`,className:`db-wsdrop-close`,"aria-label":t(`close`),onClick:()=>h(!1),children:(0,u.jsx)(`svg`,{viewBox:`0 0 12 12`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.7`,strokeLinecap:`round`,"aria-hidden":!0,children:(0,u.jsx)(`path`,{d:`M2.5 2.5l7 7M9.5 2.5l-7 7`})})})]}),(0,u.jsxs)(`div`,{className:`db-wsdrop-scroll`,children:[n.length>0?(0,u.jsxs)(`section`,{className:`db-wsorder`,"data-db":`ws-order-module`,"aria-label":t(`wsOrderTitle`),children:[(0,u.jsxs)(`header`,{className:`db-wsorder-head`,children:[(0,u.jsx)(`span`,{className:`db-wsorder-title`,children:t(`wsOrderTitle`)}),(0,u.jsx)(`span`,{className:`db-wsorder-count`,children:n.length}),(0,u.jsx)(`span`,{className:`db-spacer`}),T?(0,u.jsx)(`button`,{type:`button`,className:`db-wsdrop-act`,"data-db":`ws-order-reset`,title:t(`wsOrderResetHint`),onClick:p,children:t(`wsOrderReset`)}):null]}),(0,u.jsx)(`p`,{className:`db-wsorder-hint`,children:t(T?`wsOrderManualHint`:`wsOrderHint`)}),(0,u.jsx)(`ol`,{className:`db-wsorder-list`,children:n.map(e=>{let n=e.workspace.workspaceId,r=E?.id===n,i=E?.overId===n?E.after?` is-drop-after`:` is-drop-before`:``;return(0,u.jsxs)(`li`,{className:`db-wsorder-row${r?` is-dragging`:``}${i}`,"data-db":`ws-order-row`,"data-workspace-id":n,onDragOver:e=>xe(e,n),onDrop:e=>Se(e,n),children:[(0,u.jsx)(`span`,{className:`db-wsorder-grip`,role:`img`,"aria-label":t(`wsOrderDrag`),title:t(`wsOrderDrag`),draggable:!0,onDragStart:e=>ye(e,n),onDragEnd:()=>D(null),children:(0,u.jsxs)(`svg`,{width:`10`,height:`14`,viewBox:`0 0 10 14`,fill:`currentColor`,"aria-hidden":!0,children:[(0,u.jsx)(`circle`,{cx:`2.5`,cy:`2.5`,r:`1.3`}),(0,u.jsx)(`circle`,{cx:`7.5`,cy:`2.5`,r:`1.3`}),(0,u.jsx)(`circle`,{cx:`2.5`,cy:`7`,r:`1.3`}),(0,u.jsx)(`circle`,{cx:`7.5`,cy:`7`,r:`1.3`}),(0,u.jsx)(`circle`,{cx:`2.5`,cy:`11.5`,r:`1.3`}),(0,u.jsx)(`circle`,{cx:`7.5`,cy:`11.5`,r:`1.3`})]})}),(0,u.jsx)(fv,{t,workspace:e.workspace,status:e.status,selected:x.has(n),where:`order`,onToggle:()=>s(n)})]},`order:${n}`)})})]}):null,r.length===0?(0,u.jsx)(`div`,{className:`db-wsdrop-empty`,children:t(`workspaceTagEmpty`)}):r.map(e=>{let n=e.workspaces.map(e=>e.workspaceId),r=n.reduce((e,t)=>e+ +!!x.has(t),0);return(0,u.jsxs)(`section`,{className:`db-wsdrop-group`,"data-db":`ws-filter-group`,"data-status":e.status,children:[(0,u.jsxs)(`header`,{className:`db-wsdrop-head`,children:[(0,u.jsxs)(`span`,{className:`db-wsdrop-title is-${e.status}`,children:[(0,u.jsx)(`span`,{className:`db-dot ${dv(e.status)}`,"aria-hidden":!0}),uv(e.status,t),(0,u.jsx)(`span`,{className:`db-wsdrop-count`,children:e.workspaces.length})]}),(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`button`,{type:`button`,className:`db-wsdrop-act`,"data-db":`ws-group-all`,disabled:r===n.length&&S===n.length,onClick:()=>l(n),children:t(`wsFilterAll`)}),(0,u.jsx)(`button`,{type:`button`,className:`db-wsdrop-act`,"data-db":`ws-group-clear`,disabled:r===0,onClick:()=>l(Sp(i,n)),children:t(`wsFilterClear`)})]}),(0,u.jsx)(`div`,{className:`db-wsdrop-list`,children:e.workspaces.map(n=>(0,u.jsx)(fv,{t,workspace:n,status:e.status,selected:x.has(n.workspaceId),where:`panel`,onToggle:()=>s(n.workspaceId)},`panel:${n.workspaceId}`))})]},e.status)})]}),(0,u.jsxs)(`footer`,{className:`db-wsdrop-foot`,children:[(0,u.jsx)(`span`,{className:`db-wsdrop-total`,children:t(`wsFilterSelected`,{selected:S,total:b.length})}),(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`button`,{type:`button`,className:`db-wsdrop-footbtn`,"data-db":`ws-filter-foot-all`,disabled:C||b.length===0,onClick:()=>l(b),children:t(`wsFilterAll`)}),(0,u.jsx)(`button`,{type:`button`,className:`db-wsdrop-footbtn`,"data-db":`ws-filter-foot-clear`,disabled:w,onClick:()=>l([]),children:t(`wsFilterClear`)})]})]}):null]})]})}function _v(e){let t=e.split(/[\\/]+/).filter(e=>e.length>0);return t.length===0?e:t[t.length-1]}function vv(e){let{t,title:n,subtitle:r,width:i,children:a,footer:o,onClose:s}=e;return Y(()=>{let e=e=>{e.key===`Escape`&&s()};return document.addEventListener(`keydown`,e),()=>document.removeEventListener(`keydown`,e)},[s]),(0,u.jsx)(`div`,{className:`db-modal-mask`,onMouseDown:s,children:(0,u.jsxs)(`div`,{className:`db-modal db-ws-modal`,role:`dialog`,"aria-modal":`true`,"aria-label":n,style:i===void 0?void 0:{width:i},onMouseDown:e=>e.stopPropagation(),children:[(0,u.jsxs)(`header`,{className:`db-modal-head`,children:[(0,u.jsxs)(`span`,{className:`db-modal-titles`,children:[(0,u.jsx)(`strong`,{children:n}),r===void 0?null:(0,u.jsx)(`span`,{children:r})]}),(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`button`,{type:`button`,className:`db-modal-close`,"aria-label":t(`close`),onClick:s,children:`×`})]}),(0,u.jsx)(`div`,{className:`db-ws-form`,children:a}),(0,u.jsx)(`footer`,{className:`db-modal-foot`,children:o})]})})}function yv(e){let t=e.replace(/[\\/]+$/,``),n=Math.max(t.lastIndexOf(`/`),t.lastIndexOf(`\\`));if(n<0)return{name:e,parent:``};let r=t[n],i=t.slice(n+1);if(i.length===0)return{name:t,parent:``};let a=t.slice(0,n);return{name:i,parent:/^[A-Za-z]:$/.test(a)?`${a}${r}`:a}}function bv(e){let{t,value:n,onChange:r,onAdd:i,hint:a}=e,o=(e,t)=>{r(n.map((n,r)=>r===e?{...n,mode:t}:n))},s=e=>{r(n.filter((t,n)=>n!==e))};return(0,u.jsxs)(`div`,{className:`db-field`,children:[(0,u.jsx)(`span`,{className:`db-field-label`,children:t(`wsExtraDirs`)}),n.length===0?null:(0,u.jsx)(`div`,{className:`db-dir-list`,children:n.map((e,n)=>{let{name:r,parent:i}=yv(e.path);return(0,u.jsxs)(`div`,{className:`db-dir-row`,children:[(0,u.jsx)(`span`,{className:`db-dir-glyph`,"aria-hidden":!0,children:(0,u.jsx)(Xg,{size:13})}),(0,u.jsxs)(`span`,{className:`db-dir-text`,children:[(0,u.jsx)(`span`,{className:`db-dir-name`,title:e.path,children:r}),i.length===0?null:(0,u.jsx)(`span`,{className:`db-dir-path`,title:e.path,children:(0,u.jsx)(`bdi`,{dir:`ltr`,children:i})})]}),(0,u.jsxs)(`span`,{className:`db-dir-modes`,role:`group`,"aria-label":t(`wsRootMode`),children:[(0,u.jsx)(`button`,{type:`button`,className:`db-dir-mode${e.mode===`rw`?` is-active`:``}`,"aria-pressed":e.mode===`rw`,title:t(`wsRootRwHint`),onClick:()=>o(n,`rw`),children:t(`wsRootRw`)}),(0,u.jsx)(`button`,{type:`button`,className:`db-dir-mode${e.mode===`ro`?` is-active`:``}`,"aria-pressed":e.mode===`ro`,title:t(`wsRootRoHint`),onClick:()=>o(n,`ro`),children:t(`wsRootRo`)})]}),(0,u.jsx)(`button`,{type:`button`,className:`db-dir-remove`,"aria-label":t(`wsRemoveDir`),title:t(`wsRemoveDir`),onClick:()=>s(n),children:`×`})]},`${e.path}:${n}`)})}),(0,u.jsx)(`div`,{className:`db-dir-add`,children:(0,u.jsxs)(`button`,{type:`button`,className:`db-dir-add-btn`,onClick:i,children:[(0,u.jsx)(`svg`,{width:`12`,height:`12`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`2`,strokeLinecap:`round`,"aria-hidden":!0,children:(0,u.jsx)(`path`,{d:`M12 5v14M5 12h14`})}),t(`wsAddDir`)]})}),(0,u.jsxs)(`span`,{className:`db-field-hints`,children:[(0,u.jsx)(`span`,{className:`db-field-hint`,children:a??t(`wsExtraDirHint`)}),(0,u.jsx)(`span`,{className:`db-field-hint`,children:t(`wsScopeHint`)})]})]})}function xv(e){let{t,board:n,onClose:r}=e,[i,a]=Z(``),[o,s]=Z(``),[c,l]=Z([]),[d,f]=Z(!1),[p,m]=Z(``),[h,g]=Z(null),_=X(null);Y(()=>{_.current?.focus()},[]);let v=async()=>{let e=await n.pickDirectory();if(!e.ok){e.reason===`unavailable`&&m(t(`errPickerUnavailable`));return}a(e.path),m(``)},y=async()=>{let e=await n.pickDirectory();if(!e.ok){e.reason===`unavailable`&&m(t(`errPickerUnavailable`));return}if(e.path===i.trim()){m(t(`errRootSame`));return}c.some(t=>t.path===e.path)||(l([...c,{path:e.path,mode:`rw`}]),m(``))},b=async()=>{if(d)return;if(h!==null){f(!0);let e=await n.saveWorkspaceRoots(h,c);if(f(!1),!e.ok){m(e.message);return}n.selectWorkspace(n.workspaceIdByPath(h)),n.notify(t(`wsDirsSaved`,{n:c.length})),r();return}if(i.trim().length===0){m(t(`errInvalidPath`));return}f(!0);let e=await n.createWorkspace({path:i,title:o,roots:c});if(f(!1),e.ok){n.selectWorkspace(e.workspaceId??null),n.notify(e.created===!1?t(`wsExisted`):t(`wsCreated`,{name:o.trim().length>0?o.trim():_v(i)})),r();return}e.workspacePath!==void 0&&g(e.workspacePath),m(e.message)};return(0,u.jsxs)(vv,{t,title:t(`wsNew`),subtitle:t(`wsNewHint`),width:520,onClose:r,footer:(0,u.jsxs)(u.Fragment,{children:[(0,u.jsx)(`span`,{className:`db-ws-form-error`,role:`status`,children:p}),(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`button`,{type:`button`,className:`db-btn`,onClick:r,children:t(`cancel`)}),(0,u.jsx)(`button`,{type:`button`,className:`db-btn is-primary`,disabled:d,onClick:()=>{b()},children:t(h===null?`wsCreate`:`wsRetryDirs`)})]}),children:[(0,u.jsxs)(`div`,{className:`db-field`,children:[(0,u.jsx)(`span`,{className:`db-field-label`,children:t(`wsMainDir`)}),(0,u.jsxs)(`div`,{className:`db-field-row`,children:[(0,u.jsx)(`input`,{ref:_,className:`db-text-input`,value:i,placeholder:`/absolute/path/to/project`,spellCheck:!1,onChange:e=>{a(e.target.value),m(``)},onKeyDown:e=>{e.key===`Enter`&&(e.preventDefault(),b())}}),(0,u.jsx)(`button`,{type:`button`,className:`db-btn`,onClick:()=>{v()},children:t(`wsPickDir`)})]}),(0,u.jsx)(`span`,{className:`db-field-hint`,children:t(`wsMainDirHint`)})]}),(0,u.jsxs)(`div`,{className:`db-field`,children:[(0,u.jsx)(`span`,{className:`db-field-label`,children:t(`wsDisplayName`)}),(0,u.jsx)(`input`,{className:`db-text-input`,value:o,placeholder:_v(i),onChange:e=>s(e.target.value),onKeyDown:e=>{e.key===`Enter`&&(e.preventDefault(),b())}})]}),(0,u.jsx)(bv,{t,value:c,onChange:l,onAdd:()=>{y()}})]})}function Sv(e){let{t,board:n,workspaceId:r,title:i,onClose:a}=e,[o,s]=Z(i),[c,l]=Z(!1),[d,f]=Z(``),p=X(null);Y(()=>{p.current?.focus(),p.current?.select()},[]);let m=async()=>{if(c)return;l(!0);let e=await n.renameWorkspace(r,o);if(l(!1),!e.ok){f(e.message);return}n.notify(t(`wsRenamed`,{name:o.trim()})),a()};return(0,u.jsx)(vv,{t,title:t(`wsRenameTitle`),onClose:a,footer:(0,u.jsxs)(u.Fragment,{children:[(0,u.jsx)(`span`,{className:`db-ws-form-error`,role:`status`,children:d}),(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`button`,{type:`button`,className:`db-btn`,onClick:a,children:t(`cancel`)}),(0,u.jsx)(`button`,{type:`button`,className:`db-btn is-primary`,disabled:c,onClick:()=>{m()},children:t(`save`)})]}),children:(0,u.jsxs)(`div`,{className:`db-field`,children:[(0,u.jsx)(`span`,{className:`db-field-label`,children:t(`wsDisplayName`)}),(0,u.jsx)(`input`,{ref:p,className:`db-text-input`,value:o,onChange:e=>{s(e.target.value),f(``)},onKeyDown:e=>{e.key===`Enter`&&(e.preventDefault(),m())}}),(0,u.jsx)(`span`,{className:`db-field-hint`,children:t(`wsRenameHint`)})]})})}function Cv(e){let{t,board:n,path:r,title:i,onClose:a}=e,[o,s]=Z(()=>n.workspaceRoots(r).map(e=>({...e}))),[c,l]=Z(!1),[d,f]=Z(``),p=async()=>{let e=await n.pickDirectory();if(!e.ok){e.reason===`unavailable`&&f(t(`errPickerUnavailable`));return}if(e.path===r){f(t(`errRootSame`));return}o.some(t=>t.path===e.path)||(s([...o,{path:e.path,mode:`rw`}]),f(``))},m=async()=>{if(c)return;l(!0);let e=await n.saveWorkspaceRoots(r,o);if(l(!1),!e.ok){f(e.message);return}n.notify(t(`wsDirsSaved`,{n:o.length})),a()};return(0,u.jsx)(vv,{t,title:t(`wsDirsTitle`,{name:i}),subtitle:r,width:520,onClose:a,footer:(0,u.jsxs)(u.Fragment,{children:[(0,u.jsx)(`span`,{className:`db-ws-form-error`,role:`status`,children:d}),(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`button`,{type:`button`,className:`db-btn`,onClick:a,children:t(`cancel`)}),(0,u.jsx)(`button`,{type:`button`,className:`db-btn is-primary`,disabled:c,onClick:()=>{m()},children:t(`save`)})]}),children:(0,u.jsx)(bv,{t,value:o,onChange:s,onAdd:()=>{p()},hint:t(`wsDirsTakeEffectHint`)})})}function wv(e){let{t,board:n,workspaceId:r,title:i,running:a,cards:o,onClose:s}=e,[c,l]=Z(!1),[d,f]=Z(``),p=async()=>{if(c)return;l(!0);let e=await n.removeWorkspace(r);if(l(!1),!e.ok){f(e.message);return}n.notify(t(`wsRemoved`,{name:i})),s()};return(0,u.jsxs)(vv,{t,title:t(`wsRemoveTitle`,{name:i}),onClose:s,footer:(0,u.jsxs)(u.Fragment,{children:[(0,u.jsx)(`span`,{className:`db-ws-form-error`,role:`status`,children:d}),(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`button`,{type:`button`,className:`db-btn`,onClick:s,children:t(`cancel`)}),(0,u.jsx)(`button`,{type:`button`,className:`db-btn is-primary is-danger-solid`,disabled:c,onClick:()=>{p()},children:t(`wsRemove`)})]}),children:[(0,u.jsx)(`p`,{className:`db-ws-confirm-text`,children:t(`wsRemoveDesc`)}),a>0||o>0?(0,u.jsx)(`p`,{className:`db-ws-confirm-risk`,children:t(`wsRemoveRisk`,{tasks:a,cards:o})}):null,(0,u.jsx)(`p`,{className:`db-ws-confirm-note`,children:t(`wsRemoveKeep`)})]})}function Tv(e){let{t,workspaces:n,sessions:r,roots:i,onCreate:a,onAction:o,onClose:s}=e;return(0,u.jsx)(vv,{t,title:t(`wsManageTitle`),width:560,onClose:s,footer:(0,u.jsxs)(u.Fragment,{children:[(0,u.jsx)(`button`,{type:`button`,className:`db-btn`,onClick:a,children:t(`wsNew`)}),(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`button`,{type:`button`,className:`db-btn`,onClick:s,children:t(`close`)})]}),children:(0,u.jsx)(`div`,{className:`db-manage-list`,children:n.map(e=>{let n=e.sessionIds.map(e=>r.byId[e]).filter(e=>e&&!e.blank),a=i[e.path]??[];return(0,u.jsxs)(`div`,{className:`db-manage-row`,children:[(0,u.jsxs)(`div`,{className:`db-manage-info`,children:[(0,u.jsx)(`span`,{className:`db-manage-name`,children:Sh(e)}),(0,u.jsxs)(`span`,{className:`db-manage-meta`,children:[e.path,` · `,t(`workspaceSessions`,{n:n.length}),a.length>0?` · ${t(`wsDirsCount`,{n:a.length})}`:``]})]}),(0,u.jsxs)(`div`,{className:`db-manage-actions`,children:[(0,u.jsx)(`button`,{type:`button`,className:`db-btn`,onClick:()=>o(`rename`,e),children:t(`wsRename`)}),(0,u.jsx)(`button`,{type:`button`,className:`db-btn`,onClick:()=>o(`roots`,e),children:t(`wsDirs`)}),(0,u.jsx)(`button`,{type:`button`,className:`db-btn is-danger`,onClick:()=>o(`remove`,e),children:t(`wsRemove`)})]})]},e.workspaceId)})})})}function Ev(e){if(e===void 0)return`—`;let t=new Date(e);if(Number.isNaN(t.getTime()))return`—`;try{return t.toLocaleString(`zh-CN`,{month:`numeric`,day:`numeric`,hour:`2-digit`,minute:`2-digit`,hour12:!1})}catch{return t.toISOString()}}function Dv(e,t){if(e===void 0||t===void 0||t<e)return``;let n=Math.max(0,Math.round((t-e)/1e3));return n<60?`${n}s`:`${Math.floor(n/60)}m ${String(n%60).padStart(2,`0`)}s`}function Ov(e,t){return t(e===`done`?`todoStageDone`:e===`dropped`?`todoStageDropped`:`todoStageOpen`)}function kv(e,t){switch(e){case`done`:return t(`todoStateDone`);case`dropped`:return t(`todoStateDropped`);case`running`:return t(`todoStateRunning`);case`waiting`:return t(`todoStateWaiting`);case`failed`:return t(`todoStateFailed`);case`implemented`:return t(`todoStateImplemented`);case`cancelled`:return t(`todoStateCancelled`);default:return t(`todoStateIdle`)}}function Av(e,t){switch(e){case`queued`:return t(`todoRunQueued`);case`running`:return t(`todoRunRunning`);case`needs-input`:return t(`todoRunNeedsInput`);case`succeeded`:return t(`todoRunSucceeded`);case`failed`:return t(`todoRunFailed`);case`cancelled`:return t(`todoRunCancelled`);default:return e}}function jv(e,t){return e.kind===`session`?t(`todoSourceSession`):e.kind===`im`?t(`todoSourceIm`):t(`todoSourceManual`)}function Mv(e,t){switch(e){case`armed`:return t(`todoAutoArmed`);case`fired`:return t(`todoAutoFired`);case`missed`:return t(`todoAutoMissed`);case`blocked`:return t(`todoAutoBlocked`);case`cancelled`:return t(`todoAutoCancelled`);default:return e}}function Nv(e,t){if(e===void 0)return t(`todoReasonGeneric`);switch(e.code){case`todo-missing`:return t(`todoReasonTodoMissing`);case`todo-not-open`:return t(`todoReasonNotOpen`);case`workspace-unavailable`:return t(`todoReasonWorkspace`);case`permission-unavailable`:return t(`todoReasonPermission`);case`high-permission-not-allowed`:return t(`todoReasonHighPermission`);case`auto-review-unavailable`:return t(`todoReasonAutoReview`);case`not-rerunnable`:return t(`todoReasonNotRerunnable`);case`missed`:return t(`todoReasonMissed`);case`retry-limit`:return t(`todoReasonRetryLimit`);case`superseded`:return t(`todoReasonSuperseded`);default:return e.message.length>0?e.message:t(`todoReasonGeneric`)}}function Pv(e,t){let n=e-Date.now();if(!Number.isFinite(n)||n<=0)return``;let r=Math.ceil(n/6e4);return r<60?t(`todoAutoRemainingMinutes`,{n:r}):t(`todoAutoRemainingHours`,{n:Math.ceil(n/36e5)})}function Fv(e,t){return t(e===`schedule`?`todoAutoRunTriggerSchedule`:e===`retry`?`todoAutoRunTriggerRetry`:`todoRunTriggerManual`)}function Iv(e,t){let n=e.failure;return n===void 0?``:n.kind===`timeout`?t(`todoAutoTimeoutFailure`):n.kind===`needs-human`?t(`todoAutoNeedsHuman`):n.kind===`interrupted`?t(`todoAutoInterrupted`):n.message.length>0?n.message:n.kind}function Lv(e,t){let n=e.policy,r=n.model.length>0?`${n.model}${n.effort.length>0?` / ${n.effort}`:``}`:t(`todoDefault`),i=n.permission.length>0?Sm(t,`permission`,n.permission,n.permission):t(`todoDefault`),a=n.agentPreset.length>0?Sm(t,`agent`,n.agentPreset,n.agentPreset):t(`todoDefault`),o=Pp(n.report.templateId),s=n.report.enabled?t(`todoReportOn`,{name:o?.name??n.report.templateId}):t(`todoReportOff`,{name:o?.name??n.report.templateId});return[t(`todoPolicyModel`,{value:r}),t(`todoPolicyAgent`,{value:a}),t(`todoPolicyPermission`,{value:i}),s]}function Rv(e,t,n,r,i){if(e.stage!==`open`)return i(`todoErrNotOpen`);if(t.some(e=>jp.has(e.status)))return i(`todoErrActiveRun`);if(!e.rerunnable&&t.some(e=>e.status===`succeeded`))return i(`todoErrNotRerunnable`);if(n===void 0)return Yp(e)?i(`todoErrWorkspaceGone`):i(`todoErrNoWorkspace`);let a=e.policy;if(a.model.length>0&&r.models!==void 0){let e=r.models.find(e=>e.value===a.model);if(e===void 0)return i(`todoErrModelMissing`,{name:a.model});if(a.effort.length>0&&!(e.efforts??[]).some(e=>e.id===a.effort))return i(`todoErrEffortMissing`,{name:a.effort})}return a.permission.length>0&&r.permissions!==void 0&&!r.permissions.some(e=>e.value===a.permission)?i(`todoErrPermissionMissing`,{name:a.permission}):a.agentPreset.length>0&&r.agents!==void 0&&!r.agents.some(e=>e.id===a.agentPreset)?i(`todoErrAgentMissing`,{name:a.agentPreset}):null}function zv(e){let t=new Date(e);return Number.isNaN(t.getTime())?``:new Date(e-t.getTimezoneOffset()*6e4).toISOString().slice(0,16)}function Bv(e){if(e.trim().length===0)return null;let t=new Date(e).getTime();return Number.isFinite(t)?t:null}function Vv(e){let{t,board:n,snapshot:r,workspaces:i,onPreview:a}=e,[o,s]=Z(`open`),[c,l]=Z(null),d=r.todos,f=r.todoRuns;Y(()=>{n.loadTodos();let e=window.setInterval(()=>{document.visibilityState!==`hidden`&&n.loadTodos()},5e3),t=()=>{n.loadTodos()},r=()=>{document.visibilityState===`visible`&&t()};return window.addEventListener(`focus`,t),document.addEventListener(`visibilitychange`,r),()=>{window.clearInterval(e),window.removeEventListener(`focus`,t),document.removeEventListener(`visibilitychange`,r)}},[n]),Y(()=>{c===null||c===`new`||d.some(e=>e.id===c)||l(null)},[c,d]);let p={all:d.length,open:0,done:0,dropped:0};for(let e of d)p[e.stage]+=1;let m=d.filter(e=>o===`all`||e.stage===o).slice().sort((e,t)=>{let n=f.find(t=>t.todoId===e.id)?.createdAt??0,r=f.find(e=>e.todoId===t.id)?.createdAt??0;return Math.max(t.updatedAt,r)-Math.max(e.updatedAt,n)}),h=c!==null&&c!==`new`?d.find(e=>e.id===c):void 0,g=h===void 0?void 0:r.todoSchedules.find(e=>e.todoId===h.id),_=r.todoStorage===`unavailable`,v=[`open`,`done`,`dropped`,`all`],y=e=>e===`all`?t(`todoFilterAll`):Ov(e,t);return(0,u.jsxs)(`section`,{className:`db-todo-view`,"data-db":`todo-view`,children:[(0,u.jsxs)(`div`,{className:`db-todo-toolbar`,children:[(0,u.jsxs)(`div`,{className:`db-todo-heading`,children:[(0,u.jsx)(`h2`,{className:`db-todo-heading-title`,children:t(`todoTitle`)}),(0,u.jsx)(`span`,{className:`db-zone-count`,children:d.length})]}),(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`button`,{type:`button`,className:`db-btn`,"data-db":`todo-refresh`,onClick:()=>{n.loadTodos()},children:t(`todoRefresh`)}),(0,u.jsx)(`button`,{type:`button`,className:`db-btn is-primary`,"data-db":`todo-new`,disabled:_,onClick:()=>l(`new`),children:t(`todoNew`)})]}),(0,u.jsx)(`div`,{className:`db-todo-filters`,role:`tablist`,"aria-label":t(`todoTitle`),children:v.map(e=>(0,u.jsxs)(`button`,{type:`button`,role:`tab`,"aria-selected":o===e,className:`db-todo-filter${o===e?` is-active`:``}`,"data-db":`todo-filter-${e}`,onClick:()=>s(e),children:[y(e),(0,u.jsx)(`span`,{className:`db-todo-filter-count`,children:p[e]})]},e))}),_?(0,u.jsxs)(`div`,{className:`db-todo-unavailable`,role:`alert`,"data-db":`todo-unavailable`,children:[(0,u.jsx)(`strong`,{children:t(`todoStorageUnavailable`)}),r.todoError?(0,u.jsx)(`span`,{children:r.todoError}):null,(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`button`,{type:`button`,className:`db-btn`,onClick:()=>{n.loadTodos()},children:t(`todoRetry`)})]}):null,(0,u.jsx)(`div`,{className:`db-todo-scroll`,children:r.todoStorage===`loading`&&d.length===0?(0,u.jsx)(`div`,{className:`db-empty`,children:(0,u.jsx)(`strong`,{children:t(`todoLoading`)})}):m.length===0?(0,u.jsxs)(`div`,{className:`db-empty`,children:[(0,u.jsx)(`strong`,{children:d.length===0?t(`todoEmptyTitle`):t(`todoFilterEmpty`)}),d.length===0?(0,u.jsx)(`span`,{children:t(`todoEmptyBody`)}):null]}):m.map(e=>(0,u.jsx)(Hv,{t,board:n,snapshot:r,todo:e,runs:f.filter(t=>t.todoId===e.id).slice().sort((e,t)=>t.createdAt-e.createdAt),workspaces:i,onEdit:()=>l(e.id),onPreview:()=>a(e)},e.id))}),c===null?null:(0,u.jsx)(Uv,{t,board:n,...h===void 0?{}:{todo:h},...g===void 0?{}:{schedule:g},workspaces:i,models:r.models??null,permissions:r.permissions??null,permissionDefault:r.permissionDefault??``,agents:r.agents??null,onClose:()=>l(null)},c),r.toast?(0,u.jsx)(`div`,{className:`db-toast db-todo-toast`,role:`status`,children:r.toast.text},r.toast.id):null]})}function Hv(e){let{t,board:n,snapshot:r,todo:i,runs:a,workspaces:o,onEdit:s,onPreview:c}=e,[l,d]=Z(!1),[f,p]=Z(``),m=Jp(i,a),h=o.find(e=>e.workspaceId===i.workspaceId),g=Yp(i)&&h!==void 0,_=Rv(i,a,h,r,t),v=Lv(i,t),y=r.todoSchedules.find(e=>e.todoId===i.id),b=i.workspaceId!==void 0&&r.todoRuns.some(e=>e.todoId!==i.id&&e.trigger!==`manual`&&jp.has(e.status)&&e.brief.workspaceId===i.workspaceId),x=async e=>{if(!l){d(!0),p(``);try{await n.stageTodo(i.id,e)}catch(e){p(km(e))}finally{d(!1)}}},S=async()=>{if(!l){d(!0),p(``);try{await n.unscheduleTodo(i.id)}catch(e){p(km(e))}finally{d(!1)}}},C=async()=>{if(l||_!==null||h===void 0)return;d(!0),p(``);let e,t,r;try{let a=Up(i.policy),o=Wp(i),s=Gp(o,a);e=await n.createTodoRun({todoId:i.id,launch:`direct`,brief:o,policy:a,prompt:s});let c=await n.dispatch({workspaceId:h.workspaceId,workspaceTitle:Sh(h),task:s,mode:`new`,...i.policy.agentPreset.length>0?{agentPreset:i.policy.agentPreset}:{},controls:{model:i.policy.model,effort:i.policy.effort,permission:i.policy.permission},displayTitle:i.title,onThread:async(i,a)=>{t=i,r=a.id,await n.updateTodoRun(e.id,{threadId:i.id,startTurnId:a.id,...i.sessionId===void 0?{}:{sessionId:i.sessionId}})}});if(t=c.thread,r=c.turnId??r,c.thread.sessionId!==void 0)try{await n.updateTodoRun(e.id,{sessionId:c.thread.sessionId})}catch{}}catch(i){if(e!==void 0)try{await n.updateTodoRun(e.id,{...t===void 0?{}:{threadId:t.id},...r===void 0?{}:{startTurnId:r},...t?.sessionId===void 0?{}:{sessionId:t.sessionId},status:`failed`,failure:{kind:`dispatch`,message:km(i)},endedAt:Date.now()})}catch{}p(km(i))}finally{d(!1)}};return(0,u.jsxs)(`article`,{className:`db-todo-card is-${m.state}`,"data-todo-id":i.id,"data-todo-stage":i.stage,"data-todo-state":m.state,children:[(0,u.jsxs)(`header`,{className:`db-todo-card-head`,children:[(0,u.jsxs)(`div`,{className:`db-todo-card-titles`,children:[(0,u.jsx)(`h3`,{className:`db-todo-card-title`,children:i.title}),(0,u.jsxs)(`div`,{className:`db-todo-meta`,children:[(0,u.jsx)(`span`,{className:`db-todo-state is-${m.state}`,children:kv(m.state,t)}),(0,u.jsx)(`span`,{className:`db-todo-meta-item`,children:t(`todoStageMeta`,{stage:Ov(i.stage,t)})}),(0,u.jsx)(`span`,{className:`db-todo-meta-item db-todo-workspace${g?``:` is-not-ready`}`,"data-db":`todo-workspace`,children:h===void 0?t(`todoNotReady`):Sh(h)}),(0,u.jsx)(`span`,{className:`db-todo-meta-item`,children:t(`todoSourceMeta`,{source:jv(i.source,t)})}),(0,u.jsx)(`span`,{className:`db-todo-meta-item`,title:new Date(i.createdAt).toLocaleString(),children:t(`todoCreatedMeta`,{time:Pm(i.createdAt,t)})}),i.dueAt===void 0?null:(0,u.jsx)(`span`,{className:`db-todo-meta-item`,title:new Date(i.dueAt).toLocaleString(),children:t(`todoDueMeta`,{time:Ev(i.dueAt)})}),(0,u.jsx)(`span`,{className:`db-todo-meta-item`,children:i.rerunnable?t(`todoRerunnable`):t(`todoOnce`)})]})]}),(0,u.jsxs)(`div`,{className:`db-todo-card-actions`,children:[(0,u.jsx)(`button`,{type:`button`,className:`db-btn is-quiet`,"data-db":`todo-edit`,onClick:s,children:t(`todoEdit`)}),i.stage===`open`?(0,u.jsxs)(u.Fragment,{children:[(0,u.jsx)(`button`,{type:`button`,className:`db-btn is-primary`,"data-db":`todo-launch`,disabled:l||_!==null,title:_??t(`todoLaunchHint`),onClick:()=>{C()},children:t(l?`todoLaunching`:`todoLaunch`)}),(0,u.jsx)(`button`,{type:`button`,className:`db-btn`,"data-db":`todo-preview`,disabled:l||_!==null,title:_??t(`todoPreviewHint`),onClick:c,children:t(`todoPreview`)})]}):(0,u.jsx)(`button`,{type:`button`,className:`db-btn`,"data-db":`todo-reopen`,disabled:l,onClick:()=>{x(`open`)},children:t(`todoReopen`)}),i.stage===`open`?(0,u.jsxs)(u.Fragment,{children:[(0,u.jsx)(`button`,{type:`button`,className:`db-btn is-quiet`,"data-db":`todo-complete`,disabled:l||m.activeRun!==void 0,title:m.activeRun===void 0?t(`todoCompleteHint`):t(`todoErrActiveRun`),onClick:()=>{x(`done`)},children:t(`todoComplete`)}),(0,u.jsx)(`button`,{type:`button`,className:`db-btn is-quiet`,"data-db":`todo-drop`,disabled:l||m.activeRun!==void 0,title:m.activeRun===void 0?t(`todoDropHint`):t(`todoErrActiveRun`),onClick:()=>{x(`dropped`)},children:t(`todoDrop`)})]}):null]})]}),_!==null&&i.stage===`open`?(0,u.jsx)(`div`,{className:`db-todo-blocked`,"data-db":`todo-blocked`,children:_}):null,f.length>0?(0,u.jsx)(`div`,{className:`db-todo-action-error`,role:`alert`,children:f}):null,y!==void 0&&i.stage===`open`?(0,u.jsxs)(`div`,{className:`db-todo-schedule is-${y.state}`,"data-db":`todo-schedule`,"data-schedule-state":y.state,children:[(0,u.jsx)(`span`,{className:`db-todo-schedule-label`,"data-db":`todo-schedule-label`,children:Mv(y.state,t)}),(0,u.jsx)(`span`,{className:`db-todo-schedule-at`,children:t(`todoAutoAt`,{time:Ev(y.at)})}),y.state===`armed`?(0,u.jsx)(`span`,{className:`db-todo-schedule-note`,children:Pv(y.at,t)}):null,y.state===`blocked`?(0,u.jsx)(`span`,{className:`db-todo-schedule-reason`,"data-db":`todo-schedule-reason`,children:Nv(y.reason,t)}):null,y.state===`missed`?(0,u.jsx)(`span`,{className:`db-todo-schedule-note`,children:t(`todoAutoMissedHint`)}):null,y.state===`fired`?(0,u.jsx)(`span`,{className:`db-todo-schedule-note`,children:t(`todoAutoFiredHint`)}):null,(0,u.jsx)(`span`,{className:`db-spacer`}),y.state===`armed`?(0,u.jsx)(`button`,{type:`button`,className:`db-btn is-quiet`,"data-db":`todo-schedule-cancel`,disabled:l,title:t(`todoAutoCancelHint`),onClick:()=>{S()},children:t(`todoAutoCancel`)}):null,y.state===`fired`?null:(0,u.jsx)(`button`,{type:`button`,className:`db-btn is-quiet`,"data-db":`todo-schedule-edit`,onClick:s,children:t(`todoAutoReschedule`)})]}):null,b?(0,u.jsx)(`div`,{className:`db-todo-auto-busy`,"data-db":`todo-auto-busy`,children:t(`todoAutoWorkspaceBusy`)}):null,(0,u.jsx)(`p`,{className:`db-todo-goal`,children:i.goal}),(0,u.jsx)(`div`,{className:`db-todo-policy`,children:v.map(e=>(0,u.jsx)(`span`,{className:`db-todo-policy-item`,children:e},e))}),(0,u.jsxs)(`details`,{className:`db-todo-brief`,children:[(0,u.jsx)(`summary`,{children:t(`todoBriefDetails`)}),(0,u.jsxs)(`dl`,{className:`db-todo-brief-list`,children:[(0,u.jsx)(`dt`,{children:t(`todoFieldGoal`)}),(0,u.jsx)(`dd`,{children:i.goal}),(0,u.jsx)(`dt`,{children:t(`todoContextLabel`)}),(0,u.jsx)(`dd`,{children:i.context??t(`todoNone`)}),(0,u.jsx)(`dt`,{children:t(`todoProhibitionsLabel`)}),(0,u.jsx)(`dd`,{children:i.prohibitions??t(`todoNone`)}),(0,u.jsx)(`dt`,{children:t(`todoAcceptanceLabel`)}),(0,u.jsx)(`dd`,{children:i.acceptance??t(`todoNone`)}),i.workspacePath===void 0?null:(0,u.jsxs)(u.Fragment,{children:[(0,u.jsx)(`dt`,{children:t(`todoWorkspacePathLabel`)}),(0,u.jsx)(`dd`,{children:i.workspacePath})]})]})]}),a.length>0?(0,u.jsxs)(`section`,{className:`db-todo-runs`,children:[(0,u.jsx)(`h4`,{className:`db-todo-runs-title`,children:t(`todoRunsTitle`,{n:a.length})}),a.map(e=>(0,u.jsxs)(`div`,{className:`db-todo-run is-${e.status}`,"data-run-id":e.id,"data-run-status":e.status,children:[(0,u.jsxs)(`div`,{className:`db-todo-run-head`,children:[(0,u.jsx)(`span`,{className:`db-todo-run-state is-${e.status}`,children:Av(e.status,t)}),(0,u.jsx)(`span`,{className:`db-todo-run-meta`,"data-run-trigger":e.trigger,children:Fv(e.trigger,t)}),e.trigger===`retry`&&e.retryIndex!==void 0?(0,u.jsx)(`span`,{className:`db-todo-run-meta`,children:t(`todoAutoRetryMeta`,{n:e.retryIndex})}):null,(0,u.jsx)(`span`,{className:`db-todo-run-meta`,children:e.launch===`direct`?t(`todoRunLaunchDirect`):t(`todoRunLaunchComposer`)}),(0,u.jsx)(`span`,{className:`db-todo-run-meta`,title:new Date(e.createdAt).toLocaleString(),children:Ev(e.createdAt)}),e.endedAt!==void 0&&e.startedAt!==void 0?(0,u.jsx)(`span`,{className:`db-todo-run-meta`,children:Dv(e.startedAt,e.endedAt)}):null,(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`button`,{type:`button`,className:`db-btn is-quiet`,"data-db":`todo-process`,onClick:()=>n.showTodoRunProcess(e),children:t(`todoViewProcess`)})]}),e.failure===void 0?null:(0,u.jsx)(`div`,{className:`db-todo-run-failure`,children:Iv(e,t)}),e.nextRetryAt===void 0?null:(0,u.jsx)(`div`,{className:`db-todo-run-retry`,"data-db":`todo-run-retry`,children:t(`todoAutoNextRetry`,{time:Ev(e.nextRetryAt)})}),e.steps!==void 0&&e.steps.length>0?(0,u.jsxs)(`details`,{className:`db-todo-steps`,children:[(0,u.jsx)(`summary`,{children:t(`todoAutoSteps`)}),(0,u.jsx)(`ol`,{className:`db-todo-steps-list`,children:e.steps.map((e,t)=>(0,u.jsxs)(`li`,{children:[e.kind===`tool`&&e.name!==void 0?(0,u.jsx)(`code`,{children:e.name}):null,` `,e.summary]},t))}),(0,u.jsx)(`div`,{className:`db-todo-steps-note`,children:t(`todoAutoStepsHint`)})]}):null,e.report===void 0?(0,u.jsx)(`div`,{className:`db-todo-run-noreport`,children:t(`todoRunNoReport`)}):(0,u.jsxs)(`details`,{className:`db-todo-report`,children:[(0,u.jsx)(`summary`,{children:t(`todoRunReport`)}),(0,u.jsx)(`pre`,{className:`db-todo-report-body`,children:e.report})]})]},e.id))]}):null]})}function Uv(e){let{t,board:n,todo:r,schedule:i,workspaces:a,models:o,permissions:s,permissionDefault:c,agents:l,onClose:d}=e,[f,p]=Z(r?.title??``),[m,h]=Z(r?.goal??``),[g,_]=Z(r?.context??``),[v,y]=Z(r?.prohibitions??``),[b,x]=Z(r?.acceptance??``),[S,C]=Z(r?.workspaceId??``),[w,T]=Z(r?.dueAt===void 0?``:zv(r.dueAt)),[E,D]=Z(r?.rerunnable??!1),[O,k]=Z(r?.policy.model??``),[A,j]=Z(r?.policy.effort??``),[M,N]=Z(r?.policy.permission??``),[P,ee]=Z(r?.policy.agentPreset??``),[te,ne]=Z(r?.policy.report.enabled??!0),[re,ie]=Z(String(r?.policy.retry?.max??0)),[ae,oe]=Z(String(Math.max(1,Math.round((r?.policy.timeoutMs??36e5)/6e4)))),[se,ce]=Z(r?.policy.unattended?.allowHighPermission===!0),[le,ue]=Z(i?.state===`armed`?zv(i.at):``),[F,de]=Z(!1),[fe,I]=Z(``),pe=X(null),[me,L]=Z(null),[he,ge]=Z(``),[_e,ve]=Z(``),ye=X(null),be=X(null);Y(()=>{pe.current?.focus()},[]),Y(()=>{me===`workspace`?ye.current?.focus():me===`model`&&be.current?.focus()},[me]);let xe=o?.find(e=>e.value===O),Se=o??[],Ce=xe?.efforts??[],we=a.find(e=>e.workspaceId===S),R=S.length>0&&we===void 0?`${r?.workspacePath??S}（${t(`todoWorkspaceUnavailable`)}）`:null,Te=we===void 0?R??t(`todoWorkspaceNone`):Sh(we),Ee=he.trim(),De=Pg(a,Ee),Oe=Ee.length===0||fh(t(`todoWorkspaceNone`),Ee)>=0,ke=R!==null&&(Ee.length===0||fh(R,Ee)>=0),Ae=Oe||ke||De.length>0,je=xe===void 0?O.length>0?`${O}（${t(`todoOptionUnavailable`)}）`:t(`todoDefault`):xe.name,Me=O.length>0&&xe===void 0?je:null,Ne=_e.trim(),z=Ng(Se,Ne),Pe=[];for(let e of z){let t=Pe[Pe.length-1];t!==void 0&&t.id===e.providerId?t.items.push(e):Pe.push({id:e.providerId,label:e.provider??e.providerId,items:[e]})}let Fe=Ne.length===0||fh(t(`todoDefault`),Ne)>=0,B=Me!==null&&(Ne.length===0||fh(Me,Ne)>=0),Ie=Fe||B||z.length>0,V=Ce.find(e=>e.id===A)?.name??(A.length>0?`${A}（${t(`todoOptionUnavailable`)}）`:t(`todoDefault`)),Le=A.length>0&&!Ce.some(e=>e.id===A),Re=l??[],H=Re.find(e=>e.id===P),ze=H===void 0?P.length>0?`${P}（${t(`todoOptionUnavailable`)}）`:t(`todoDefault`):Sm(t,`agent`,H.id,H.name),Be=P.length>0&&H===void 0,Ve=s??[],He=Ve.find(e=>e.value===M),Ue=c.length>0?t(`todoDefaultWith`,{name:Sm(t,`permission`,c,c)}):t(`todoDefault`),We=M===``?Ue:He===void 0?`${M}（${t(`todoOptionUnavailable`)}）`:Sm(t,`permission`,He.value,He.name),Ge=M.length>0&&He===void 0,Ke=r?.policy.report.templateId??`builtin:standard`,qe=Pp(Ke)?.name??Ke,Je=n.getSnapshot().todoAutoAvailable===!0,Ye=M===`auto`||M===`danger-full-access`,Xe=async()=>{if(F)return;if(m.trim().length===0){I(t(`todoErrGoalRequired`));return}if(w.trim().length>0&&Bv(w)===null){I(t(`todoErrDueInvalid`));return}let e=Number(re);if(re.trim().length===0||!Number.isInteger(e)||e<0||e>20){I(t(`todoErrRetryInvalid`));return}let o=Number(ae),s=o*6e4;if(ae.trim().length===0||!Number.isInteger(o)||s<1e3||s>864e5){I(t(`todoErrTimeoutInvalid`));return}let c=le.trim().length>0,l=c?Bv(le):null;if(c){if(S.trim().length===0){I(t(`todoErrScheduleNeedsWorkspace`));return}if(l===null){I(t(`todoErrSchedulePast`));return}if(!(i!==void 0&&i.state===`armed`&&i.at===l)&&l<=Date.now()){I(t(`todoErrSchedulePast`));return}}let u=a.find(e=>e.workspaceId===S),p=S.length===0?{workspaceId:null,workspacePath:null}:u===void 0?{workspaceId:S,workspacePath:r?.workspacePath??null}:{workspaceId:u.workspaceId,workspacePath:u.path},h={model:O.trim(),effort:A.trim(),permission:M||(c?`workspace-write`:``),agentPreset:P,retry:{max:e},timeoutMs:s,unattended:{allowHighPermission:Ye&&se},report:{enabled:te,templateId:Ke}},_={title:f.trim(),goal:m.trim(),context:g.trim(),prohibitions:v.trim(),acceptance:b.trim(),...p,dueAt:Bv(w),rerunnable:E,policy:h};de(!0),I(``);try{let e=r===void 0?await n.addTodo(_):await n.updateTodo(r.id,_);c&&l!==null?i!==void 0&&i.state===`armed`&&i.at===l||await n.scheduleTodo(e.id,l):i!==void 0&&i.state===`armed`&&await n.unscheduleTodo(e.id),n.notify(t(r===void 0?`todoCreated`:`todoSaved`)),d()}catch(e){I(km(e))}finally{de(!1)}};return(0,u.jsx)(vv,{t,title:t(r===void 0?`todoDialogNew`:`todoDialogEdit`),subtitle:t(`todoDialogHint`),width:760,onClose:d,footer:(0,u.jsxs)(u.Fragment,{children:[(0,u.jsx)(`span`,{className:`db-ws-form-error`,role:`status`,children:fe}),(0,u.jsx)(`span`,{className:`db-spacer`}),(0,u.jsx)(`button`,{type:`button`,className:`db-btn`,onClick:d,children:t(`cancel`)}),(0,u.jsx)(`button`,{type:`button`,className:`db-btn is-primary`,"data-db":`todo-save`,disabled:F,onClick:()=>{Xe()},children:t(r===void 0?`todoCreate`:`todoSave`)})]}),children:(0,u.jsxs)(`div`,{className:`db-todo-form`,children:[(0,u.jsxs)(`div`,{className:`db-todo-form-row`,children:[(0,u.jsxs)(`label`,{className:`db-field`,children:[(0,u.jsx)(`span`,{className:`db-field-label`,children:t(`todoFieldTitle`)}),(0,u.jsx)(`input`,{className:`db-text-input`,"data-db":`todo-field-title`,value:f,placeholder:t(`todoFieldTitlePlaceholder`),onChange:e=>{p(e.target.value),I(``)}})]}),(0,u.jsxs)(`div`,{className:`db-field db-todo-picker`,"data-db":`todo-field-workspace`,children:[(0,u.jsx)(`span`,{className:`db-field-label`,children:t(`todoFieldWorkspace`)}),(0,u.jsx)(Fg,{t,label:t(`todoFieldWorkspace`),glyph:(0,u.jsx)(Xg,{size:12}),value:Te,hint:we?.path??r?.workspacePath,wide:!0,hideLabel:!0,open:me===`workspace`,onOpenChange:e=>{L(e?`workspace`:null),e&&ge(``)},children:e=>(0,u.jsxs)(u.Fragment,{children:[(0,u.jsxs)(`div`,{className:`db-popup-search`,children:[(0,u.jsxs)(`svg`,{width:`12`,height:`12`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.9`,strokeLinecap:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`circle`,{cx:`11`,cy:`11`,r:`6.5`}),(0,u.jsx)(`path`,{d:`m16 16 4.5 4.5`})]}),(0,u.jsx)(`input`,{ref:ye,value:he,placeholder:t(`workspaceSearch`),"aria-label":t(`workspaceSearch`),onChange:e=>ge(e.target.value)}),he.length>0?(0,u.jsx)(`button`,{type:`button`,"aria-label":t(`searchClear`),onClick:()=>{ge(``),ye.current?.focus()},children:`×`}):null]}),(0,u.jsxs)(`div`,{className:`db-popup-list`,children:[Ae?null:(0,u.jsx)(`div`,{className:`db-popup-empty`,children:t(`todoWorkspaceSearchEmpty`)}),Oe?(0,u.jsx)(Ig,{active:S===``,title:t(`todoWorkspaceNone`),value:``,onPick:()=>{C(``),I(``),e()}}):null,De.map(t=>(0,u.jsx)(Ig,{active:t.workspaceId===S,title:Sh(t),description:t.path,value:t.workspaceId,onPick:()=>{C(t.workspaceId),I(``),e()}},t.workspaceId)),R!==null&&ke?(0,u.jsx)(Ig,{active:!0,title:R,value:S,onPick:()=>{I(``),e()}}):null]})]})}),(0,u.jsx)(`span`,{className:`db-field-hint`,children:t(`todoFieldWorkspaceHint`)})]})]}),(0,u.jsxs)(`label`,{className:`db-field`,children:[(0,u.jsxs)(`span`,{className:`db-field-label`,children:[t(`todoFieldGoal`),` `,(0,u.jsx)(`small`,{children:t(`todoRequired`)})]}),(0,u.jsx)(`textarea`,{ref:pe,"data-db":`todo-field-goal`,value:m,placeholder:t(`todoFieldGoalPlaceholder`),onChange:e=>{h(e.target.value),I(``)}})]}),(0,u.jsxs)(`label`,{className:`db-field`,children:[(0,u.jsx)(`span`,{className:`db-field-label`,children:t(`todoFieldContext`)}),(0,u.jsx)(`textarea`,{"data-db":`todo-field-context`,value:g,placeholder:t(`todoFieldContextPlaceholder`),onChange:e=>_(e.target.value)})]}),(0,u.jsxs)(`div`,{className:`db-todo-form-row`,children:[(0,u.jsxs)(`label`,{className:`db-field`,children:[(0,u.jsx)(`span`,{className:`db-field-label`,children:t(`todoFieldProhibitions`)}),(0,u.jsx)(`textarea`,{"data-db":`todo-field-prohibitions`,value:v,placeholder:t(`todoFieldProhibitionsPlaceholder`),onChange:e=>y(e.target.value)})]}),(0,u.jsxs)(`label`,{className:`db-field`,children:[(0,u.jsx)(`span`,{className:`db-field-label`,children:t(`todoFieldAcceptance`)}),(0,u.jsx)(`textarea`,{"data-db":`todo-field-acceptance`,value:b,placeholder:t(`todoFieldAcceptancePlaceholder`),onChange:e=>x(e.target.value)})]})]}),(0,u.jsxs)(`div`,{className:`db-todo-form-row`,children:[(0,u.jsxs)(`label`,{className:`db-field`,children:[(0,u.jsx)(`span`,{className:`db-field-label`,children:t(`todoFieldDueAt`)}),(0,u.jsx)(`input`,{type:`datetime-local`,className:`db-text-input`,"data-db":`todo-field-due`,value:w,onChange:e=>{T(e.target.value),I(``)}}),(0,u.jsx)(`span`,{className:`db-field-hint`,children:t(`todoFieldDueHint`)})]}),(0,u.jsxs)(`div`,{className:`db-field`,children:[(0,u.jsx)(`span`,{className:`db-field-label`,children:t(`todoFieldFlags`)}),(0,u.jsxs)(`label`,{className:`db-todo-check`,children:[(0,u.jsx)(`input`,{type:`checkbox`,"data-db":`todo-field-rerunnable`,checked:E,onChange:e=>D(e.target.checked)}),(0,u.jsx)(`span`,{children:t(`todoFieldRerunnable`)})]}),(0,u.jsxs)(`label`,{className:`db-todo-check`,children:[(0,u.jsx)(`input`,{type:`checkbox`,"data-db":`todo-field-report`,checked:te,onChange:e=>ne(e.target.checked)}),(0,u.jsx)(`span`,{children:t(`todoFieldReport`,{name:qe})})]})]})]}),(0,u.jsxs)(`div`,{className:`db-todo-auto`,"data-db":`todo-auto-form`,children:[(0,u.jsx)(`div`,{className:`db-todo-auto-title`,children:t(`todoAutoSection`)}),(0,u.jsx)(`span`,{className:`db-field-hint`,children:t(`todoAutoSetupHint`)}),Je?null:(0,u.jsx)(`div`,{className:`db-todo-auto-unavailable`,role:`status`,"data-db":`todo-auto-unavailable`,children:t(`todoAutoUnavailable`)}),(0,u.jsxs)(`div`,{className:`db-todo-form-row`,children:[(0,u.jsxs)(`label`,{className:`db-field`,children:[(0,u.jsx)(`span`,{className:`db-field-label`,children:t(`todoAutoScheduleAt`)}),(0,u.jsx)(`input`,{type:`datetime-local`,className:`db-text-input`,"data-db":`todo-field-schedule`,value:le,disabled:!Je,onChange:e=>{ue(e.target.value),I(``)}}),(0,u.jsx)(`span`,{className:`db-field-hint`,children:t(`todoAutoScheduleHint`)}),(0,u.jsx)(`span`,{className:`db-field-hint`,children:t(`todoAutoScheduleNone`)}),i!==void 0&&i.state!==`armed`?(0,u.jsxs)(`span`,{className:`db-field-hint`,"data-db":`todo-field-schedule-state`,children:[Mv(i.state,t),i.reason===void 0?``:` · ${Nv(i.reason,t)}`]}):null]}),(0,u.jsxs)(`label`,{className:`db-field`,children:[(0,u.jsx)(`span`,{className:`db-field-label`,children:t(`todoAutoRetry`)}),(0,u.jsx)(`input`,{type:`number`,className:`db-text-input`,"data-db":`todo-field-retry`,min:0,max:20,step:1,value:re,onChange:e=>{ie(e.target.value),I(``)}}),(0,u.jsx)(`span`,{className:`db-field-hint`,children:t(`todoAutoRetryHint`)})]})]}),(0,u.jsxs)(`div`,{className:`db-todo-form-row`,children:[(0,u.jsxs)(`label`,{className:`db-field`,children:[(0,u.jsx)(`span`,{className:`db-field-label`,children:t(`todoAutoTimeout`)}),(0,u.jsx)(`input`,{type:`number`,className:`db-text-input`,"data-db":`todo-field-timeout`,min:1,max:1440,step:1,value:ae,onChange:e=>{oe(e.target.value),I(``)}}),(0,u.jsx)(`span`,{className:`db-field-hint`,children:t(`todoAutoTimeoutHint`)})]}),(0,u.jsx)(`div`,{className:`db-field`,children:Ye?(0,u.jsxs)(u.Fragment,{children:[(0,u.jsx)(`span`,{className:`db-field-label`,children:t(`todoAutoAllowHigh`)}),(0,u.jsxs)(`label`,{className:`db-todo-check`,children:[(0,u.jsx)(`input`,{type:`checkbox`,"data-db":`todo-field-allow-high`,checked:se,onChange:e=>{ce(e.target.checked),I(``)}}),(0,u.jsx)(`span`,{children:t(`todoAutoAllowHigh`)})]}),(0,u.jsx)(`span`,{className:`db-field-hint`,children:t(`todoAutoAllowHighHint`)})]}):null})]})]}),(0,u.jsxs)(`div`,{className:`db-todo-form-row`,children:[(0,u.jsxs)(`div`,{className:`db-field db-todo-picker`,"data-db":`todo-field-model`,children:[(0,u.jsx)(`span`,{className:`db-field-label`,children:t(`todoFieldModel`)}),(0,u.jsx)(Fg,{t,label:t(`todoFieldModel`),glyph:(0,u.jsx)(kg,{size:12}),value:je,badge:pm(xe?.badge),hint:xe?.provider,wide:!0,hideLabel:!0,open:me===`model`,onOpenChange:e=>{L(e?`model`:null),e&&ve(``)},children:e=>(0,u.jsxs)(u.Fragment,{children:[(0,u.jsxs)(`div`,{className:`db-popup-search`,children:[(0,u.jsxs)(`svg`,{width:`12`,height:`12`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.9`,strokeLinecap:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`circle`,{cx:`11`,cy:`11`,r:`6.5`}),(0,u.jsx)(`path`,{d:`m16 16 4.5 4.5`})]}),(0,u.jsx)(`input`,{ref:be,value:_e,placeholder:t(`modelSearch`),"aria-label":t(`modelSearch`),onChange:e=>ve(e.target.value)}),_e.length>0?(0,u.jsx)(`button`,{type:`button`,"aria-label":t(`searchClear`),onClick:()=>{ve(``),be.current?.focus()},children:`×`}):null]}),(0,u.jsxs)(`div`,{className:`db-popup-list`,children:[Ie?null:(0,u.jsx)(`div`,{className:`db-popup-empty`,children:t(`modelSearchEmpty`)}),Fe?(0,u.jsx)(Ig,{active:O===``,title:t(`todoDefault`),value:``,onPick:()=>{k(``),j(``),I(``),e()}}):null,Pe.map(n=>(0,u.jsxs)(`div`,{children:[(0,u.jsx)(`div`,{className:`db-popup-group`,children:n.label}),n.items.map(n=>(0,u.jsx)(Ig,{active:n.value===O,title:n.name,badge:pm(n.badge),meta:(n.efforts?.length??0)>0?t(`modelHasEffort`):void 0,value:n.value,onPick:()=>{k(n.value),j(``),I(``),e()}},n.value))]},n.id)),Me!==null&&B?(0,u.jsx)(Ig,{active:!0,title:Me,value:O,onPick:()=>{I(``),e()}}):null]})]})})]}),(0,u.jsxs)(`div`,{className:`db-field db-todo-picker`,"data-db":`todo-field-effort`,children:[(0,u.jsx)(`span`,{className:`db-field-label`,children:t(`todoFieldEffort`)}),(0,u.jsx)(Fg,{t,label:t(`todoFieldEffort`),glyph:(0,u.jsx)(jg,{size:12}),value:V,hideLabel:!0,open:me===`effort`,onOpenChange:e=>L(e?`effort`:null),children:e=>(0,u.jsxs)(`div`,{className:`db-popup-list`,children:[(0,u.jsx)(Ig,{active:A===``,title:t(`todoDefault`),value:``,onPick:()=>{j(``),e()}}),Ce.map(t=>(0,u.jsx)(Ig,{active:t.id===A,title:t.name,description:t.description,value:t.id,onPick:()=>{j(t.id),e()}},t.id)),Le?(0,u.jsx)(Ig,{active:!0,title:`${A}（${t(`todoOptionUnavailable`)}）`,value:A,onPick:e}):null]})})]})]}),(0,u.jsxs)(`div`,{className:`db-todo-form-row`,children:[(0,u.jsxs)(`div`,{className:`db-field db-todo-picker`,"data-db":`todo-field-agent`,children:[(0,u.jsx)(`span`,{className:`db-field-label`,children:t(`todoFieldAgent`)}),(0,u.jsx)(Fg,{t,label:t(`todoFieldAgent`),glyph:(0,u.jsx)(Mg,{size:12}),value:ze,hideLabel:!0,open:me===`agent`,onOpenChange:e=>L(e?`agent`:null),children:e=>(0,u.jsxs)(`div`,{className:`db-popup-list`,children:[(0,u.jsx)(Ig,{active:P===``,title:t(`todoDefault`),value:``,onPick:()=>{ee(``),e()}}),Re.map(n=>(0,u.jsx)(Ig,{active:n.id===P,title:Sm(t,`agent`,n.id,n.name),description:n.description,meta:n.isDefault===!0?t(`todoDefaultMark`):void 0,value:n.id,onPick:()=>{ee(n.id),e()}},n.id)),Be?(0,u.jsx)(Ig,{active:!0,title:`${P}（${t(`todoOptionUnavailable`)}）`,value:P,onPick:e}):null]})})]}),(0,u.jsxs)(`div`,{className:`db-field db-todo-picker`,"data-db":`todo-field-permission`,children:[(0,u.jsx)(`span`,{className:`db-field-label`,children:t(`todoFieldPermission`)}),(0,u.jsx)(Fg,{t,label:t(`todoFieldPermission`),glyph:(0,u.jsx)(Ag,{size:12}),value:We,hideLabel:!0,open:me===`permission`,onOpenChange:e=>L(e?`permission`:null),children:e=>(0,u.jsxs)(`div`,{className:`db-popup-list`,children:[(0,u.jsx)(Ig,{active:M===``,title:Ue,value:``,onPick:()=>{N(``),ce(!1),I(``),e()}}),Ve.map(n=>(0,u.jsx)(Ig,{active:n.value===M,title:Sm(t,`permission`,n.value,n.name),description:n.description,value:n.value,onPick:()=>{N(n.value),ce(!1),I(``),e()}},n.value)),Ge?(0,u.jsx)(Ig,{active:!0,title:`${M}（${t(`todoOptionUnavailable`)}）`,value:M,onPick:()=>{ce(!1),I(``),e()}}):null]})})]})]}),(0,u.jsx)(`p`,{className:`db-todo-form-note`,children:t(`todoFormNote`)})]})})}function Wv(e){let{t,runtime:n}=e,r=n.board,i=n.ctx,a=$p(r.subscribe,r.getSnapshot),o=e.useWorkspaces(nv),s=e.useSessions(nv),c=(e.useSessionStatus??iv)(nv),[l,d]=Z(!1),[f,p]=Z(null),[m,h]=Z(!1),[g,_]=Z(null),[v,y]=Z(null),[b,x]=Z(!1),[S,C]=Z(null),[w,T]=Z(null),E=Xp((e,t,n,r,i)=>{T({sessionId:e,path:t,...n===void 0?{}:{line:n},...r===void 0?{}:{changes:r},x:i.x,y:i.y})},[]),D=Xp(e=>{if(r.linkTarget(e,n.browser.available())===`browser`){n.browser.open(),n.browser.pull(e);return}window.open(e,`_blank`,`noopener,noreferrer`)},[r,n]),O=Xp((e,n,i,a,o,s)=>{let c=()=>{r.rememberOpenPath(e,n),C({sessionId:e,path:n,...i===void 0?{}:{line:i},...a===void 0?{}:{agentTurn:a},...o===void 0?{}:{promptSeq:o},...s===void 0?{}:{changes:s}})},l=r.openChoice(n);if(l.target===`preview`){c();return}r.openExternally(e,n,l).then(i=>{if(i.kind===`opened`||i.kind===`revealed`){r.rememberOpenPath(e,n);return}if(i.kind===`fallback`){r.notify(t(`openFallbackApp`,{name:l.appName??``})),c();return}if(i.kind===`unsupported`){r.notify(t(`openDesktopOnly`)),c();return}r.notify(t(`openFailed`,{message:i.message}))})},[r,t]),k=X(0),[A,j]=Z(null),M=X(0),[N,P]=Z(``),[ee,te]=Z(``),[ne,re]=Z(``),[ie,ae]=Z(`all`),[,oe]=Z(0),se=X(null),ce=X(void 0),le=Xp(()=>d(!1),[]),ue=lp(n.browser);Y(()=>{r.enterBoard(),r.loadWorkspaceRoots();let e=()=>{try{window.sessionStorage.setItem(sm,String(Date.now()))}catch{}};e(),r.notePanelShown();let t=window.setInterval(e,4e3);return()=>{window.clearInterval(t),r.panelOpen=!1,r.notePanelHidden()}},[r]),Y(()=>{let e=window.setInterval(()=>oe(e=>e+1),15e3);return()=>window.clearInterval(e)},[]),Y(()=>()=>{se.current!==null&&window.clearTimeout(se.current)},[]);let F=r.getUi();Y(()=>{re(``),ae(`all`)},[a.taskFilterNonce]),Y(()=>{let e=(o?.items??[]).find(e=>e.workspaceId===F.selectedWorkspaceId);n.browser.setWorkspace(fp(e?.path))},[n.browser,o,F.selectedWorkspaceId]);let de=a.focus??null,fe=a.replyFold??0,I=a.repliesFolded===!0,pe=o?.items??[],me=o?.phase;Y(()=>{me!==`pending`&&r.pruneWorkspaceFilter(pe.map(e=>e.workspaceId))},[r,pe,me,F.workspaceFilterIds,F.workspaceTagOrder]);let L=a.threads,he=L.filter(e=>!e.filed),ge=r.getSettings(),_e=(e,t)=>{if(e===`rename`){y({kind:`rename`,workspaceId:t.workspaceId,title:t.title});return}if(e===`roots`){y({kind:`roots`,workspaceId:t.workspaceId,title:t.title,path:t.path});return}let n=t.sessionIds.filter(e=>s.byId[e]?.running).length,r=L.filter(e=>e.workspaceId===t.workspaceId&&!e.filed).length;y({kind:`remove`,workspaceId:t.workspaceId,title:t.title,path:t.path,running:n,cards:r})},ve=new Map;for(let e of he){let t=vp(Ph(e));if(t===null)continue;let n=yp(ve.get(e.workspaceId),t);n!==void 0&&ve.set(e.workspaceId,n)}let ye=new Map;for(let e of pe){let t=0,n=0;for(let r of e.sessionIds){let e=s.byId[r];!e||e.blank||(n+=1,t=Math.max(t,Vm(e)))}for(let n of L)n.workspaceId===e.workspaceId&&(t=Math.max(t,n.updatedAt));ye.set(e.workspaceId,{lastUsedAt:t,uses:n})}let be=F.workspaceTagOrder,xe=Ep(pe,ye,Date.now(),be).map(e=>({workspace:e,status:ve.get(e.workspaceId)??`idle`})),Se=[];for(let e of gp){let t=xe.filter(t=>t.status===e).map(e=>e.workspace);t.length>0&&Se.push({status:e,workspaces:t})}let Ce=new Set(F.workspaceFilterIds),we=(()=>{let e=ne.trim();return he.filter(t=>{if(!Ce.has(t.workspaceId))return!1;if(ie!==`all`){let e=Ph(t);if(!(ie===`running`?e===`running`||e===`queued`:e===ie))return!1}return wh(t,e)})})(),R={running:0,waiting:0,done:0,failed:0,stopped:0};for(let e of we){let t=Ph(e);t===`queued`||t===`running`?R.running+=1:t===`needs-input`?R.waiting+=1:t===`done`?R.done+=1:t===`failed`?R.failed+=1:t===`stopped`&&(R.stopped+=1)}let Te=Qp(()=>{let e=new Map;for(let t of L){if(!t.filed)continue;let n=pe.find(e=>e.workspaceId===t.workspaceId),r=t.filedAt??t.updatedAt,i=e.get(t.workspaceId);if(i){i.threads.push(t),i.lastAt=Math.max(i.lastAt,r);continue}e.set(t.workspaceId,{workspaceId:t.workspaceId,title:n?Sh(n):t.workspaceTitle,path:n?.path??``,lastAt:r,threads:[t]})}return[...e.values()].map(e=>({...e,threads:e.threads.sort((e,t)=>(t.filedAt??0)-(e.filedAt??0))})).sort((e,t)=>t.lastAt-e.lastAt)},[L,pe]),Ee=f?Te.find(e=>e.workspaceId===f):void 0,De=Ee??(m?ce.current:void 0);Y(()=>{Ee&&(ce.current=Ee)},[Ee]);let Oe=e=>{se.current!==null&&(window.clearTimeout(se.current),se.current=null),h(!1),p(e)},ke=()=>{f!==null&&(h(!0),se.current=window.setTimeout(()=>{se.current=null,p(null),h(!1)},180))},Ae=e=>{_({kind:`continue`,workspaceId:e.workspaceId,sessionId:e.sessionId??``,nonce:k.current+=1}),ke()},je=e=>{e.sessionId&&_({kind:`reuse`,workspaceId:e.workspaceId,sessionId:e.sessionId,...e.agentPreset===void 0?{}:{agentPreset:e.agentPreset},nonce:k.current+=1})},Me=e=>{if(e.workspaceId===void 0)return;let t=Up(e.policy),n=Gp(Wp(e),t);_({kind:`todo`,workspaceId:e.workspaceId,sessionId:``,nonce:k.current+=1,todo:{id:e.id,prompt:n,model:e.policy.model,effort:e.policy.effort,permission:e.policy.permission,agentPreset:e.policy.agentPreset}}),r.setView(`dispatch`)},Ne=e=>{let t=(Ee?.threads??[]).filter(t=>t.id!==e.id).length;r.restore(e),t===0&&ke()},[z,Pe]=Z(null),Fe=F.feedLayout,B=(e,t,n,r,i=null)=>{let a=r?(t-e.left)/Math.max(1,e.width):(n-e.top)/Math.max(1,e.height),o=r?.5:.42,s=.08;return i===null?a>o:i?a>o-s:a>o+s},Ie=(e,t,n=null)=>B(e.currentTarget.getBoundingClientRect(),e.clientX,e.clientY,t,n),V=e=>{let t=e.getBoundingClientRect();return{left:t.left,top:t.top,width:t.width,height:t.height}},Le=e=>{let t=e?.parentElement;if(t==null)return 12;let n=window.getComputedStyle(t),r=Number.parseFloat(n.rowGap)||Number.parseFloat(n.columnGap)||12;return Number.isFinite(r)?r:12},Re=X(null),H=X(null),ze=X(z);ze.current=z,Y(()=>{if(z===null)return;let e=0,t=()=>{e=window.requestAnimationFrame(t);let n=Re.current,r=H.current,i=ze.current;if(n===null||r===null||i===null)return;let a=n.getBoundingClientRect(),o=r.y<a.top+80?r.y-(a.top+80):r.y>a.bottom-80?r.y-(a.bottom-80):0;if(o!==0){let e=Math.max(-26,Math.min(26,Math.round(o/4))),t=n.scrollTop;if(n.scrollTop+=e,n.scrollTop!==t){let e=document.elementFromPoint(r.x,r.y)?.closest(`[data-thread-id]`)??null,t=e?.dataset.threadId;if(e!==null&&t!==void 0&&t!==i.id&&t!==i.overId){let n=V(e);Pe({...i,overId:t,after:B(n,r.x,r.y,Fe===`grid`,null),box:n,gap:Le(e)})}}}};return e=window.requestAnimationFrame(t),()=>window.cancelAnimationFrame(e)},[z!==null,Fe]);let Be=(e,t)=>{e.dataTransfer.effectAllowed=`move`,e.dataTransfer.setData(`text/plain`,t);let n=e.currentTarget.closest(`[data-thread-id]`);if(n!==null&&typeof e.dataTransfer.setDragImage==`function`){let t=n.getBoundingClientRect();e.dataTransfer.setDragImage(n,Math.min(Math.max(8,e.clientX-t.left),t.width-8),Math.min(28,t.height/2))}Pe({id:t,overId:null,after:!1,box:null,gap:12})},Ve=()=>{H.current=null,Pe(null)},He=(e,t,n)=>{if(z===null||(H.current={x:e.clientX,y:e.clientY},z.id===t))return;e.preventDefault(),e.dataTransfer.dropEffect=`move`;let r=Ie(e,n,z.overId===t?z.after:null);if(z.overId===t&&z.after===r)return;let i=e.currentTarget.getBoundingClientRect();Pe({...z,overId:t,after:r,box:{left:i.left,top:i.top,width:i.width,height:i.height},gap:Le(e.currentTarget)})},Ue=(e,t,n)=>{z===null||z.id===t||(e.preventDefault(),r.reorderFeed(z.id,t,z.overId===t?z.after:Ie(e,n)),Ve())},We=(()=>{if(z===null||z.overId===null||z.box===null)return null;let e=z.box,t=Math.round(z.gap/2);return Fe===`grid`?{className:`db-drop-indicator is-vertical`,style:{left:Math.round(z.after?e.left+e.width+t:e.left-t)-1,top:Math.round(e.top)-2,height:Math.round(e.height)+4}}:{className:`db-drop-indicator is-horizontal`,style:{left:Math.round(e.left)-2,top:Math.round(z.after?e.top+e.height+t:e.top-t)-1,width:Math.round(e.width)+4}}})(),Ge=e=>Fe===`grid`?(0,u.jsx)(N_,{thread:e,t,board:r,dragging:z?.id===e.id,onSelectWorkspace:e=>r.selectWorkspace(e),onDragStart:t=>Be(t,e.id),onDragEnd:Ve,onDragOver:t=>He(t,e.id,!0),onDrop:t=>Ue(t,e.id,!0)},e.id):(0,u.jsx)(M_,{thread:e,sessions:s,board:r,t,models:a.models??null,modelDefault:a.modelDefault??null,permissions:a.permissions??null,permissionDefault:a.permissionDefault??``,agents:a.agents??null,suggestNewAbove:ge.suggestNewAbove,focus:de,replyFold:fe,repliesFolded:I,drag:{dragging:z?.id===e.id,onDragStart:t=>Be(t,e.id),onDragEnd:Ve,onDragOver:t=>He(t,e.id,!1),onDrop:t=>Ue(t,e.id,!1)},onPreviewFile:(e,t,n,r,i)=>{e.sessionId&&O(e.sessionId,n,r,t.agentTurn,t.promptSeq,i)},onFileMenu:(e,t,n,r,i,a)=>{e.sessionId&&E(e.sessionId,n,r,i,a)},onOpenLink:D,onSelectWorkspace:e=>r.selectWorkspace(e),onReuse:je,onQuote:e=>j({text:e,nonce:M.current+=1})},e.id);return(0,u.jsx)(`div`,{className:`db-root`,children:(0,u.jsxs)(`div`,{className:`db-body`,children:[(0,u.jsxs)(`div`,{className:`db-main`,children:[(0,u.jsxs)(`header`,{className:`db-head`,children:[(0,u.jsxs)(`div`,{children:[(0,u.jsx)(`h1`,{className:`db-title`,children:t(`panel`)}),(0,u.jsxs)(`div`,{className:`db-sub`,children:[t(`subtitle`,{workspaces:pe.length,running:R.running}),R.waiting>0?` · ${t(`headerPending`,{n:R.waiting})}`:``]})]}),(0,u.jsxs)(`div`,{className:`db-head-actions`,children:[(0,u.jsx)(`button`,{className:`db-btn${ue.open?` is-primary`:``}`,"data-db":`browser-trigger`,disabled:!n.browser.available(),title:n.browser.available()?t(`browserOpenHint`):t(`browserUnsupported`),onClick:()=>n.browser.toggle(),children:t(`browser`)}),(0,u.jsx)(`button`,{className:`db-btn`,title:t(`refreshTitle`),onClick:()=>{i.sessions.refresh().catch(()=>void 0)},children:t(`refreshTitle`)}),(0,u.jsx)(`button`,{className:`db-btn`,"data-db":`settings-trigger`,onClick:()=>d(e=>!e),children:t(`settings`)})]})]}),l?(0,u.jsx)(J_,{t,board:r,onClose:le}):null,(0,u.jsxs)(`div`,{className:`db-viewtabs`,role:`tablist`,"aria-label":t(`viewSwitch`),children:[(0,u.jsx)(`button`,{type:`button`,role:`tab`,"aria-selected":F.view===`dispatch`,className:`db-viewtab${F.view===`dispatch`?` is-active`:``}`,"data-db":`view-dispatch`,onClick:()=>r.setView(`dispatch`),children:t(`viewDispatch`)}),(0,u.jsxs)(`button`,{type:`button`,role:`tab`,"aria-selected":F.view===`todo`,className:`db-viewtab${F.view===`todo`?` is-active`:``}`,"data-db":`view-todo`,onClick:()=>r.setView(`todo`),children:[t(`viewTodo`),(0,u.jsx)(`span`,{className:`db-viewtab-count`,children:a.todos.filter(e=>e.stage===`open`).length})]})]}),(0,u.jsxs)(`div`,{className:`db-dispatch-pane`,hidden:F.view===`todo`,children:[(0,u.jsx)(t_,{t,workspaces:pe,sessions:s,statuses:c,collapsed:F.workspaceCollapsed,filterIds:F.workspaceFilterIds,targetId:F.selectedWorkspaceId,query:N,onQuery:P,onToggle:()=>r.setWorkspaceCollapsed(!F.workspaceCollapsed),onTarget:e=>r.selectWorkspace(e),onToggleFilter:e=>r.toggleWorkspaceFilter(e),roots:a.roots,rootsSupported:a.rootsSupported,onCreate:()=>y({kind:`create`}),onManage:()=>x(!0),onAction:_e}),Te.length>0?(0,u.jsx)(r_,{t,folders:Te,collapsed:F.filedCollapsed,query:ee,onQuery:te,onToggle:()=>r.setFiledCollapsed(!F.filedCollapsed),onOpen:Oe}):null,(0,u.jsxs)(`section`,{className:`db-feedzone`,children:[(0,u.jsxs)(e_,{title:t(`tasksZone`),count:we.length,glyph:(0,u.jsx)($g,{}),lead:(0,u.jsxs)(`span`,{className:`db-zone-actions`,children:[(0,u.jsxs)(`button`,{type:`button`,className:`db-fold-all`,title:t(I?`expandAllHint`:`collapseAllHint`),"aria-label":t(I?`expandAll`:`collapseAll`),disabled:we.length===0,onClick:()=>r.foldReplies(!I),children:[(0,u.jsx)(`svg`,{width:`10`,height:`10`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`2.4`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:I?(0,u.jsx)(`path`,{d:`m7 9 5 5 5-5 M 7 4 l 5 5 5-5`}):(0,u.jsx)(`path`,{d:`m7 15 5-5 5 5 M 7 20 l 5-5 5 5`})}),(0,u.jsx)(`span`,{className:`db-fold-all-label`,children:t(I?`expandAll`:`collapseAll`)})]}),(0,u.jsxs)(`div`,{className:`db-layout-tabs`,role:`tablist`,"aria-label":t(`layoutToggleHint`),children:[(0,u.jsx)(`button`,{type:`button`,role:`tab`,"aria-selected":Fe===`list`,className:`db-layout-tab${Fe===`list`?` is-active`:``}`,title:t(`layoutList`),"aria-label":t(`layoutList`),onClick:()=>r.setFeedLayout(`list`),children:(0,u.jsxs)(`svg`,{width:`13`,height:`13`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.9`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`rect`,{x:`3`,y:`4`,width:`18`,height:`5`,rx:`1.5`}),(0,u.jsx)(`rect`,{x:`3`,y:`15`,width:`18`,height:`5`,rx:`1.5`})]})}),(0,u.jsx)(`button`,{type:`button`,role:`tab`,"aria-selected":Fe===`grid`,className:`db-layout-tab${Fe===`grid`?` is-active`:``}`,title:t(`layoutGrid`),"aria-label":t(`layoutGrid`),onClick:()=>r.setFeedLayout(`grid`),children:(0,u.jsxs)(`svg`,{width:`13`,height:`13`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.9`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:[(0,u.jsx)(`rect`,{x:`3`,y:`4`,width:`8`,height:`7`,rx:`1.5`}),(0,u.jsx)(`rect`,{x:`13`,y:`4`,width:`8`,height:`7`,rx:`1.5`}),(0,u.jsx)(`rect`,{x:`3`,y:`13`,width:`8`,height:`7`,rx:`1.5`}),(0,u.jsx)(`rect`,{x:`13`,y:`13`,width:`8`,height:`7`,rx:`1.5`})]})})]}),(0,u.jsx)(gv,{t,orderedTags:xe,groups:Se,filterIds:F.workspaceFilterIds,tagWidth:F.workspaceTagWidth,manualOrder:F.workspaceTagOrder,onToggle:e=>r.toggleWorkspaceFilter(e),onSetFilter:e=>r.setWorkspaceFilter(e),onTagWidth:e=>r.setWorkspaceTagWidth(e),onReorder:e=>r.setWorkspaceTagOrder(e),onResetOrder:()=>r.resetWorkspaceTagOrder()})]}),children:[(0,u.jsx)(av,{t,running:R.running,waiting:R.waiting,done:R.done,failed:R.failed,stopped:R.stopped}),(0,u.jsx)(Zg,{value:ne,placeholder:t(`taskSearch`),clearLabel:t(`searchClear`),onChange:re}),(0,u.jsx)(lv,{t,value:ie,onChange:ae})]}),(0,u.jsxs)(`main`,{className:`db-feed`,ref:Re,onDragOver:e=>{z!==null&&(e.preventDefault(),e.dataTransfer.dropEffect=`move`,H.current={x:e.clientX,y:e.clientY})},children:[We===null?null:(0,u.jsx)(`div`,{className:We.className,style:We.style,"aria-hidden":!0}),a.error?(0,u.jsx)(`div`,{className:`db-error`,children:a.error}):null,a.storageNotice?(0,u.jsx)(`div`,{className:`db-error is-storage`,children:a.storageNotice}):null,F.workspaceFilterIds.length===0?(0,u.jsxs)(`div`,{className:`db-empty is-inline`,"data-db":`workspace-filter-empty`,children:[(0,u.jsx)(`strong`,{children:t(`workspaceFilterEmptyTitle`)}),(0,u.jsx)(`span`,{children:t(`workspaceFilterEmptyBody`)})]}):he.length===0?(0,u.jsxs)(`div`,{className:`db-empty`,children:[(0,u.jsx)(`strong`,{children:pe.length===0?t(`emptyWorkspaces`):L.length===0?t(`emptyTitle`):t(`emptyFiledTitle`)}),pe.length===0?null:(0,u.jsx)(`span`,{children:L.length===0?t(`emptyBody`):t(`emptyFiledBody`)})]}):we.length===0?(0,u.jsxs)(`div`,{className:`db-empty is-inline`,children:[(0,u.jsx)(`strong`,{children:t(`searchEmptyTasks`)}),ne.trim().length>0?(0,u.jsx)(`span`,{children:`「${ne.trim()}」`}):null]}):Fe===`grid`?(0,u.jsx)(`div`,{className:`db-feed-grid`,children:we.map(Ge)}):we.map(Ge)]})]}),(0,u.jsxs)(`div`,{className:`db-composer-wrap`,children:[a.toast?(0,u.jsx)(`div`,{className:`db-toast`,role:`status`,children:a.toast.text},a.toast.id):null,(0,u.jsx)(ev,{t,board:r,workspaces:pe,sessions:s,settings:ge,models:a.models??null,modelDefault:a.modelDefault??null,permissions:a.permissions??null,permissionDefault:a.permissionDefault??``,agents:a.agents??null,workspaceId:F.selectedWorkspaceId,onWorkspace:e=>r.selectWorkspace(e),todos:a.todos,prefill:g,quote:A})]})]}),F.view===`todo`?(0,u.jsx)(Vv,{t,board:r,snapshot:a,workspaces:pe,onPreview:Me}):null,w===null?null:(0,u.jsx)(H_,{target:w,t,board:r,onClose:()=>T(null),onPreview:()=>{let e=w;T(null),e!==null&&(r.rememberOpenPath(e.sessionId,e.path),C({sessionId:e.sessionId,path:e.path,...e.line===void 0?{}:{line:e.line},...e.changes===void 0?{}:{changes:e.changes}}))}}),S===null?null:(0,u.jsx)(A_,{sessionId:S.sessionId,path:S.path,...S.line===void 0?{}:{line:S.line},...S.agentTurn===void 0?{}:{agentTurn:S.agentTurn},...S.promptSeq===void 0?{}:{promptSeq:S.promptSeq},...S.changes===void 0?{}:{changes:S.changes},board:r,onMenu:(e,t)=>E(S.sessionId,e,void 0,S.changes,t),t,onClose:()=>C(null)},`${S.sessionId}:${S.path}`),b?(0,u.jsx)(Tv,{t,workspaces:pe,sessions:s,roots:a.roots,onCreate:()=>{x(!1),y({kind:`create`})},onAction:(e,t)=>{x(!1),_e(e,t)},onClose:()=>x(!1)}):null,v?.kind===`create`?(0,u.jsx)(xv,{t,board:r,onClose:()=>y(null)}):null,v?.kind===`rename`?(0,u.jsx)(Sv,{t,board:r,workspaceId:v.workspaceId,title:v.title,onClose:()=>y(null)},`ws-rename-${v.workspaceId}`):null,v?.kind===`roots`?(0,u.jsx)(Cv,{t,board:r,path:v.path,title:v.title,onClose:()=>y(null)},`ws-roots-${v.workspaceId}`):null,v?.kind===`remove`?(0,u.jsx)(wv,{t,board:r,workspaceId:v.workspaceId,title:v.title,running:v.running,cards:v.cards,onClose:()=>y(null)},`ws-remove-${v.workspaceId}`):null,De?(0,u.jsx)(i_,{t,folder:De,closing:m,onClose:ke,onPick:Ae,onRestore:Ne},De.workspaceId):null]}),dp(ue)?(0,u.jsx)(up,{host:n.browser,label:t(`browser`),width:ue.splitWidth}):null]})})}function Gv(e){let t=e.runtime??nm;if(!t)return null;let n=t.board,r=$p(n.subscribe,n.getSnapshot),i=typeof e.sessionId==`string`?e.sessionId:void 0;if(!i||r.returnSessionId!==i)return null;let a=typeof e.t==`function`?e.t:t.ctx.locale.bind(Q);return(0,u.jsxs)(`div`,{className:`db-return-dock`,children:[(0,u.jsxs)(`button`,{type:`button`,className:`db-return-btn`,onClick:()=>n.backToBoard(),children:[(0,u.jsx)(`svg`,{width:`12`,height:`12`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`2`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0,children:(0,u.jsx)(`path`,{d:`m15 18-6-6 6-6`})}),a(`backToBoard`)]}),r.error?(0,u.jsx)(`span`,{className:`db-return-error`,children:r.error}):null]})}function Kv(e){let{size:t,active:n}=e,r=e.runtime??nm;if(!r)return null;let i=r.board,a=$p(i.subscribe,i.getSnapshot).unread>0;return(0,u.jsxs)(`span`,{className:`db-icon`,style:{width:t,height:t},children:[(0,u.jsxs)(`svg`,{width:t,height:t,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.7`,strokeLinecap:`round`,children:[(0,u.jsx)(`circle`,{cx:`6`,cy:`6`,r:`2.3`}),(0,u.jsx)(`circle`,{cx:`18`,cy:`7`,r:`2.3`}),(0,u.jsx)(`circle`,{cx:`12`,cy:`18`,r:`2.3`}),(0,u.jsx)(`path`,{d:`M8.2 7.05 15.7 7.4`}),(0,u.jsx)(`path`,{d:`M7.2 8.2 10.9 15.8`}),(0,u.jsx)(`path`,{d:`M16.7 9.2 13.1 15.8`})]}),a&&!n?(0,u.jsx)(`span`,{className:`db-icon-dot`}):null]})}const qv=[`slots`,`locale`,`layout`,`uiWorkspace`,`workspaces`,`sessions`,`uiSession`,`remote`,`remote.workspace`,`remote.session`];function Jv(e){let t=n=>{window.setTimeout(()=>{let r=Number(window.sessionStorage.getItem(sm)??`0`);if(!(Date.now()-r<1e4))return;let i=e.get?.(`layout`);if(typeof i?.selectPanel==`function`&&i.panelInfo?.getSnapshot?.()?.activePanelId===null)try{i.selectPanel(rm)}catch{n<2&&t(n+1)}},n===0?400:900)};t(0)}function Yv(e){ig(),e.effect(()=>e.locale.register(Q,Tm),`dispatch-board: dictionaries`);let t=new tg(e);e.effect(()=>(t.start(),()=>{t.dispose()}),`dispatch-board: engine`);let n={ctx:e,board:t,browser:$f({t:e.locale.bind(Q),selectPanel:()=>{t.backToBoard()}})};nm=n,e.effect(()=>()=>{n.browser.dispose()},`dispatch-board: browser`),e.inject([`remote.commands`,`remote.permissionPresets`],e=>{e.effect(()=>(t.attachControlRemotes(e),()=>t.attachControlRemotes(null)),`dispatch-board: dispatch pickers`)}),e.inject([`remote.agentPresets`],e=>{e.effect(()=>(t.attachAgentRemotes(e),()=>t.attachAgentRemotes(null)),`dispatch-board: agent presets`)}),e.inject([`remote.fileReferences`,`remote.commands`,`remote.skills`],e=>{e.effect(()=>(t.attachInputRemotes(e),()=>t.attachInputRemotes(null)),`dispatch-board: input catalogs`)}),e.effect(()=>e.slots.inject(`main`,()=>e.slots.register({name:`main`,key:rm,locale:Q,inject:()=>({runtime:n})},Wv)),`dispatch-board: main panel`),e.effect(()=>e.slots.inject(`conversation.input.dock`,()=>e.slots.register({name:`conversation.input.dock`,id:`dispatch-board.return`,order:40,locale:Q,inject:()=>({runtime:n})},Gv)),`dispatch-board: session return bar`),Jv(e);let r=e.locale.bind(Q);e.effect(()=>e.slots.inject(`sidebar.panellist`,()=>e.slots.register({name:`sidebar.panellist`,id:rm,order:5,locale:Q,label:()=>r(`panel`),inject:()=>({runtime:n})},Kv)),`dispatch-board: sidebar entry`)}exports.apply=Yv,exports.inject=qv;
return module.exports; } });
