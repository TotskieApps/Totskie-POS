import db
from werkzeug.security import generate_password_hash as gph

PRODUCTS = [
 ("P001","Burger","Food",85,45,30),
 ("P002","Fries","Food",50,20,40),
 ("P003","Chicken Meal","Food",120,70,25),
 ("P004","Iced Tea","Drinks",35,12,50),
 ("P005","Coke","Drinks",30,18,48),
 ("P006","Bottled Water","Drinks",20,8,60),
 ("P007","Rice","Food",15,6,80),
 ("P008","Halo-Halo","Dessert",75,35,3),
]
SALES = [
 ("cash", None, [("P001",2),("P004",1)]),
 ("gcash", "GC1001", [("P003",1),("P005",2)]),
 ("cash", None, [("P002",3),("P006",2)]),
]
c = db.connect(); k = c.cursor()
k.execute("select count(*) from branches")
if k.fetchone()[0]:
    raise SystemExit("Already seeded, STOP")
branches = []
for n, a in [("Main Branch", "Palompon, Leyte"), ("Second Branch", "Sample address")]:
    k.execute("insert into branches(name,address) values (%s,%s) returning id", (n, a))
    branches.append(k.fetchone()[0])
users = {}
for b in branches:
    for n, r, pin in [("Admin", "admin", "1234"), ("Cashier", "cashier", "0000")]:
        k.execute("insert into users(branch_id,name,role,pin_hash) values (%s,%s,%s,%s) returning id", (b, n, r, gph(pin)))
        users[(b, r)] = k.fetchone()[0]
pid = {}
for i, b in enumerate(branches):
    for sku, n, cat, price, cost, stock in PRODUCTS:
        st = stock if i == 0 else stock // 2
        k.execute("insert into products(branch_id,sku,name,category,price,cost,stock) values (%s,%s,%s,%s,%s,%s,%s) returning id", (b, sku, n, cat, price, cost, st))
        p = k.fetchone()[0]
        pid[(b, sku)] = (p, n, price, cost)
        k.execute("insert into stock_logs(branch_id,product_id,change,reason,user_id) values (%s,%s,%s,'restock',%s)", (b, p, st, users[(b, "admin")]))
b = branches[0]
for method, ref, items in SALES:
    total = sum(pid[(b, s)][2] * q for s, q in items)
    k.execute("insert into sales(branch_id,user_id,total,payment_method,payment_ref) values (%s,%s,%s,%s,%s) returning id", (b, users[(b, "cashier")], total, method, ref))
    sid = k.fetchone()[0]
    for s, q in items:
        p, n, price, cost = pid[(b, s)]
        k.execute("insert into sale_items(sale_id,product_id,name,qty,unit_price,unit_cost) values (%s,%s,%s,%s,%s,%s)", (sid, p, n, q, price, cost))
        k.execute("update products set stock = stock - %s where id = %s", (q, p))
        k.execute("insert into stock_logs(branch_id,product_id,change,reason,sale_id,user_id) values (%s,%s,%s,'sale',%s,%s)", (b, p, -q, sid, users[(b, "cashier")]))
c.commit()
for t in ["branches", "users", "products", "sales", "sale_items", "stock_logs"]:
    k.execute("select count(*) from " + t)
    print(t, k.fetchone()[0])
