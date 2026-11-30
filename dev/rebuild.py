import sys
# test hooks (window.__S etc.) are only kept with --dev; the published build leaves them out
HOOKS="window.__S=()=>S; window.__R=()=>renderAll(); window.__enc=()=>encodeState();" if "--dev" in sys.argv else ""
out=next((a for a in sys.argv[1:] if not a.startswith("-")),"../index.html")
s=open("src.html",encoding="utf8").read()
h=open('hangul.js',encoding='utf8').read().split("if (typeof module")[0]
t=s.replace('/*DATA*/','').replace('/*HANGUL*/',h)
t=t.replace("(() => {\n'use strict';","let DATA;\nfunction boot(){\n'use strict';",1)
t=t.replace("window.__S=()=>S; window.__R=()=>renderAll(); window.__enc=()=>encodeState();\n})();",HOOKS+"\n}\nfetch('data.json').then(r=>r.json()).then(d=>{DATA=d;boot();},()=>{document.querySelector('#status').textContent='Could not load the word list — reload to try again.';});")
assert "fetch('data.json')" in t, 'boot hook missing'
open(out,'w',encoding='utf8').write(t)
print('ok')
