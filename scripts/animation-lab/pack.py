import os, base64, json, io
from PIL import Image
o = {}
for f in sorted(os.listdir('gallery/v')):
    if f.endswith('.jpg'):
        im = Image.open('gallery/v/' + f)
        w = 560 if im.width > im.height else 340
        im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
        b = io.BytesIO()
        im.save(b, 'webp', quality=74)
        o[f[:-4]] = 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()
open('gallery/posters.js', 'w').write('window.PO=' + json.dumps(o) + ';dispatchEvent(new Event("posters"))')
print(len(o), 'posters', os.path.getsize('gallery/posters.js'))
s = open('gallery/build.mjs').read()
if 'posters.js' not in s:
    for a, b in [
        ('preload=none poster="v/${id}.jpg" data-src', 'preload=none data-src'),
        ("dv.poster='v/'+id+'.jpg';", "dv.poster=(window.PO||{})[id]||'';"),
        ("let T;const say", "const pos=()=>{if(window.PO)$$('.t video').forEach(v=>{v.poster=PO[v.closest('article').id.slice(2)]})};addEventListener('posters',pos);pos();let T;const say"),
        ("show()}</script></body>", "show()}</script><script src=posters.js async></script></body>"),
    ]:
        assert s.count(a) == 1, a
        s = s.replace(a, b)
    open('gallery/build.mjs', 'w').write(s)
