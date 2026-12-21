// בדיקת "שיחה עם הערות" בתיקיית שיחה
// האפליקציה פונה: כתובת-הפריסה?f=מזהה-התיקייה&json=1
// פועל רק על תיקיות שנמצאות בתוך "אפליקציית לקוטי שיחות שלי".
// הקובץ נשאר פרטי: הסקריפט קורא אותו בשם הבעלים ושולח את תוכנו לאפליקציה (?pdf=1), שמציגה אותו בעצמה.

var NOTES_NAME = 'שיחה עם הערות';
var ROOT_ID = '1_yVestrBwMjtAMU49i9JuAKOUnugAaNz';
var APP_URL = 'https://m-rabinowitz.github.io/likkutei-sichos/';

function doGet(e) {
  var p = (e && e.parameter) || {};
  var f = String(p.f || '').replace(/[^A-Za-z0-9_-]/g, '');
  if (p.hit) { countHit_(); return json_({ ok: true }); }
  if (p.stats) return json_(visitStats_());
  if (p.list) {
    return ContentService.createTextOutput(JSON.stringify(listNotes_()))
      .setMimeType(ContentService.MimeType.JSON);
  }
  if (p.pdf) {
    var fr = findNotes_(f, true);
    var out = { ok: fr.ok, found: !!fr.file, name: fr.name };
    if (fr.file) out.b64 = Utilities.base64Encode(fr.file.getBlob().getBytes());
    return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
  }
  var r = findNotes_(f);
  if (p.json) {
    return ContentService.createTextOutput(JSON.stringify({ ok: r.ok, found: !!r.id, id: r.id, name: r.name }))
      .setMimeType(ContentService.MimeType.JSON);
  }
  var html = HtmlService.createHtmlOutput(buildPage_(r, f, !!p.o));
  html.setTitle('שיחה עם הערות');
  html.addMetaTag('viewport', 'width=device-width, initial-scale=1');
  return html;
}

// רשימת כל תיקיות השיחה שיש בהן "שיחה עם הערות": { notes: { מזהה-תיקייה: מזהה-קובץ } }
// חיפוש אחד בכל ה-Drive, ורק תיקיות שמופיעות באינדקס של האפליקציה נכללות.
function listNotes_() {
  var cache = CacheService.getScriptCache();
  var hit = cache.get('notes-list');
  if (hit) return JSON.parse(hit);
  var known = appFolders_();
  var out = {};
  var it = DriveApp.searchFiles("title contains '" + NOTES_NAME + "' and mimeType = 'application/pdf' and trashed = false");
  while (it.hasNext()) {
    var file = it.next();
    var ps = file.getParents();
    while (ps.hasNext()) {
      var pid = ps.next().getId();
      if (known[pid] && !out[pid]) { unshare_(file); out[pid] = file.getId(); }
    }
  }
  var res = { ok: true, notes: out, at: new Date().toISOString() };
  try { cache.put('notes-list', JSON.stringify(res), 60); } catch (err) {}
  return res;
}

function appFolders_() {
  var fi = DriveApp.getFolderById(ROOT_ID).getFilesByName('app-index.json');
  if (!fi.hasNext()) return {};
  var j = JSON.parse(fi.next().getBlob().getDataAsString());
  var s = {};
  for (var k in j.items) s[j.items[k]] = 1;
  return s;
}

// מחזיר קובץ שמשותף לכל מי שיש לו קישור למצב פרטי
function unshare_(file) {
  try {
    if (file.getSharingAccess() === DriveApp.Access.ANYONE_WITH_LINK) {
      file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
    }
  } catch (err) {}
}

function insideRoot_(folder) {
  var level = [folder];
  for (var depth = 0; depth < 5; depth++) {
    var next = [];
    for (var i = 0; i < level.length; i++) {
      if (level[i].getId() === ROOT_ID) return true;
      var ps = level[i].getParents();
      while (ps.hasNext()) next.push(ps.next());
    }
    if (!next.length) return false;
    level = next;
  }
  return false;
}

function findNotes_(folderId, wantFile) {
  var none = { ok: false, name: '', id: '' };
  if (!folderId) return none;
  var folder;
  try { folder = DriveApp.getFolderById(folderId); } catch (err) { return none; }
  if (!insideRoot_(folder)) return none;
  var name = folder.getName().replace(/^\d+\s*/, '');
  var files = folder.getFiles();
  while (files.hasNext()) {
    var file = files.next();
    if (file.isTrashed()) continue;
    if (file.getMimeType() === 'application/pdf' && file.getName().indexOf(NOTES_NAME) !== -1) {
      unshare_(file);
      return { ok: true, name: name, id: file.getId(), file: wantFile ? file : null };
    }
  }
  return { ok: true, name: name, id: '' };
}

function esc_(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function buildPage_(r, folderId, owner) {
  var css = '<style>' +
    'body{margin:0;font:17px/1.55 Arial,sans-serif;background:#eef2ec;color:#10241a;padding:24px 16px}' +
    '.c{background:#fbfcf9;border:2px solid #d5e0d2;border-radius:20px;padding:26px 22px;max-width:440px;margin:30px auto;text-align:center}' +
    'h1{font-size:22px;margin:8px 0 6px}p{margin:0 0 18px;color:#5b6f61}' +
    'a.b{display:block;text-decoration:none;font-weight:bold;border-radius:999px;padding:12px 18px;margin-top:10px;border:2px solid #1f4d36}' +
    'a.p{background:#1f4d36;color:#fff}a.g{color:#1f4d36;background:#fff}' +
    '</style>';
  var body;
  if (r.id) {
    var url = 'https://drive.google.com/file/d/' + r.id + '/view';
    body = '<h1>פותח את השיחה עם ההערות…</h1><p>' + esc_(r.name) + '</p>' +
      '<a class="b p" href="' + url + '" target="_top">פתיחת הקובץ</a>' +
      '<script>setTimeout(function(){try{window.top.location.href=' + JSON.stringify(url) + ';}catch(e){}},200);</script>';
  } else if (!r.ok) {
    body = '<h1>הקובץ לא נמצא</h1><p>התיקייה לא קיימת או שאינה חלק מהאפליקציה.</p>' +
      '<a class="b g" href="' + APP_URL + '" target="_top">חזרה לאפליקציה</a>';
  } else {
    body = '<h1>העבודה לא הושלמה עדיין</h1><p>לא נמצא קובץ של שיחה עם הערות<br><b>' + esc_(r.name) + '</b></p>' +
      (owner ? '<a class="b p" href="https://drive.google.com/drive/folders/' + folderId + '" target="_top">פתיחת התיקייה להעלאת הקובץ</a>' : '') +
      '<a class="b g" href="' + APP_URL + '" target="_top">חזרה לאפליקציה</a>';
  }
  return '<div dir="rtl">' + css + '<div class="c">' + body + '</div></div>';
}

// לבדיקה מתוך העורך: בחר testNotes ולחץ "הפעלה"
function testNotes() {
  var vol = DriveApp.getFolderById(ROOT_ID).getFolders();
  if (!vol.hasNext()) { Logger.log('אין תיקיות כרכים'); return; }
  var sub = vol.next().getFolders();
  if (!sub.hasNext()) { Logger.log('אין תיקיות שיחה'); return; }
  var s = sub.next();
  var r = findNotes_(s.getId());
  Logger.log('תיקייה: ' + r.name + ' | בתוך האפליקציה: ' + r.ok + ' | נמצא קובץ: ' + (r.id ? 'כן' : 'לא'));
  CacheService.getScriptCache().remove('notes-list');
  Logger.log('שיחות עם הערות: ' + Object.keys(listNotes_().notes).length);
}


// ---- ספירת כניסות לקישור הצפייה ----
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function countHit_() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    var pr = PropertiesService.getScriptProperties();
    var d = Utilities.formatDate(new Date(), 'Asia/Jerusalem', 'yyyy-MM-dd');
    var m = JSON.parse(pr.getProperty('visits') || '{}');
    m[d] = (m[d] || 0) + 1;
    var keys = Object.keys(m).sort();
    var old = Number(pr.getProperty('visitsOld') || 0);
    while (keys.length > 400) { var k = keys.shift(); old += m[k]; delete m[k]; }
    pr.setProperty('visitsOld', String(old));
    pr.setProperty('visits', JSON.stringify(m));
  } finally { lock.releaseLock(); }
}
function visitStats_() {
  var pr = PropertiesService.getScriptProperties();
  return { days: JSON.parse(pr.getProperty('visits') || '{}'), old: Number(pr.getProperty('visitsOld') || 0),
           today: Utilities.formatDate(new Date(), 'Asia/Jerusalem', 'yyyy-MM-dd') };
}
