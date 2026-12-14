# Oasis Pizza — Delivery & Inventory Platform

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-18+-339933.svg)](https://nodejs.org/)
[![MongoDB](https://img.shields.io/badge/MongoDB-optional-47A248.svg)](https://www.mongodb.com/)

Oasis Pizza is a full-stack pizza ordering and kitchen-management application. Customers can browse the menu, build custom pizzas, place and track orders, while administrators manage inventory and update order status in real time.

## Features

- Interactive signature pizza menu and 4-step custom pizza builder
- Shopping cart, GST calculation, and delivery fee calculation
- User registration, email verification, login, and password reset
- Razorpay test checkout and server-side payment verification
- Live order status updates with Socket.IO
- Admin inventory management and manual restocking
- Automatic stock deduction after successful payment
- Low-stock monitoring with scheduled email alerts
- Persistent local JSON database fallback for portable development
- Optional MongoDB persistence
- Light and dark themes

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 via CDN, JSX with Babel Standalone, HTML5, CSS3 |
| Backend | Node.js, Express 5 |
| Database | MongoDB with Mongoose or persistent JSON fallback |
| Real-time | Socket.IO |
| Authentication | bcryptjs, JSON Web Tokens |
| Payments | Razorpay Checkout and server SDK |
| Email | Nodemailer with Ethereal test email support |
| Scheduling | node-cron |

## Repository Layout

```text
.
└── WebDev-L3-PizzaDeliveryApp/
    ├── public/
    │   ├── index.html
    │   ├── css/
    │   └── js/
    ├── server/
    │   ├── config/
    │   ├── controllers/
    │   ├── middleware/
    │   ├── models/
    │   ├── routes/
    │   ├── scripts/
    │   └── services/
    ├── tests/
    ├── data/
    ├── .env.example
    └── package.json
```

## Getting Started

### Prerequisites

- Node.js 18 or newer
- npm
- MongoDB is optional

### Installation

```bash
git clone https://github.com/maisha0055/Pizza_Delivery_and_Inventory_App.git
cd Pizza_Delivery_and_Inventory_App/WebDev-L3-PizzaDeliveryApp
npm install
```

### Environment Configuration

Create a local environment file:

```bash
cp .env.example .env
```

For MongoDB, set `MONGODB_URI`. If it is omitted or unavailable, the application automatically uses `data/db.json`.

Review [`.env.example`](WebDev-L3-PizzaDeliveryApp/.env.example) for the available settings, including JWT, Razorpay, SMTP, admin credentials, and stock threshold values.

For real payments and email delivery, replace the example credentials with your own Razorpay and SMTP credentials. Keep `.env` private and never commit secrets.

### Seed the Database

The server seeds the application automatically when inventory is empty. To seed manually:

```bash
npm run seed
```

### Run the Application

```bash
npm start
```

Open:

- **Storefront:** http://localhost:5050
- **Admin dashboard:** http://localhost:5050/#admin
- **Health check:** http://localhost:5050/api/health

## Demo Accounts

| Role | Email | Password |
|---|---|---|
| Admin | `admin@oasis.pizza` | `Admin@12345` |
| Customer | `john@example.com` | `Password@123` |

Demo credentials can be changed in `.env` or with the seed script.

## Testing

Run the integration test suite:

```bash
npm test
```

The suite checks seeded accounts, builder inventory, signature pizzas, stock deduction, low-stock alerts, and order status transitions.

## Core API Routes

| Area | Routes |
|---|---|
| Authentication | `/api/auth/register`, `/api/auth/login`, `/api/auth/admin-login`, `/api/auth/forgot-password`, `/api/auth/reset-password` |
| Pizzas | `/api/pizzas`, `/api/pizzas/builder-options` |
| Orders | `/api/orders`, `/api/orders/my-orders`, `/api/orders/:id/status` |
| Inventory | `/api/inventory`, `/api/inventory/:id`, `/api/inventory/check-stock` |
| Payments | `/api/payment/create-order`, `/api/payment/verify-payment` |
| System | `/api/health` |

## Admin Operations

The admin dashboard supports order monitoring, status updates, inventory restocking, email logs, and stock threshold checks.

Orders move through:

`Order Received → In Kitchen → Sent to Delivery → Delivered`

Socket.IO synchronizes status and inventory changes across connected customer and admin sessions.

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.
