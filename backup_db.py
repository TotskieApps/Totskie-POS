import sqlite3, os, sys, glob, datetime
SRC = os.path.expanduser("~/Totskie_POS/pos_database.db")
DST = os.path.expanduser("~/storage/downloads/Totskie_backups")
KEEP = 14
if not os.path.isfile(SRC):
    sys.exit("source db not found: " + SRC)
os.makedirs(DST, exist_ok=True)
stamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
out = os.path.join(DST, "pos_database_" + stamp + ".db")
s = sqlite3.connect(SRC)
d = sqlite3.connect(out)
s.backup(d)
d.close()
s.close()
c = sqlite3.connect(out)
res = c.execute("PRAGMA integrity_check").fetchone()[0]
c.close()
if res != "ok":
    sys.exit("integrity check FAILED: " + res)
print("backup ok:", out)
files = sorted(glob.glob(os.path.join(DST, "pos_database_*.db")))
for f in files[:-KEEP]:
    os.remove(f)
    print("pruned:", f)
