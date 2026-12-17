# Totskie POS

Point-of-sale and inventory system for small restaurants and stores in the Philippines. It runs on a phone or tablet, with cashier/admin/kitchen roles, GCash reference tracking and a kitchen display.

## Screenshots (live POS)

<p>
<img src="docs/pos-main.png" width="200">
<img src="docs/pos-cash.png" width="200">
<img src="docs/pos-gcash-receipt.png" width="200">
<img src="docs/pos-sales-history.png" width="200">
</p>

Main screen, cash payment, GCash receipt with reference number, sales history.

## Two parts in this repo

**1. Live POS (root folder)** - the app used by real stores.
Python, Flask, SQLite, vanilla JavaScript. Run: `python app.py` (port 8080).

**2. pos-api/ (PostgreSQL back end demo)** - multi-branch REST API.
Python, Flask, PostgreSQL (pg8000). Every table has a `branch_id`, so one database can serve many branches.

## pos-api: Quick Start

    createdb pos
    psql -d pos -f pos-api/schema.sql
    pip install -r requirements.txt
    export DATABASE_URL="postgresql://USER@localhost:5432/pos"
    cd pos-api
    python seed.py
    python app.py

The API runs on http://127.0.0.1:5001. See `.env.example` for the variable names.

## Endpoints

    GET  /products?branch_id=1
    GET  /inventory?branch_id=1
    POST /sales

Example sale:

    curl -X POST -H "Content-Type: application/json" \
      -d '{"branch_id":1,"payment_method":"gcash","payment_ref":"GC1001","items":[{"product_id":1,"qty":2}]}' \
      http://127.0.0.1:5001/sales

Rules enforced by the API and the database:
- A sale and its stock change are saved in one transaction. If one item fails, nothing is saved.
- Stock cannot go below 0 (the API returns 409).
- A GCash sale must have a `payment_ref`. Cash sales do not need one.
- Every stock change is written to `stock_logs`.

## Database tables

branches, users, products, sales, sale_items, stock_logs (see `pos-api/schema.sql`).

## Honest notes

- The live POS uses SQLite. `pos-api/` is the PostgreSQL version of the back end, built to show multi-branch design.
- The API has no login yet (planned).
- GCash payments are recorded by reference number only. Payment gateway integration (for example PayMongo test mode) is a planned next step.

## Author

Edison Paracuelles - Palompon, Philippines
