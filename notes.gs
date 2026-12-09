/**
 * בודק אם בתיקיית השיחה יש קובץ PDF בשם "שיחה עם הערות".
 * אם יש — פותח אותו. אם אין — מציג הודעה.
 * מופעל מהאפליקציה: <כתובת ה-Web App>?f=<מזהה התיקייה>
 */
const NOTES_NAME = 'שיחה עם הערות';
const APP_URL = 'https://m-rabinowitz.github.io/likkutei-sichos/';

function doGet(e) {
  const f = String((e && e.parameter && e.parameter.f) || '').replace(/[^\w-]/g, '');
  let fileUrl = '', folderName = '', bad = false;
  try {
    const folder = DriveApp.getFolderById(f);
    folderName = folder.getName().replace(/^\d+\s*/, '');
    const it = folder.searchFiles("title contains '" + NOTES_NAME + "' and mimeType = 'application/pdf' and trashed = false");
    if (it.hasNext()) fileUrl = it.next().getUrl();
  } catch (err) { bad = true; }

  const t = HtmlService.createTemplate(PAGE_);
  t.fileUrl = fileUrl;
  t.folderUrl = f ? 'https://drive.google.com/drive/folders/' + f : '';
  t.folderName = folderName;
  t.bad = bad;
  t.appUrl = APP_URL;
  return t.evaluate()
    .setTitle(fileUrl ? 'פותח שיחה עם הערות…' : 'שיחה עם הערות')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}

const PAGE_ = `<!DOCTYPE html><html lang="he" dir="rtl"><head><base target="_top">
<style>
body{margin:0;font:17px/1.55 Assistant,"Segoe UI",Arial,sans-serif;background:#eef2ec;color:#10241a;display:grid;place-items:center;min-height:100vh;padding:20px;box-sizing:border-box}
.c{background:#fbfcf9;border:2px solid #d5e0d2;border-radius:20px;padding:28px 24px;max-width:440px;width:100%;box-shadow:0 8px 24px #0b18101f;text-align:center}
h1{font-size:22px;margin:10px 0 6px}p{margin:0 0 18px;color:#5b6f61}
.i{width:56px;height:56px;border-radius:16px;display:grid;place-items:center;margin:0 auto;font-size:28px}
a.b{display:block;text-decoration:none;font-weight:700;border-radius:999px;padding:12px 18px;margin-top:10px;border:2px solid #1f4d36}
a.p{background:#1f4d36;color:#fff}a.g{color:#1f4d36;background:#fff}
</style></head><body><div class="c">
<? if (fileUrl) { ?>
  <div class="i" style="background:rgba(31,77,54,.11)">📄</div>
  <h1>פותח את השיחה עם ההערות…</h1>
  <p><?= folderName ?></p>
  <a class="b p" href="<?= fileUrl ?>">פתיחת הקובץ</a>
  <script>setTimeout(function(){try{window.top.location.href=<?!= JSON.stringify(fileUrl) ?>}catch(e){}},150)</script>
<? } else if (bad) { ?>
  <div class="i" style="background:rgba(156,74,44,.13)">⚠️</div>
  <h1>התיקייה לא נמצאה</h1>
  <p>ייתכן שהיא נמחקה או הועברה.</p>
  <a class="b g" href="<?= appUrl ?>">חזרה לאפליקציה</a>
<? } else { ?>
  <div class="i" style="background:rgba(176,125,36,.14)">⏳</div>
  <h1>העבודה לא הושלמה עדיין</h1>
  <p>לא נמצא קובץ של שיחה עם הערות<br><b><?= folderName ?></b></p>
  <a class="b p" href="<?= folderUrl ?>">פתיחת התיקייה להעלאת הקובץ</a>
  <a class="b g" href="<?= appUrl ?>">חזרה לאפליקציה</a>
<? } ?>
</div></body></html>`;
