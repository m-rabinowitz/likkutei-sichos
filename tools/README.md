# כלים

- `docx2reader.py` — ממיר קובץ Word של "שיחה עם הערות" לקובץ טקסט אינטראקטיבי לאפליקציה:
  `python3 tools/docx2reader.py input.docx texts/<מזהה-תיקיית-השיחה>.json`
- `texts/index.json` — רשימת השיחות שיש להן טקסט: מזהה תיקיית השיחה ← `title`, `docx` (מזהה קובץ ה-Word ב-Drive), `modified` (זמן השינוי של קובץ ה-Word שהומר).
- `folders.json` — מיפוי שיחה (`"<כרך-מ-0>|<קטע>.<מספר>"`) למזהה התיקייה שלה ב-Drive.
- `structure.json` — שמות הכרכים והשיחות, באותו סדר.
