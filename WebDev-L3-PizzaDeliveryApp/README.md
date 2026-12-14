# Oasis Pizza — Full-Stack Pizza Delivery & Inventory App

Full-stack pizza ordering, custom pizza builder, live order tracking, and kitchen inventory management platform built with Node.js, Express, React, Socket.IO, and Razorpay (test mode).

**Intern:** Maisha Ahmed  
**Track:** Web Development & Designing (Level 3 · Task 1)  
**Repository:** [Incognito180/OIBSIP](https://github.com/Incognito180/OIBSIP)

---

## Features

### Customer Storefront
- **Authentication & Verification:** User registration with email verification, JWT-based login, and forgot/reset password flow.
- **Signature Menu:** Browse vegetarian and non-vegetarian pizzas with category filters.
- **4-Step Custom Pizza Builder:**
  1. Choose a base (5 options: Thin Crust, Hand Tossed, Cheese Burst, Pan Crust, Gluten-Free Crust)
  2. Choose a sauce (5 options: Classic Marinara, Spicy Peri-Peri, Creamy Alfredo, Tangy BBQ, Pesto Basilico)
  3. Choose a cheese (Fresh Mozzarella, Sharp Cheddar, Creamy Ricotta, Aged Parmesan, Vegan Cashew Cheese)
  4. Choose vegetables (multi-select)
  - Includes a live pizza preview canvas and dynamic price calculation.
- **Light & Dark Mode:** Theme switcher in the navbar persisted in `localStorage`.
- **Checkout & Razorpay (Test Mode):** Order summary with 5% GST, delivery fee calculation (free over ₹500), and Razorpay test payment verification.
- **Live Order Tracking:** Real-time status updates (`Order Received` → `In Kitchen` → `Sent to Delivery` → `Delivered`) via Socket.IO.

### Admin Portal (`/#admin`)
- **Separate Admin Login:** Role-protected login route (`/api/auth/admin-login`).
- **Inventory Dashboard:** View stock for all bases, sauces, cheeses, and vegetables, plus manual restock controls.
- **Automatic Stock Deduction:** Ingredient stock decrements automatically whenever an order payment is confirmed.
- **Automated Low-Stock Alerts:** Scheduled `node-cron` job checks inventory against thresholds (< 20 units) and sends email alerts via `nodemailer`.
- **Order Management:** Update order status in real time and sync changes directly to the customer tracking view.
- **Email Log Viewer:** Inspect dispatched verification, password reset, and low-stock alert emails locally.

---

## Tech Stack

- **Frontend:** React 18, HTML5, CSS3 (Custom Properties for Light/Dark themes), Socket.IO Client
- **Backend:** Node.js, Express.js, Socket.IO, `node-cron`, `nodemailer`, `bcryptjs`, `jsonwebtoken`
- **Database:** MongoDB (via Mongoose) with an automatic local JSON store fallback (`data/db.json`) when MongoDB is not running
- **Payments:** Razorpay Node SDK (Test Mode)

---

## Setup & Running Locally

### Prerequisites
- Node.js v18+
- npm v9+
- MongoDB (optional — if `MONGODB_URI` is left blank in `.env`, the app uses `data/db.json` automatically)

### Installation

```bash
cd OIBSIP/WebDev-L3-PizzaDeliveryApp
npm install
```

### Seed Initial Data

```bash
npm run seed
```

### Run Tests

```bash
npm test
```

### Start the Server

```bash
npm start
```

- **Storefront:** `http://localhost:5050`
- **Admin Portal:** `http://localhost:5050/#admin`

---

## Demo Credentials

| Role | Email | Password |
|---|---|---|
| Admin | `admin@oasis.pizza` | `Admin@12345` |
| Customer | `john@example.com` | `Password@123` |

---

## API Endpoints

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Register a new user and send verification email |
| `POST` | `/api/auth/verify-email` | Public | Verify user email token |
| `POST` | `/api/auth/login` | Public | User login (returns JWT) |
| `POST` | `/api/auth/admin-login` | Admin | Admin login (returns JWT) |
| `POST` | `/api/auth/forgot-password` | Public | Request password reset token |
| `POST` | `/api/auth/reset-password` | Public | Reset password with token |
| `GET` | `/api/pizzas` | Public | List signature pizzas |
| `GET` | `/api/pizzas/builder-options` | Public | List bases, sauces, cheeses, and veggies |
| `GET` | `/api/inventory` | Public | List inventory items |
| `PUT` | `/api/inventory/:id` | Admin | Update item stock or threshold |
| `POST` | `/api/inventory/check-stock` | Admin | Trigger low-stock check manually |
| `POST` | `/api/orders` | User | Create a new order |
| `GET` | `/api/orders/my-orders` | User | List current user's orders |
| `GET` | `/api/orders/:id` | User/Admin | Get order details |
| `GET` | `/api/orders` | Admin | List all orders |
| `PUT` | `/api/orders/:id/status` | Admin | Update order status |
| `POST` | `/api/payment/create-order` | User | Create Razorpay test order |
| `POST` | `/api/payment/verify-payment` | User | Verify payment & decrement inventory |
| `GET` | `/api/auth/email-logs` | Public | View sent emails in test mode |

---

## Project Structure

```text
WebDev-L3-PizzaDeliveryApp/
├── package.json
├── .env.example
├── data/
│   └── db.json
├── public/
│   ├── index.html
│   ├── css/styles.css
│   └── js/app.js
├── server/
│   ├── server.js
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── scripts/seed.js
│   └── services/
└── tests/
    └── api.test.js
```
