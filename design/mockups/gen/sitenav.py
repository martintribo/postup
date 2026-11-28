# Site header: one top bar on every mockup page so all sections are one click away.
# exec'd by build.py last, after index.html and flows/*.html are written. Post-processes the
# written files (idempotent: replaces an existing <!--sitenav--> block). Not part of the app design.
# Hidden when the page is framed (flow players embed index.html) and in screenshot mode (html.shot).
import re, glob, os
SN_ITEMS=[ # (key, label, path from design/mockups)
 ('screens','Screens','index.html#home'),('index','Index','index.html#index'),
 ('flows','Flows','flows/index.html'),('grid','Flow grid','flows/grid.html'),('map','Flow map','flows/map.html'),
 ('review','Review','flows/review.html'),('walk','Walkthrough','flows/walk.html'),('sitemap','Site map','flows/sitemap.html'),('site','Site graph','flows/site.html'),
 ('states','States','flows/states.html'),('graph','Flow graph','flows/graph.html')]
SN_CSS='''<style id="sncss">:root{--snh:40px}html.snf,html.shot{--snh:0px}html.snf .sitenav,html.shot .sitenav{display:none}
body{padding-top:var(--snh)!important;box-sizing:border-box}
.sitenav{position:fixed;top:0;left:0;right:0;height:var(--snh);z-index:2147483000;display:flex;align-items:center;gap:2px;padding:0 10px;
background:#1d1d1b;color:#e9e8e3;font:500 13px/1 Inter,system-ui,sans-serif;letter-spacing:0;overflow-x:auto;scrollbar-width:none;box-sizing:border-box;text-align:left}
.sitenav::-webkit-scrollbar{display:none}
.sitenav .snb{font-weight:700;color:#fff;margin-right:10px;white-space:nowrap;text-decoration:none;display:flex;align-items:center;gap:6px}
.sitenav .snb i{width:8px;height:8px;border-radius:50%;background:#2fcf8a;display:inline-block}
.sitenav a.sni{color:#c9c8c2;text-decoration:none;padding:7px 10px;border-radius:7px;white-space:nowrap}
.sitenav a.sni:hover{background:#2e2e2b;color:#fff}.sitenav a.sni.on{background:#2fcf8a;color:#0d2a1c;font-weight:600}
@media(max-width:640px){.sitenav .snb span{display:none}.sitenav a.sni{padding:7px 8px}}
</style>'''
# flows/ pages: move the whole body below the bar (margin, and a containing block for its absolute toolbars and canvases);
# pages sized html,body{height:100%} get the bar's height back too.
SN_FLOWS_CSS='''<style id="snfl">body{padding-top:0!important;margin-top:var(--snh)!important;position:relative;display:flow-root}</style>'''
SN_FULLH_CSS='''<style id="snfh">body{height:calc(100% - var(--snh))!important}</style>'''
# ?chrome=1 marks a frame that should look like a normal tab (the hub Space's web pane). It is kept in window.name, which
# survives navigation inside that frame and is not inherited by frames inside it, so flow players and thumbnails stay bare.
SN_JS='<script>if(/[?&]chrome=1/.test(location.search))name="pu-chrome";if(self!==top&&name!=="pu-chrome")document.documentElement.classList.add("snf")</script>'
# index.html: the device frame, notes panel and index overlay are sized to the viewport; move them below the bar.
SN_INDEX_CSS='''<style id="snidx">body{min-height:100vh}
@media(max-width:519px){html:not([data-device=desktop]) .dev{height:calc(100dvh - var(--snh))}} /* full-screen phone only; wider windows keep the 390x844 frame */
@media(min-width:520px){html:not([data-device=desktop]) body{padding-top:calc(var(--snh) + 16px)!important;padding-bottom:16px;align-items:safe center}}
[data-device=desktop] .dev{height:calc(100vh - var(--snh))!important}
@media(min-width:980px){html[data-device=desktop] .notes{top:var(--snh)}}
html.ixon #index.ixpage{top:var(--snh)}
@media(max-width:519px){html:not([data-device=desktop]) .sitenav{position:relative}html:not([data-device=desktop]) body{padding-top:0!important}html{overflow-anchor:none}}
</style>'''
SN_INDEX_JS='''<script>(function(){function u(){var ix=location.hash==="#index"||document.documentElement.classList.contains("ixon");document.querySelectorAll(".sitenav [data-sn]").forEach(function(a){var k=a.dataset.sn;a.classList.toggle("on",ix?k==="index":k==="screens")})}function t(){var d=document.querySelector(".dev");if(d&&scrollY>0&&scrollY<=d.getBoundingClientRect().top+scrollY+60)scrollTo(0,0)}
function a(){u();setTimeout(t,0);setTimeout(t,150)}
/* #screen hashes target sections at the top of the device frame; the browser would scroll the bar away */
addEventListener("hashchange",function(){setTimeout(a,0)});addEventListener("load",a);u()})()</script>'''
def sn_html(prefix,active):
    its=''.join(f'<a class="sni{" on" if k==active else ""}" data-sn="{k}" href="{prefix}{p}">{t}</a>' for k,t,p in SN_ITEMS)
    return f'<nav class="sitenav" aria-label="Mockup site"><a class="snb" href="{prefix}index.html#home"><i></i><span>PostUp mockups</span></a>{its}</nav>'
SN_FIXED=re.compile(r'(position:fixed;[^{}]*?)\btop:(0|\d+px)\b')
def sn_shift(css):
    # flows pages are laid out against the viewport: give the bar its height back.
    css=re.sub(r'\b100(d|s)?vh\b',lambda m:f'calc(100{m.group(1) or ""}vh - var(--snh))',css)
    return SN_FIXED.sub(lambda m:m.group(1)+(f'top:var(--snh)' if m.group(2)=='0' else f'top:calc({m.group(2)} + var(--snh))'),css)
def sn_apply(path,prefix,active,extra=''):
    s=open(path).read()
    if '<body' not in s or 'http-equiv="refresh"' in s: return False
    had='<!--sitenav-->' in s  # a page the build did not rewrite: its CSS is already shifted
    s=re.sub(r'<!--sitenav-->.*?<!--/sitenav-->','',s,flags=re.S)
    if prefix and not had: s=re.sub(r'<style>(.*?)</style>',lambda m:'<style>'+sn_shift(m.group(1))+'</style>',s,flags=re.S)
    if prefix: extra=SN_FLOWS_CSS+(SN_FULLH_CSS if re.search(r'html,\s*body\{[^}]*height:100%',s) else '')+extra
    block='<!--sitenav-->'+SN_JS+SN_CSS+sn_html(prefix,active)+extra+'<!--/sitenav-->'  # extra after the nav: its script finds the links
    s=re.sub(r'(<body[^>]*>)',lambda m:m.group(1)+block,s,count=1)
    open(path,'w').write(s); return True
_sn_by_file={os.path.basename(p).split('#')[0]:k for k,_,p in SN_ITEMS if p.startswith('flows/')}
sn_apply('index.html','', 'screens', SN_INDEX_CSS+SN_INDEX_JS)
_sn_n=sum(sn_apply(f,'../',_sn_by_file.get(os.path.basename(f),'flows' if os.path.basename(f) not in _sn_by_file else '')) for f in sorted(glob.glob('flows/*.html')))
print('sitenav',_sn_n+1,'pages')
