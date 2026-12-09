// בדיקת "שיחה עם הערות" בתיקיית שיחה
// האפליקציה פותחת: כתובת-הפריסה?f=מזהה-התיקייה

var NOTES_NAME = 'שיחה עם הערות';
var APP_URL = 'https://m-rabinowitz.github.io/likkutei-sichos/';

function doGet(e) {
  var f = '';
  if (e && e.parameter && e.parameter.f) {
    f = String(e.parameter.f).replace(/[^A-Za-z0-9_-]/g, '');
  }
  var result = findNotes_(f);
  var html = HtmlService.createHtmlOutput(buildPage_(result, f));
  html.setTitle('שיחה עם הערות');
  html.addMetaTag('viewport', 'width=device-width, initial-scale=1');
  return html;
}

function findNotes_(folderId) {
  if (!folderId) return { ok: false, name: '', url: '' };
  var folder;
  try {
    folder = DriveApp.getFolderById(folderId);
  } catch (err) {
    return { ok: false, name: '', url: '' };
  }
  var name = folder.getName().replace(/^\d+\s*/, '');
  var files = folder.getFiles();
  while (files.hasNext()) {
    var file = files.next();
    if (file.isTrashed()) continue;
    var isPdf = file.getMimeType() === 'application/pdf';
    if (isPdf && file.getName().indexOf(NOTES_NAME) !== -1) {
      return { ok: true, name: name, url: file.getUrl() };
    }
  }
  return { ok: true, name: name, url: '' };
}

function esc_(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function buildPage_(r, folderId) {
  var css = '<style>' +
    'body{margin:0;font:17px/1.55 Arial,sans-serif;background:#eef2ec;color:#10241a;padding:24px 16px}' +
    '.c{background:#fbfcf9;border:2px solid #d5e0d2;border-radius:20px;padding:26px 22px;max-width:440px;margin:30px auto;text-align:center}' +
    'h1{font-size:22px;margin:8px 0 6px}p{margin:0 0 18px;color:#5b6f61}' +
    'a.b{display:block;text-decoration:none;font-weight:bold;border-radius:999px;padding:12px 18px;margin-top:10px;border:2px solid #1f4d36}' +
    'a.p{background:#1f4d36;color:#fff}a.g{color:#1f4d36;background:#fff}' +
    '</style>';
  var body;
  if (r.url) {
    body = '<h1>פותח את השיחה עם ההערות…</h1>' +
      '<p>' + esc_(r.name) + '</p>' +
      '<a class="b p" href="' + esc_(r.url) + '" target="_top">פתיחת הקובץ</a>' +
      '<script>setTimeout(function(){try{window.top.location.href=' + JSON.stringify(r.url) + ';}catch(e){}},200);</script>';
  } else if (!r.ok) {
    body = '<h1>התיקייה לא נמצאה</h1>' +
      '<p>ייתכן שהיא נמחקה או הועברה.</p>' +
      '<a class="b g" href="' + APP_URL + '" target="_top">חזרה לאפליקציה</a>';
  } else {
    body = '<h1>העבודה לא הושלמה עדיין</h1>' +
      '<p>לא נמצא קובץ של שיחה עם הערות<br><b>' + esc_(r.name) + '</b></p>' +
      '<a class="b p" href="https://drive.google.com/drive/folders/' + folderId + '" target="_top">פתיחת התיקייה להעלאת הקובץ</a>' +
      '<a class="b g" href="' + APP_URL + '" target="_top">חזרה לאפליקציה</a>';
  }
  return '<div dir="rtl">' + css + '<div class="c">' + body + '</div></div>';
}

// לבדיקה מתוך העורך: בחר testNotes ולחץ "הפעלה", והתוצאה תופיע ביומן הביצוע
function testNotes() {
  var it = DriveApp.getFoldersByName('אפליקציית לקוטי שיחות שלי');
  if (!it.hasNext()) { Logger.log('לא נמצאה התיקייה הראשית'); return; }
  var vol = it.next().getFolders();
  if (!vol.hasNext()) { Logger.log('אין תיקיות כרכים'); return; }
  var sub = vol.next().getFolders();
  if (!sub.hasNext()) { Logger.log('אין תיקיות שיחה'); return; }
  var s = sub.next();
  var r = findNotes_(s.getId());
  Logger.log('תיקייה: ' + r.name + ' | נמצא קובץ: ' + (r.url ? 'כן — ' + r.url : 'לא'));
}
