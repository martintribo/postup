# Site review (Martin, Nov 28 2026): the site map as one long scroll for checking a phase. Every page and sheet is the
# live mockup at phone size (an iframe, so it is never stale), grouped by area like the site map, with where it leads and
# which flows use it. Follows the Phase toggle (cards and links of later phases hide; the frames re-render in that phase).
# exec'd by flows.py after sitemap.py (needs SM_GROUPS, SM_SHEETS, DATA, L, surl_s, PHJS, PHCSS, PHBTN, p1b, dph, ph1, H).
import json as _rj
_RV_GROUPS=SM_GROUPS+[SM_SHEETS]
# phases each page-to-page link exists in: resolve the model links per phase, as sitegraph.py does before it merges them
_RV_LPH={}
for _k,_st in SST.items():
    _a=_st['ov'] or _st['page']
    for _p in M.PIDS:
        if not (M.in_phase({'since':ph1(_st['page'])},_p) and M.in_phase({'since':ph1(_a)},_p)): continue
        _ms=_mst(_k,_p)
        for _dev in ('phone','desktop'):
            for _own,_l in M.available(SC,dict(_ms,device=_dev)):
                _n=M.resolve(SC,dict(_ms,device=_dev),_l,_own)
                if _n is None or _n=='back': continue
                _t=_sk(_n)
                if _t not in SST: continue
                _b=SST[_t]['ov'] or SST[_t]['page']
                if (_a,_b) in L and M.in_phase({'since':ph1(_b)},_p): _RV_LPH.setdefault((_a,_b),set()).add(_p)
def _rv_lph(a,b):
    ps=[p for p in M.PIDS if p in _RV_LPH.get((a,b),())]
    return 'all' if len(ps)==len(M.PIDS) else ' '.join(ps)
_RV_OUT={}
for (a,b),labs in L.items(): _RV_OUT.setdefault(a,[]).append((b,sorted(labs)))
def _rv_title(p): return DATA['pages'][p]['t']
def _rv_card(p):
    d=DATA['pages'][p]; ph=ph1(p)
    outs=''.join(f'<a class="go" data-ph="{_rv_lph(p,b)}" href="#r-{b}" title="{H.escape(" · ".join(labs))}">{H.escape(DATA["pages"][b]["s"])}</a>' for b,labs in sorted(_RV_OUT.get(p,[]),key=lambda x:DATA['pages'][x[0]]['s'].lower()))
    seen=set(); fls=''
    for fid,fname,i in d['fl']:
        if fid in seen: continue
        seen.add(fid); fls+=f'<a class="fl" data-ph="{_dph(FBY_[fid])}" href="{fid}.html">{H.escape(fname)}</a>'
    sheets=''.join(f'<a class="go" data-ph="{dph(ph1(s))}" href="#r-{s}">{H.escape(DATA["pages"][s]["s"])}</a>' for s in d['sh'] if s in DATA['pages'])
    src=surl_s(d['th']).replace('#','&notes=0&embed=1&rv=1#',1)  # params before the #screen
    n=len(d['st'])
    return (f'<article class="rc" id="r-{p}" data-ph="{dph(ph)}"><header><b>{H.escape(d["t"])}</b>{p1b(ph)}'
        f'<span class="rid">#{p}</span></header>'
        f'<a class="fr" href="{H.escape(surl_s(d["th"]))}" target="_blank" title="Open live in a new tab"><div class="ld">{H.escape(d["s"])}</div><iframe data-src="{H.escape(src)}" title="{H.escape(d["t"])}" tabindex="-1"></iframe></a>'
        f'<div class="meta"><a class="st" href="states.html#screen={p}">{n} state{"s" if n!=1 else ""}</a> · <a class="st" href="{H.escape(surl_s(d["th"]))}" target="_blank">open ↗</a>'
        +(f'<div class="row"><i>Leads to</i>{outs}</div>' if outs else '<div class="row"><i>Leads to</i><span class="none">nothing (back or tab bar only)</span></div>')
        +(f'<div class="row"><i>Sheets</i>{sheets}</div>' if sheets else '')
        +(f'<div class="row"><i>In flows</i>{fls}</div>' if fls else '<div class="row"><i>In flows</i><span class="none warn">no flow visits this</span></div>')
        +'</div></article>')
_RV_SECS=''; _RV_JUMP=''
for name,tint,_c,ps in _RV_GROUPS:
    gid='g-'+re.sub(r'[^a-z0-9]+','-',name.lower()).strip('-')
    _RV_SECS+=f'<section class="rg" id="{gid}" style="--t:{tint}"><h2>{H.escape(name)} <span class="cnt"></span></h2><div class="cards">'+''.join(_rv_card(p) for p in ps if p in DATA['pages'])+'</div></section>'
    _RV_JUMP+=f'<a href="#{gid}">{H.escape(name.split(" (")[0])}</a>'
RVCSS='''*{box-sizing:border-box}body{margin:0;font:13px/1.4 Inter,system-ui,sans-serif;color:#232322;background:#f6f5f1}
:root{--s:.7}
.rb{position:sticky;top:var(--snh,0px);z-index:20;background:rgba(246,245,241,.96);backdrop-filter:blur(6px);border-bottom:1px solid #e4e2dc;padding:8px 16px;display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center}
.rb b{font-size:16px}.rb .mu{color:#77756f;font-size:12px}.sz{display:inline-flex;border:1px solid #d7d5cf;border-radius:99px;overflow:hidden}.sz button{font:600 12px Inter,sans-serif;padding:4px 11px;border:0;background:#fff;cursor:pointer;color:#33332f}.sz button.on{background:#232322;color:#fff}
.jp{display:flex;flex-wrap:wrap;gap:4px;width:100%}.jp a{font-size:12px;color:#0b7a4b;text-decoration:none;padding:2px 8px;border-radius:99px;background:#fff;border:1px solid #e4e2dc}.jp a:hover{border-color:#10a364}
.rg{margin:18px 16px 26px;background:var(--t);border:1px solid rgba(0,0,0,.06);border-radius:18px;padding:12px 14px 16px;scroll-margin-top:calc(var(--snh,0px) + 90px)}
.rg h2{margin:2px 2px 12px;font-size:15px;letter-spacing:.02em}.rg h2 .cnt{font-weight:500;color:#77756f;font-size:12px}
.cards{display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start}
.rc{width:calc(390px * var(--s) + 20px);background:#fff;border:1px solid #e4e2dc;border-radius:16px;padding:10px;scroll-margin-top:calc(var(--snh,0px) + 90px);transition:box-shadow .3s}
.rc.hl{box-shadow:0 0 0 3px #10a364}
.rc header{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 6px;margin:0 2px 8px;min-height:36px}.rc header b{font-size:14px;line-height:1.25}.rid{font:11px ui-monospace,Menlo,monospace;color:#8a8984}
.fr{display:block;cursor:zoom-in;position:relative;width:calc(390px * var(--s));height:calc(844px * var(--s));border:3px solid #1d1d1b;border-radius:calc(28px * var(--s) + 6px);overflow:hidden;background:#fff}
.fr iframe{pointer-events:none;position:absolute;left:0;top:0;width:390px;height:844px;border:0;transform:scale(var(--s));transform-origin:0 0;background:#fff}
.fr .ld{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#b5b3ad;font-size:12px;text-align:center;padding:10px}
.meta{margin:8px 2px 0;font-size:12px;color:#55544f}.meta a.st{color:#0b7a4b}
.row{margin-top:6px;display:flex;flex-wrap:wrap;gap:4px;align-items:baseline}.row i{font-style:normal;font-size:10.5px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:#8a8984;width:100%}
.go,.fl{font-size:12px;text-decoration:none;padding:2px 8px;border-radius:8px;border:1px solid #d7d5cf;color:#232322;background:#fff}.go:hover,.fl:hover{border-color:#10a364;color:#0b7a4b}.fl{background:#f3f2ee}
.none{font-size:12px;color:#8a8984}.none.warn{color:#a45a00}
.rg[hidden]{display:none!important}
@media(max-width:520px){:root{--s:.6}.rg{margin:12px 8px;padding:10px}.cards{justify-content:center}}'''
RVJS='''(function(){var R=document.documentElement,K="pu-rv-size";
/* frames are display-only (pointer-events:none): the wheel scrolls this page, and a click opens the screen live in a new tab */
function setS(v){R.style.setProperty("--s",v);document.querySelectorAll(".sz button").forEach(function(b){b.classList.toggle("on",b.dataset.s===v)});try{localStorage.setItem(K,v)}catch(e){}}
document.querySelectorAll(".sz button").forEach(function(b){b.onclick=function(){setS(b.dataset.s)}});
try{var v=localStorage.getItem(K);if(v)setS(v);else setS(innerWidth<520?".6":".7")}catch(e){setS(".7")}
/* frames load near the viewport and unload far from it, so ~60 live mockups stay light */
var io=new IntersectionObserver(function(es){es.forEach(function(e){var f=e.target.querySelector("iframe");if(e.isIntersecting){if(!f.src||f.src==="about:blank")f.src=f.dataset.src}else if(f.src&&f.src!=="about:blank"){f.src="about:blank"}})},{rootMargin:"1200px 0px"});
document.querySelectorAll(".fr").forEach(function(x){io.observe(x)});
function rows(){document.querySelectorAll(".rc .row").forEach(function(r){var cs=r.querySelectorAll(".go,.fl");if(!cs.length)return;var any=[].some.call(cs,function(c){return c.getClientRects().length>0});var n=r.querySelector(".none.ph");if(!any&&!n){n=document.createElement("span");n.className="none ph";n.textContent="none in this phase";r.appendChild(n)}if(n)n.hidden=any})}
function counts(){rows();var tot=0;document.querySelectorAll(".rg").forEach(function(g){var n=0;g.querySelectorAll(".rc").forEach(function(c){if(c.getClientRects().length)n++});g.querySelector(".cnt").textContent=n+(n===1?" screen":" screens");g.hidden=n===0;tot+=n});var t=document.getElementById("rvn");if(t)t.textContent=tot+" screens"}
addEventListener("phchange",function(){setTimeout(counts,0)});counts();
function hl(){var id=location.hash.slice(1);if(id.indexOf("r-")!==0)return;var c=document.getElementById(id);if(!c)return;c.classList.add("hl");setTimeout(function(){c.classList.remove("hl")},1600)}
addEventListener("hashchange",hl);hl();
})();'''
RVHTML=f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Site review · PostUp mockups</title>
<style>{RVCSS}{PHCSS}</style></head><body>
<div class="rb"><b>Site review</b>{PHBTN}<span class="sz" title="Screen size"><button data-s=".5">S</button><button data-s=".7">M</button><button data-s="1">L</button></span><span class="mu"><span id="rvn"></span> · every page and sheet, live, in the selected phase · <a href="sitemap.html">map view</a></span>
<div class="jp">{_RV_JUMP}</div></div>
{_RV_SECS}
{PHJS}<script>{RVJS}</script></body></html>'''
open('flows/review.html','w').write(RVHTML)
with open('llms.txt','a') as fh: fh.write('- [Site review](flows/review.html): every page and sheet as a live phone-size mockup in one scroll, grouped by area, with links out and flows; follows the Phase toggle\n')
print('review',sum(len(g[3]) for g in _RV_GROUPS),'screens')
