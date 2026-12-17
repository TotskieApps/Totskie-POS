import os
from flask import Flask, jsonify, request
import db

app = Flask(__name__)

def rows(k):
    cols = [d[0] for d in k.description]
    out = []
    for r in k.fetchall():
        row = {}
        for c, v in zip(cols, r):
            if hasattr(v, "as_tuple"):
                v = float(v)
            elif hasattr(v, "isoformat"):
                v = v.isoformat()
            row[c] = v
        out.append(row)
    return out

def need_branch():
    b = request.args.get("branch_id", type=int)
    if not b:
        return None, (jsonify(error="branch_id required"), 400)
    return b, None

@app.get("/products")
def products():
    b, err = need_branch()
    if err:
        return err
    c = db.connect()
    try:
        k = c.cursor()
        k.execute("select id,sku,name,category,price,stock from products where branch_id=%s and active order by id", (b,))
        return jsonify(rows(k))
    finally:
        c.close()

@app.get("/inventory")
def inventory():
    b, err = need_branch()
    if err:
        return err
    c = db.connect()
    try:
        k = c.cursor()
        k.execute("select id,sku,name,stock,low_stock_level,(stock<=low_stock_level) as low_stock,round(stock*cost,2) as stock_value from products where branch_id=%s and active order by stock,id", (b,))
        return jsonify(rows(k))
    finally:
        c.close()

@app.post("/sales")
def sales():
    d = request.get_json(silent=True) or {}
    b, items = d.get("branch_id"), d.get("items")
    m, ref = d.get("payment_method"), d.get("payment_ref")
    if not isinstance(b, int) or not isinstance(items, list) or not items:
        return jsonify(error="branch_id and items required"), 400
    if m not in ("cash", "gcash"):
        return jsonify(error="payment_method must be cash or gcash"), 400
    if m == "gcash" and not ref:
        return jsonify(error="gcash needs payment_ref"), 400
    for it in items:
        if not (isinstance(it, dict) and isinstance(it.get("product_id"), int)
                and isinstance(it.get("qty"), int) and it["qty"] > 0):
            return jsonify(error="each item needs product_id and qty > 0"), 400
    c = db.connect()
    try:
        k = c.cursor()
        k.execute("insert into sales(branch_id,user_id,total,payment_method,payment_ref) values (%s,%s,0,%s,%s) returning id",
                  (b, d.get("user_id"), m, ref))
        sid = k.fetchone()[0]
        total = 0
        for it in items:
            p, q = it["product_id"], it["qty"]
            k.execute("update products set stock = stock - %s where id=%s and branch_id=%s and active and stock >= %s returning name,price,cost",
                      (q, p, b, q))
            r = k.fetchone()
            if not r:
                raise ValueError("product %s not found or not enough stock" % p)
            name, price, cost = r
            k.execute("insert into sale_items(sale_id,product_id,name,qty,unit_price,unit_cost) values (%s,%s,%s,%s,%s,%s)",
                      (sid, p, name, q, price, cost))
            k.execute("insert into stock_logs(branch_id,product_id,change,reason,sale_id,user_id) values (%s,%s,%s,'sale',%s,%s)",
                      (b, p, -q, sid, d.get("user_id")))
            total += price * q
        k.execute("update sales set total=%s where id=%s", (total, sid))
        c.commit()
        return jsonify(sale_id=sid, total=float(total)), 201
    except ValueError as e:
        c.rollback()
        return jsonify(error=str(e)), 409
    except Exception:
        c.rollback()
        return jsonify(error="server error"), 500
    finally:
        c.close()

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=int(os.environ.get("PORT", 5001)))
