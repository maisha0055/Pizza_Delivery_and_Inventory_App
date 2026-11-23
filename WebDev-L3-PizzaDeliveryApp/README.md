# 🍕 Oasis Pizza — Full-Stack Pizza Delivery & Inventory Automation Platform

> **OASIS INFOBYTE SIP (Internship Program)**  
> **Intern Name:** Maisha Ahmed  
> **Domain Track:** Web Development & Designing  
> **Level / Task:** Level 3 · Task 1  
> **Repository Name:** `OIBSIP`  
> **Project Directory:** `OIBSIP/WebDev-L3-PizzaDeliveryApp/`  
> **Task Submission ID:** `MaishaAhmed_Task1`

---

## 📌 Executive Summary

**Oasis Pizza** is a production-grade, full-stack web application designed for artisanal pizza ordering, interactive custom pizza crafting, real-time live delivery tracking, and administrative inventory management with automated stock notification workflows.

Built to fulfill **Level 3 (Task 1)** of the Oasis Infobyte Web Development & Designing track, the platform bridges seamless customer ordering with automated kitchen operations, dual-role JWT authentication, Razorpay test payment integration, WebSocket-driven live order tracking, and background `node-cron` threshold monitors.

---

## 🌟 Key Features & Requirements Checklist

### 👤 User Side
- [x] **User Registration & Email Verification:** Secure registration with salted bcrypt hashing and simulated email verification workflow.
- [x] **JWT Authentication & Session Control:** Token-based authorization with automatic session persistence in `localStorage`.
- [x] **Forgot Password Flow:** Email reset link generation and secure tokenized password reset interface.
- [x] **Artisan Pizza Showcase:** Responsive catalogue displaying signature pizzas with dietary indicators (Veg/Non-Veg), ingredient pills, and live pricing.
- [x] **Interactive 4-Step Custom Pizza Builder:**
  - **Step 1:** Choose a pizza base (5 options: *Thin Crust, Hand Tossed, Cheese Burst, Pan Crust, Gluten-Free Crust*).
  - **Step 2:** Choose a sauce (5 options: *Classic Marinara, Spicy Peri-Peri, Creamy Alfredo, Tangy BBQ, Pesto Basilico*).
  - **Step 3:** Choose a cheese (*Fresh Mozzarella, Sharp Cheddar, Creamy Ricotta, Aged Parmesan, Vegan Cashew Cheese*).
  - **Step 4:** Choose vegetables (*Multiple select: Bell Peppers, Red Onions, Black Olives, Button Mushrooms, Pickled Jalapeños, Sweet Corn, Sundried Tomatoes, Baby Spinach*).
  - **Live Visual Pizza Canvas:** Dynamic real-time graphic representation displaying crust styling, sauce hue changes, cheese melt, and topping sprites as selections change.
  - **Dynamic Price Engine:** Live price tally calculating exact ingredient contributions.
- [x] **Order Summary & Financial Breakdown:** Itemized billing showing items subtotal, 5% GST, conditional delivery fees (Free on orders > ₹500), and delivery address collection.
- [x] **Razorpay Payment Integration (Test Mode):** Order generation, checkout modal with Razorpay test sandbox integration, and 1-click test payment confirmation.
- [x] **Real-Time Live Order Tracking:** 4-stage visual timeline stepper (*Order Received → In Kitchen → Sent to Delivery → Delivered*) updated live via WebSockets.

### 🛡️ Admin Side
- [x] **Dedicated Admin Portal:** Independent login interface restricted to users with `admin` role (not accessible from general user registration).
- [x] **Real-Time Inventory Dashboard:** Complete stock ledger of pizza bases, sauces, cheeses, and vegetables with threshold health bars.
- [x] **Automatic Stock Decrementing:** Atomic stock reduction for every base, sauce, cheese, and veggie immediately upon order confirmation.
- [x] **Manual Stock Restocking:** Quick adjustment buttons (`-5`, `+10`, custom value) with real-time WebSocket broadcast to all active clients.
- [x] **Automated Stock Notifications (node-cron + Nodemailer):** Scheduled background cron worker checking inventory levels against configurable thresholds (< 20 units) and dispatching alert emails.
- [x] **Order Management Dispatch Panel:** Real-time table of incoming orders with status transition controls broadcasting live updates to customer tracking screens.
- [x] **Integrated Email Notification Log:** In-app inspection viewer to preview dispatched transactional and alert emails without requiring third-party mail clients.

---

## 🏗️ Architecture & Workflows

### 1. High-Level System Architecture

```mermaid
flowchart TD
    subgraph Client["React 18 Single-Page Application"]
        UI[User & Admin UI]
        Builder[4-Step Pizza Canvas]
        SocketClient[Socket.IO Client]
        RzpClient[Razorpay Test Gateway]
    end

    subgraph Server["Node.js + Express.js Backend"]
        API[REST API Gateway]
        AuthMid[JWT Auth Middleware]
        SocketServer[Socket.IO Server]
        CronWorker[Node-Cron Monitor]
        Mailer[Nodemailer Service]
    end

    subgraph Data["Database Layer"]
        DB[(MongoDB / Portable JSON Store)]
    end

    UI -->|HTTP / REST| API
    API --> AuthMid
    AuthMid --> DB
    SocketClient <-->|Bidirectional Events| SocketServer
    CronWorker -->|Periodic Inventory Check| DB
    CronWorker -->|Trigger Alert| Mailer
    RzpClient -->|Payment Verification| API
    API -->|Auto-Decrement Stock| DB
    SocketServer -->|Broadcast Status & Stock| UI
```

### 2. Order Lifecycle & Auto-Decrement State Flow

```mermaid
sequenceDiagram
    autonumber
    actor Customer as Customer (User)
    participant Client as React App
    participant Server as Express Server
    participant DB as Database / Inventory
    participant Admin as Admin Panel
    participant Cron as node-cron / Mailer

    Customer->>Client: Customizes Pizza (Base, Sauce, Cheese, Veggies)
    Client->>Server: POST /api/orders (Create Order)
    Server->>DB: Save Order (Status: Pending)
    Client->>Server: POST /api/payment/create-order
    Server-->>Client: Returns Razorpay Order ID
    Customer->>Client: Confirms Razorpay Test Payment
    Client->>Server: POST /api/payment/verify-payment
    Server->>DB: Set Order Status = 'Order Received', Payment = 'paid'
    Server->>DB: Decrement Stock for all ingredients
    Server->>Admin: Broadcast newOrderReceived & inventoryUpdated (Socket.IO)
    Server->>Client: Broadcast orderStatusChanged (Socket.IO)
    Note over Server,Cron: If stock <= threshold (20), alert email dispatched
    Admin->>Server: PUT /api/orders/:id/status (In Kitchen / Out for Delivery)
    Server->>Client: Real-Time Live Stepper Update on Customer Screen
```

---

## 💻 Tech Stack

| Domain | Technology / Library | Description |
|---|---|---|
| **Frontend** | React 18, React-DOM, HTML5, CSS3 | Single-Page Application architecture with interactive canvas and responsive styling |
| **Backend** | Node.js, Express.js | Modular REST API server with JWT authorization and static asset delivery |
| **Database** | MongoDB (Mongoose) + Portable JSON Engine | Dual-mode persistence: connects to live MongoDB or automatic local file store fallback |
| **Real-Time** | Socket.IO | Bidirectional WebSocket communication for live order tracking and stock updates |
| **Automation** | node-cron | Scheduled background task auditing inventory levels every 10 minutes |
| **Email Service** | Nodemailer | Transactional email delivery with Ethereal testing and local log viewer |
| **Payments** | Razorpay SDK (Test Mode) | Secure test mode payment processing and signature verification |
| **Security** | bcryptjs, jsonwebtoken, crypto | Industry-standard password hashing, HMAC signatures, and JWT protection |

---

## 📁 Repository Directory Structure

```text
OIBSIP/
├── README.md                           # Master internship repository documentation
└── WebDev-L3-PizzaDeliveryApp/         # Strict Oasis Infobyte Task Directory
    ├── package.json                    # Project metadata & npm dependencies
    ├── .env                            # Environment configuration (active)
    ├── .env.example                    # Environment variable template
    ├── .gitignore                      # Git ignored files
    ├── README.md                       # Comprehensive project documentation
    ├── data/
    │   └── db.json                     # Persistent standalone database file
    ├── public/
    │   ├── index.html                  # Main SPA HTML container
    │   ├── css/
    │   │   └── styles.css              # Glassmorphic, responsive CSS styles
    │   └── js/
    │       └── app.js                  # Complete React 18 frontend application
    ├── server/
    │   ├── server.js                   # Express server bootstrap & Socket.IO initialization
    │   ├── config/
    │   │   ├── db.js                   # Dual-mode database connection adapter
    │   │   └── mailer.js               # Nodemailer transporter & log history
    │   ├── controllers/
    │   │   ├── authController.js       # Register, login, admin login, reset password
    │   │   ├── pizzaController.js      # Signature menu & builder ingredient options
    │   │   ├── inventoryController.js  # Stock retrieval, manual updates, audit trigger
    │   │   ├── orderController.js      # Order creation, history, admin status update
    │   │   └── paymentController.js    # Razorpay order creation & stock auto-decrement
    │   ├── middleware/
    │   │   ├── auth.js                 # JWT verification & admin guard
    │   │   └── errorHandler.js         # Centralized error handler
    │   ├── models/
    │   │   ├── User.js                 # User schema & database adapter
    │   │   ├── Inventory.js            # Inventory schema with thresholds
    │   │   ├── Pizza.js                # Signature pizzas model
    │   │   └── Order.js                # Order records with customized specifications
    │   ├── routes/
    │   │   ├── authRoutes.js           # Auth REST endpoints
    │   │   ├── pizzaRoutes.js          # Pizza catalogue endpoints
    │   │   ├── inventoryRoutes.js      # Inventory management endpoints
    │   │   ├── orderRoutes.js          # Order and live tracking endpoints
    │   │   └── paymentRoutes.js        # Razorpay test payment endpoints
    │   ├── scripts/
    │   │   └── seed.js                 # Database seeder (admin, users, pizzas, ingredients)
    │   └── services/
    │       ├── cronService.js          # Background scheduled inventory monitor
    │       └── socketService.js        # Socket.IO broadcasting service
    └── tests/
        └── api.test.js                 # Automated end-to-end integration test suite
```

---

## 🚀 Quick Start & Setup Guide

### 1. Prerequisites
- **Node.js** (v18.0.0 or higher recommended)
- **npm** (v9.0.0 or higher)
- *(Optional)* **MongoDB** (If MongoDB is not running locally, the application automatically uses its high-performance local JSON persistence store in `data/db.json` with zero configuration required!)

### 2. Installation
Clone the repository and install dependencies:
```bash
# Navigate to the task directory
cd OIBSIP/WebDev-L3-PizzaDeliveryApp

# Install all backend and frontend dependencies
npm install
```

### 3. Seed Initial Database
Seed pre-configured signature pizzas, inventory ingredients (with low-stock triggers), demo user, and admin credentials:
```bash
npm run seed
```

### 4. Run Automated Test Suite
Verify that all 6 core business flows and state machines pass integration testing:
```bash
npm test
```
*Expected output: `📊 Test Suite Summary: 6/6 Tests Passed (100% Success Rate)`*

### 5. Launch the Application
Start the full-stack server:
```bash
npm start
```
Open your web browser and navigate to:
- **Customer Storefront:** [http://localhost:5050](http://localhost:5050)
- **Admin Management Portal:** [http://localhost:5050/#admin](http://localhost:5050/#admin)

---

## 🔑 Pre-Configured Test Credentials

| Role | Email Address | Password | Permissions |
|---|---|---|---|
| **Administrator** | `admin@oasis.pizza` | `Admin@12345` | Inventory control, order status dispatch, cron audit, email log access |
| **Demo Customer** | `john@example.com` | `Password@123` | Ordering, custom pizza builder, Razorpay checkout, live order tracking |

---

## 📡 REST API Reference

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Register new user & dispatch verification email |
| `POST` | `/api/auth/verify-email` | Public | Verify user account with token |
| `POST` | `/api/auth/login` | Public | Authenticate user & return JWT token |
| `POST` | `/api/auth/admin-login` | Public (Restricted) | Authenticate administrator with admin role check |
| `POST` | `/api/auth/forgot-password` | Public | Generate & dispatch password reset link |
| `POST` | `/api/auth/reset-password` | Public | Update password using reset token |
| `GET` | `/api/pizzas` | Public | Retrieve all available signature pizzas |
| `GET` | `/api/pizzas/builder-options` | Public | Retrieve 5 bases, 5 sauces, cheeses, and veggies with live stock |
| `GET` | `/api/inventory` | Public / Admin | Get complete inventory stock ledger |
| `PUT` | `/api/inventory/:id` | Admin Only | Manually update stock count or alert threshold |
| `POST` | `/api/inventory/check-stock` | Admin Only | Run manual trigger of the node-cron stock audit |
| `POST` | `/api/orders` | Authenticated | Create a new pending order |
| `GET` | `/api/orders/my-orders` | Authenticated | Retrieve customer's order history |
| `GET` | `/api/orders/:id` | Authenticated | Retrieve single order details & tracking status |
| `GET` | `/api/orders` | Admin Only | Retrieve all customer orders |
| `PUT` | `/api/orders/:id/status` | Admin Only | Update order status and broadcast via WebSockets |
| `POST` | `/api/payment/create-order` | Authenticated | Create Razorpay test checkout order |
| `POST` | `/api/payment/verify-payment` | Authenticated | Verify payment, confirm order, & auto-decrement inventory |
| `GET` | `/api/auth/email-logs` | Public | View dispatched transactional emails in test mode |

---

## 🎬 Screen-Recorded Video Demonstration Script

Per Oasis Infobyte guidelines, submissions require a video demonstration starting with a static 2-second title card.

### 1. Title Card (First 2 Seconds)
Display the following text clearly on screen:
- **Full Name:** Maisha Ahmed
- **Assigned Track:** Web Development & Designing
- **Task Title:** Level 3 Task 1 — Pizza Delivery Full-Stack Application

### 2. Walkthrough Steps
1. **Storefront & Menu:** Show signature pizzas with filter chips (*All, Veg, Non-Veg*).
2. **Interactive Custom Pizza Builder:**
   - Navigate to **Custom Builder**.
   - Select **Step 1 (Base):** Pick from 5 crusts (e.g., *Cheese Burst*). Notice the crust styling updates in the live canvas.
   - Select **Step 2 (Sauce):** Pick from 5 sauces (e.g., *Spicy Peri-Peri*). Notice the sauce layer color changes in real time.
   - Select **Step 3 (Cheese):** Pick *Fresh Mozzarella*.
   - Select **Step 4 (Vegetables):** Select multiple toppings (*Bell Peppers, Button Mushrooms, Pickled Jalapeños*). Notice the toppings dynamically popping onto the canvas!
   - Highlight the live price updating dynamically. Click **Finish & Add to Cart**.
3. **Cart & Razorpay Checkout:**
   - Open cart summary. Review bill breakdown (Subtotal, 5% GST, Delivery Fee, Grand Total).
   - Enter delivery address and phone number.
   - Click **Proceed to Razorpay Checkout**.
   - Show the Razorpay Test Gateway modal and click **Simulate Success**.
4. **Real-Time Order Tracking:**
   - Show the immediate transition to the Live Order Tracking screen with the order number and active pulse indicator.
   - Show the initial status: **Order Received**.
5. **Admin Management & Real-Time Sync:**
   - Open a second browser tab to `http://localhost:5050/#admin`.
   - Log in using `admin@oasis.pizza` / `Admin@12345`.
   - Show the new order appearing in the **Order Management Panel**.
   - Change order status from **Order Received** → **In Kitchen** → **Sent to Delivery**.
   - Switch back to the customer tab to show the status stepper updating in real time with zero page refresh!
6. **Inventory Dashboard & Automated Alerts:**
   - Click on the **Inventory Dashboard** tab in the Admin panel.
   - Point out that the crust, sauce, cheese, and veggies used in the order were automatically decremented.
   - Show low-stock warnings (< 20 threshold highlighted in red).
   - Click **Run Stock Cron Audit** and open the **Automated Stock Email Log** tab to show the email alert dispatched by `node-cron` and `nodemailer`!

---

## 📱 LinkedIn Post Template

*(Copy and publish to your LinkedIn profile upon recording the video demonstration)*

```markdown
🚀 Excited to share my Milestone Project for the Oasis Infobyte SIP Internship! 🍕

I have completed the Level 3 (Task 1) Full-Stack Pizza Delivery & Inventory Automation Platform under the Web Development & Designing track at Oasis Infobyte.

✨ Key Highlights of the Application:
- Full-Stack Architecture: Built with React.js, Node.js, Express.js, and dual-mode MongoDB / Portable JSON storage.
- Interactive 4-Step Custom Pizza Builder: Dynamic canvas rendering 5 artisan bases, 5 gourmet sauces, cheeses, and farm-fresh vegetable toppings with live price calculations.
- Seamless Payments: Integrated with Razorpay Checkout (Test Mode) with automated inventory auto-decrementing on payment confirmation.
- Real-Time Tracking: Instant order status transitions (Order Received ➔ In Kitchen ➔ Sent to Delivery ➔ Delivered) powered by WebSockets (Socket.IO).
- Kitchen Administration & Automation: Dedicated Admin dashboard with stock health indicators, quick-restock controls, and automated low-stock email alerts running via scheduled node-cron jobs.

Check out the full walkthrough video and source code on GitHub:
🔗 GitHub Repository: [Link to your OIBSIP repository]

Special thanks to the team at Oasis Infobyte for this engaging hands-on challenge!

#oasisinfobyte #webdevelopment #fullstack #mern #reactjs #nodejs #javascript #internship #programming #softwareengineering
```

---

## 📄 License
This project is open-source and developed as part of the **Oasis Infobyte Internship Program (OIBSIP)** by **Maisha Ahmed**.
