s=open("src.html",encoding="utf8").read()
h=open('hangul.js',encoding='utf8').read().split("if (typeof module")[0]
t=s.replace('/*DATA*/','').replace('/*HANGUL*/',h)
t=t.replace("(() => {\n'use strict';","let DATA;\nfunction boot(){\n'use strict';",1)
t=t.replace("window.__S=()=>S; window.__R=()=>renderAll(); window.__enc=()=>encodeState();\n})();","window.__S=()=>S; window.__R=()=>renderAll(); window.__enc=()=>encodeState();\n}\nfetch('data.json').then(r=>r.json()).then(d=>{DATA=d;boot();},()=>{document.querySelector('#status').textContent='Could not load the word list — reload to try again.';});")
assert "fetch('data.json')" in t, 'boot hook missing'
open('../index.html','w',encoding='utf8').write(t)
print('ok')
