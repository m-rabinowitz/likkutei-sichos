/**
 * יוצר ב-Google Drive את התיקייה "אפליקציית לקוטי שיחות שלי",
 * ובתוכה תיקייה לכל כרך ותיקייה לכל שיחה.
 * הפעלה: בחר את הפונקציה createFolders ולחץ "הפעלה" (Run).
 * אם התהליך ארוך מ-5 דקות, הוא ממשיך לבד אחרי דקה, עד שכל התיקיות נוצרות.
 * מותר להריץ שוב: תיקיות שכבר נוצרו לא ייווצרו פעמיים.
 */
const ROOT_NAME = 'אפליקציית לקוטי שיחות שלי';
const DATA_URL = 'https://m-rabinowitz.github.io/likkutei-sichos/structure.json';
const INDEX_NAME = 'app-index.json';
const LIMIT_MS = 4.5 * 60 * 1000;

function createFolders() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) { Logger.log('התהליך כבר רץ ברקע.'); return; }
  try { run_(); } finally { lock.releaseLock(); }
}

function run_() {
  const start = Date.now();
  const data = JSON.parse(UrlFetchApp.fetch(DATA_URL).getContentText());
  const rootIt = DriveApp.getFoldersByName(ROOT_NAME);
  const root = rootIt.hasNext() ? rootIt.next() : DriveApp.createFolder(ROOT_NAME);

  let idxFile = null;
  let idx = { root: root.getId(), vols: {}, secs: {}, items: {}, done: false };
  const fi = root.getFilesByName(INDEX_NAME);
  if (fi.hasNext()) { idxFile = fi.next(); idx = JSON.parse(idxFile.getBlob().getDataAsString()); }
  idx.root = root.getId();
  const save = () => {
    const s = JSON.stringify(idx);
    if (idxFile) idxFile.setContent(s); else idxFile = root.createFile(INDEX_NAME, s, 'application/json');
  };
  const pad = n => String(n).padStart(2, '0');
  let made = 0;

  for (let vi = 0; vi < data.length; vi++) {
    const v = data[vi];
    let vf = idx.vols[vi] ? DriveApp.getFolderById(idx.vols[vi]) : null;
    if (!vf) { vf = root.createFolder(pad(vi + 1) + ' ' + v.name + ' – ' + v.sub); idx.vols[vi] = vf.getId(); }
    for (let si = 0; si < v.sections.length; si++) {
      const sec = v.sections[si];
      let parent = vf;
      if (sec.title) {
        const sk = vi + '|' + si;
        if (idx.secs[sk]) parent = DriveApp.getFolderById(idx.secs[sk]);
        else { parent = vf.createFolder(pad(si) + ' ' + sec.title); idx.secs[sk] = parent.getId(); }
      }
      for (let ii = 0; ii < sec.items.length; ii++) {
        const k = vi + '|' + si + '.' + ii;
        if (idx.items[k]) continue;
        idx.items[k] = parent.createFolder(pad(ii + 1) + ' ' + sec.items[ii]).getId();
        made++;
        if (made % 100 === 0) save();
        if (Date.now() - start > LIMIT_MS) {
          save(); scheduleNext_();
          Logger.log('נוצרו ' + Object.keys(idx.items).length + ' תיקיות עד עכשיו. ההמשך ירוץ לבד בעוד דקה — אפשר לסגור את החלון.');
          return;
        }
      }
    }
  }
  idx.done = true; save(); clearTriggers_();
  Logger.log('הסתיים! נוצרו ' + Object.keys(idx.items).length + ' תיקיות שיחה. אפשר לחזור ל-Claude ולכתוב "סיימתי".');
}

function scheduleNext_() {
  clearTriggers_();
  ScriptApp.newTrigger('createFolders').timeBased().after(60 * 1000).create();
}
function clearTriggers_() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'createFolders').forEach(t => ScriptApp.deleteTrigger(t));
}
