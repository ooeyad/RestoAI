# RestoAI Backend

REST API powering the RestoAI mobile app — restaurants, menus, recipes, store/inventory, vendors, customers, tables, orders, bills, and payments.

Built with **Node.js + Express + TypeScript + Prisma + PostgreSQL**.

## Quick start

```bash
# 1. Start Postgres (requires Docker Desktop)
docker compose up -d
# Postgres now listening on localhost:5432
# DB: restoai, user: postgres, password: postgres

# 2. Install deps
npm install

# 3. Configure env (defaults already work with the compose file)
cp .env.example .env

# 4. Generate Prisma client + create DB
npm run prisma:generate
npm run prisma:migrate -- --name init

# 5. Seed sample data
npm run seed

# 6. Run dev server
npm run dev
# → http://localhost:4000/api/v1
```

### Database lifecycle

```bash
docker compose up -d        # start Postgres
docker compose ps           # check status
docker compose logs -f      # tail logs
docker compose stop         # pause (data persists)
docker compose down         # stop + remove container (data persists in volume)
docker compose down -v      # nuke everything including data
```

Open `http://localhost:4000` for service info, `http://localhost:4000/health` for a health check, and `http://localhost:4000/api/v1` for the endpoint index.

## Project structure

```
backend/
├── prisma/
│   ├── schema.prisma          # All models / enums / relations
│   └── seed.ts                # Sample restaurant, menu, recipes, etc.
├── src/
│   ├── server.ts              # Boot + graceful shutdown
│   ├── app.ts                 # Express app + middleware
│   ├── config/
│   │   ├── env.ts             # Typed env loader
│   │   └── prisma.ts          # PrismaClient singleton
│   ├── middleware/
│   │   ├── errorHandler.ts    # Zod / Prisma / HttpError → JSON errors
│   │   ├── asyncHandler.ts    # Promise-aware route wrapper
│   │   └── validate.ts        # Zod request validator
│   ├── validators/
│   │   └── schemas.ts         # All Zod request schemas
│   ├── controllers/
│   │   ├── crudFactory.ts     # Generic list/get/create/update/delete
│   │   ├── orderController.ts # Order pricing + table state
│   │   └── billController.ts  # Bill + Payment lifecycle
│   └── routes/
│       └── index.ts           # Mounts every entity under /api/v1
├── package.json
├── tsconfig.json
└── .env.example
```

## Endpoints (v1)

All entities below support the same CRUD shape unless noted:

| Verb   | Path                               | Notes                                              |
| ------ | ---------------------------------- | -------------------------------------------------- |
| GET    | `/api/v1/{resource}`               | `?page=&pageSize=&q=&<filterField>=`               |
| GET    | `/api/v1/{resource}/:id`           | Single item with relations included                |
| POST   | `/api/v1/{resource}`               | Validated by Zod                                   |
| PATCH  | `/api/v1/{resource}/:id`           | Partial update                                     |
| DELETE | `/api/v1/{resource}/:id`           | Returns 204                                        |

Resources: `restaurants`, `users`, `customers`, `tables`, `vendors`, `ingredients`, `stock-movements`, `recipes`, `menu-categories`, `menu-items`, `orders`, `bills`.

### Specialized

- **POST** `/api/v1/orders` — auto-prices items from menu, computes subtotal/tax/service fee/total, marks the table OCCUPIED.
- **PATCH** `/api/v1/orders/:id` — when status moves to `COMPLETED`/`CANCELLED`, frees the table.
- **POST** `/api/v1/bills` — creates a bill from an existing order; rejects if a bill already exists.
- **POST** `/api/v1/bills/:id/payments` — records a payment, updates `amountPaid`/`balanceDue`/`status` atomically.
- **GET**  `/api/v1/bills/:id/payments` — list payments for a bill.

## Entity model summary

- **Restaurant** — multi-tenant root. Holds tax/service rates, currency, timezone.
- **User** — staff (OWNER, MANAGER, CHEF, WAITER, CASHIER) or CUSTOMER.
- **Customer** — guest profile with loyalty points.
- **Table** — physical table with capacity, location, status (AVAILABLE/OCCUPIED/...), and a QR code field for self-ordering.
- **Vendor** — supplier of ingredients.
- **Ingredient** — store/inventory item with unit, cost, stock level, reorder threshold.
- **StockMovement** — audit trail (PURCHASE/USAGE/ADJUSTMENT/WASTE/RETURN).
- **Recipe** + **RecipeIngredient** — instructions plus quantity-of-each-ingredient.
- **MenuCategory** — grouping (Pizzas, Drinks, ...).
- **MenuItem** + **MenuItemModifier** — sellable item, optional link to a Recipe, optional modifiers (Size, Extras).
- **Order** + **OrderItem** — customer's order with type (DINE_IN/TAKEAWAY/DELIVERY), status flow, and computed totals.
- **Bill** + **Payment** — financial side, supports partial payments and tips.

## Scripts

```bash
npm run dev              # ts-node-dev hot reload
npm run build            # compile to dist/
npm start                # run compiled server
npm run prisma:generate  # regenerate Prisma client after schema changes
npm run prisma:migrate   # create + apply a migration
npm run prisma:studio    # browse the DB
npm run seed             # populate sample data
```

## Next steps

- JWT auth middleware + login endpoints
- Role-based authorization on routes
- AI Agent endpoints (recommendations, smart ordering, voice-to-order)
- WebSocket layer for live order/table updates
- Image upload (S3 / local)
- Reports (sales, inventory variance, top items)
