# יוצר את viewer.html (תצוגה בלבד, בלי נתוני לימוד) מתוך index.html
import json,re
t=open('index.html',encoding='utf-8').read()
m=re.search(r'(<script id="data" type="application/json">)(.*?)(</script>)',t,re.S)
data=json.loads(m.group(2))
for v in data:
    for s in v['sections']:
        for it in s['items']: it[1]=False
clean=json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
t=t[:m.start(2)]+clean+t[m.end(2):]
t=t.replace('<link rel="manifest" href="manifest.webmanifest">\n','')
t=t.replace("if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));","")
t=t.replace('<title>מעקב לקוטי שיחות</title>','<title>לקוטי שיחות — תצוגה</title>')
t=t.replace('<script id="data"','<script>window.VIEW_MODE=true</script>\n<script id="data"',1)
t=t.replace('<h1>שלום 👋</h1>','<h1>לקוטי שיחות</h1>').replace('התיקייה שלי ב-Google Drive','התיקייה ב-Google Drive')
assert 'TRUE' not in t and 'VIEW_MODE=true' in t
open('viewer.html','w',encoding='utf-8').write(t)
print('viewer.html',len(t))
