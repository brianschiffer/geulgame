import csv,re,collections,json,sys
import os
# raw downloads (ko_50k.txt, kengdic.tsv, hun/ = the hunspell-dict-ko npm package); override with GEULGAM_RAW
D=os.environ.get('GEULGAM_RAW','raw/').rstrip('/')+'/'
rank={}
for i,l in enumerate(open(D+'ko_50k.txt',encoding='utf8')):
    rank.setdefault(l.split()[0],i)
H=re.compile(r'^[가-힣]{2,5}$')
ents=collections.defaultdict(list); hanja=set()
with open(D+'kengdic.tsv',encoding='utf8') as f:
    for row in csv.DictReader(f,delimiter='\t',quoting=csv.QUOTE_NONE):
        s=(row['surface'] or '').strip()
        if not H.match(s): continue
        g=re.sub(r'\s+',' ',(row['gloss'] or '').strip()).strip(' .;,')
        if not g: continue
        ents[s].append((row['level'] or 'Z', g))
        if (row['hanja'] or '').strip(): hanja.add(s)
LOWER_EN=set()
for _l in open(D+'hun/package/index.dic',encoding='utf8').read().split('\n')[1:]:
    _w=_l.split('/')[0]
    if _w and not _w[0].isupper(): LOWER_EN.add(_w)
OVERRIDE={'제왕':'emperor, monarch','장편소설':'novel (full-length)','미국인':'an American','덩치':'build, bulk (body size)'}
def clean(g):
    g=re.sub(r"\bsth\b","something",g); g=re.sub(r"\bsb's\b","someone's",g); g=re.sub(r"\bsb\b","someone",g)
    g=re.sub(r"\bsmb\b","somebody",g); g=re.sub(r"\bsmth\b","something",g); g=re.sub(r"\bo\.s\.","oneself",g)
    w0=re.split(r"[ ,;]",g,maxsplit=1)[0]
    if len(g)>1 and ((g[1:2].islower() and w0.lower() in LOWER_EN) or w0 in ("A","An","The","To")): g=g[0].lower()+g[1:]
    return g if len(g)<=48 else g[:46].rsplit(' ',1)[0]+'…'
# grammar particles and endings the open dictionary lists as words; they'll come back properly as line-end particles
STOP=set('라고 이라고 에서 에게 에게서 한테 한테서 으로 까지 부터 처럼 마다 조차 마저 이랑 께서 으로서 으로써 로서 로써 라는 이라는 이다 입니다 습니다 든지 다가 으로부터 로부터 이라면 라면 만큼 자고 더니 는데 지만 면서 니까 아서 도록 려고 거나 자마자'.split())
for w in STOP: ents.pop(w,None)
# proper nouns: every English meaning is a name (capitalized, and English only knows it capitalized)
lower=set()
for l in open(D+'hun/package/index.dic',encoding='utf8').read().split('\n')[1:]:
    w=l.split('/')[0]
    if w and not w[0].isupper(): lower.add(w)
CONN={'of','de','la','the','and','von','van','del','al','el','du','da','e','le','di','upon','on'}
def is_name(g):
    named=False
    for t in [t.strip(".'’") for t in re.split(r"[ ,/()-]+",g.strip()) if t.strip(".'’")]:
        if t.lower() in CONN: continue
        if not t[0].isupper(): return False
        if t.lower() in lower: continue
        named=True
    return named
nogloss=set(); removed=[]
for w in list(ents):
    lst=ents[w]
    if any(l!='Z' for l,_ in lst): continue                       # curated learner words stay as they are
    eng=[g for _,g in lst if re.search('[A-Za-z]',g)]
    if eng and all(is_name(g) for g in eng):
        if w in hanja or re.search(r'(인|어|절|교|당|학|설|족|주의|식|풍)$',w): continue   # real Korean words with a name-like gloss
        ents.pop(w); removed.append(w)                            # transliterated name: not a word for this game
print('proper nouns removed',len(removed),'name-glosses dropped',len(nogloss),file=sys.stderr)
glossed=[];valid=[]
for s,lst in ents.items():
    lv=sorted(lst)  # A<B<C<D<Z
    best=lv[0]
    lev=best[0]
    if s in nogloss or not any(re.search('[A-Za-z]',g) for _,g in lst):
        valid.append(s); continue          # gloss has no English (e.g. 라고 → "라고"): valid, but no definition
    lst=[x for x in lst if re.search('[A-Za-z]',x[1])]
    best=sorted(lst)[0]; lev=best[0]
    if lev!='Z' or s in rank:
        if lev=='Z':
            g=min((x[1] for x in lst),key=len)
        else:
            g=best[1]
        # priority score: leveled words first, then by frequency
        score={'A':0,'B':1,'C':2,'D':3}.get(lev,4)
        glossed.append([s,OVERRIDE.get(s) or clean(g),score,rank.get(s,99999)])
    else:
        valid.append(s)
glossed.sort(key=lambda x:(x[2]>3, x[3]))
print(len(glossed),len(valid),file=sys.stderr)
out={'G':[[a,b,c] for a,b,c,_ in glossed],'V':' '.join(sorted(valid))}
extra={}
for w in valid:
    if w in nogloss: continue
    gs=[g for _,g in ents[w] if re.search('[A-Za-z]',g)]
    if gs: extra[w]=OVERRIDE.get(w) or clean(min(gs,key=len))
json.dump(extra,open('../glosses.json','w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
open('data.js','w',encoding='utf8').write('const DATA='+json.dumps(out,ensure_ascii=False,separators=(',',':'))+';\n')
