#!/data/data/com.termux/files/usr/bin/bash
# Totskie POS daily backup. Never blocks startup.
python3 - <<'PY' || echo "Backup failed (continuing)"
import sqlite3, os, re, shutil, datetime
db = os.path.expanduser("~/Totskie_POS/pos_database.db")
root = os.path.expanduser("~/storage/documents/Totskie_backups")
pat = re.compile(r"^\d{4}-\d{2}-\d{2}$")
if not os.path.isfile(db): raise SystemExit("DB not found")
if not os.path.isdir(root): raise SystemExit("Backup folder missing")
day = datetime.date.today().isoformat()
d = os.path.join(root, day)
os.makedirs(d, exist_ok=True)
tmp = os.path.join(d, "pos_database.db.tmp")
if os.path.exists(tmp): os.remove(tmp)
src = sqlite3.connect("file:" + db + "?mode=ro", uri=True)
dst = sqlite3.connect(tmp)
src.backup(dst); dst.close(); src.close()
os.replace(tmp, os.path.join(d, "pos_database.db"))
dirs = sorted(f for f in os.listdir(root) if pat.match(f) and os.path.isdir(os.path.join(root, f)))
for old in dirs[:-14]:
    shutil.rmtree(os.path.join(root, old))
print("Backup OK:", day)
PY
exit 0
