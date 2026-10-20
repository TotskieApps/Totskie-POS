from flask import Flask, render_template, jsonify
import sqlite3

app = Flask(__name__)
DB_PATH = "pos_database.db"

def init_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    cursor.execute("DROP TABLE IF EXISTS products")
    cursor.execute("DROP TABLE IF EXISTS categories")
    cursor.execute("CREATE TABLE categories (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL)")
    cursor.execute("CREATE TABLE products (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, price REAL NOT NULL, category_id INTEGER, image TEXT)")
    cursor.execute("INSERT INTO categories (id, name) VALUES (1, 'Food')")
    cursor.execute("INSERT INTO categories (id, name) VALUES (2, 'Drinks')")
    cursor.execute("INSERT INTO categories (id, name) VALUES (3, 'Snacks')")
    cursor.execute("INSERT INTO products (name, price, category_id, image) VALUES ('Burger Special', 150.0, 1, 'burger.png')")
    cursor.execute("INSERT INTO products (name, price, category_id, image) VALUES ('Fried Chicken', 120.0, 1, 'chicken.png')")
    cursor.execute("INSERT INTO products (name, price, category_id, image) VALUES ('Iced Tea', 50.0, 2, 'tea.png')")
    cursor.execute("INSERT INTO products (name, price, category_id, image) VALUES ('French Fries', 75.0, 3, 'fries.png')")
    conn.commit()
    conn.close()

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/categories", methods=["GET"])
def get_categories():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    categories = conn.execute("SELECT * FROM categories").fetchall()
    conn.close()
    return jsonify([dict(c) for c in categories])

@app.route("/api/products", methods=["GET"])
def get_products():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    products = conn.execute("SELECT * FROM products").fetchall()
    conn.close()
    return jsonify([dict(p) for p in products])

if __name__ == "__main__":
    init_db()
    app.run(host="0.0.0.0", port=8080, debug=True)
