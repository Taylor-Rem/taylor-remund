#!/usr/bin/env python3
"""The built page on its own, with relative addresses, so any plain web space can hold it.
   python3 studies/evening/portable.py <out folder>      (after serve.sh build)"""
import base64, json, re, sys, shutil, pathlib
root = pathlib.Path(__file__).resolve().parents[2]; dist = root / 'dist'; out = pathlib.Path(sys.argv[1])
seen, todo = {}, ['index.html']
while todo:
    n = todo.pop()
    if n in seen: continue
    p = dist / 'dev/evening/index.html' if n == 'index.html' else dist / '_astro' / n
    b = p.read_bytes(); seen[n] = b
    if n.endswith(('.js', '.css', '.html')):
        todo += [m for m in set(re.findall(r'[\w@~.\-]+\.(?:js|css|wasm|gz|bin|jpg|png|woff2|webp|json)\b', b.decode('utf8', 'ignore'))) if (dist / '_astro' / m).exists()]
if out.exists(): sys.exit(f'{out} is there already')
(out / 'a').mkdir(parents=True)
text = lambda n: n.endswith(('.gz', '.bin'))   # some web spaces will not serve raw binary: these travel as text and are unpacked on arrival
flat = lambda n: re.sub(r'\.(gz|bin)$', '', n) + '.json' if text(n) else n
UNPACK = '''<script>{const f=window.fetch;window.fetch=async(u,o)=>{const r=await f(u,o);if(!/\\/a\\/(patch|bake-table)[^/]*\\.json$/.test(new URL(u.url??u,document.baseURI).pathname)||!r.ok)return r;
const t=atob(await r.json()),b=new Uint8Array(t.length);for(let i=0;i<b.length;i++)b[i]=t.charCodeAt(i);return new Response(b,{headers:{'content-type':'application/octet-stream'}})}}</script>\n'''
for n, b in seen.items():
    if n.endswith(('.js', '.css', '.html')):
        s = b.decode('utf8')
        s = re.sub(r'new URL\(`/_astro/', 'new URL(`./', s)          # beside the module that asks
        s = s.replace('/_astro/', 'a/')                               # beside the page
        s = s.replace('function(e){return`/`+e}', 'function(e){return new URL(e,document.baseURI).href}').replace('_astro/', 'a/')   # what is fetched early
        for m in seen:
            if flat(m) != m: s = s.replace(m, flat(m))
        if n == 'index.html': s = s.replace('</title>', '</title>\n  <meta name="claude:search" content="A small playable 3D place: a timber cabin on a snowy evening where Patch, a raccoon engineer, lives. Pick him up, carry and throw him, take his copper spring, sit by the fire and text him for coffee. A physics toy and character study.">', 1)
        if n == 'index.html': s = s.replace('</head>', UNPACK + '</head>', 1)
        b = s.encode()
    if text(n): b = json.dumps(base64.b64encode(b).decode()).encode()
    (out / ('index.html' if n == 'index.html' else 'a/' + flat(n))).write_bytes(b)
print(len(seen), 'files', sum(f.stat().st_size for f in out.rglob('*') if f.is_file()) // 1024, 'KB')
