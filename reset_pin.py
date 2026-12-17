import sqlite3, re, os, shutil, getpass
from werkzeug.security import generate_password_hash, check_password_hash

DB = "pos_database.db"
HASH_METHOD = "pbkdf2:sha256:100000"

assert os.path.exists(DB), "Run this inside ~/Totskie_POS (pos_database.db not found)"
conn = sqlite3.connect(DB)
users = conn.execute("SELECT id, name, role, pin_hash FROM users ORDER BY id").fetchall()
assert users, "No users yet. Open the POS in the browser to do first-time setup."
print("Users:")
for u in users:
    print("  %d  %s  (%s)" % (u[0], u[1], u[2]))
try:
    uid = int(input("User id to reset: ").strip())
except ValueError:
    raise SystemExit("Not a number. Nothing changed.")
if uid not in [u[0] for u in users]:
    raise SystemExit("No such id. Nothing changed.")
p1 = getpass.getpass("New PIN (4-6 digits): ")
p2 = getpass.getpass("Repeat PIN: ")
if p1 != p2:
    raise SystemExit("PINs do not match. Nothing changed.")
if not re.fullmatch(r"[0-9]{4,6}", p1):
    raise SystemExit("PIN must be 4-6 digits. Nothing changed.")
for u in users:
    if u[0] != uid and check_password_hash(u[3], p1):
        raise SystemExit("That PIN is already used by another user. Nothing changed.")
os.makedirs("backup", exist_ok=True)
shutil.copy(DB, "backup/pos_database.db.pre_pinreset")
conn.execute("UPDATE users SET pin_hash=? WHERE id=?", (generate_password_hash(p1, method=HASH_METHOD), uid))
conn.commit()
conn.close()
print("PIN updated for user %d. Backup: backup/pos_database.db.pre_pinreset" % uid)
