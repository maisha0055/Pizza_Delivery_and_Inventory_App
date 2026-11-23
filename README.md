# 🌟 OIBSIP — Oasis Infobyte Internship Portfolio

**Intern Name:** Maisha Ahmed  
**Domain Track:** Web Development & Designing  
**Internship Batch:** OASIS INFOBYTE SIP  
**Assigned Task ID:** `MaishaAhmed_Task1`  
**GitHub Repository:** `OIBSIP`  

---

## 📋 Portfolio Overview

This repository holds all task submissions completed during the **Oasis Infobyte Internship Program (OIBSIP)** under the **Web Development & Designing** track.

According to the official **Oasis Infobyte SIP Task List Matrix (Section 2)**:
> *"Choose Level 1 (3 tasks), Level 2 (4 tasks), OR Level 3 (1 task). Complete ALL tasks within your chosen Level. ⚠️ Level 3 requires robust full-stack, backend & database knowledge."*

I have chosen and completed the **Level 3 (Task 1) Advanced Full-Stack Application**: **Pizza Delivery Full-Stack Application with Real-Time Tracking, Inventory Automation & Payments**.

---

## 📂 Project Submissions

| Level & Task | Project Name | Directory Path | Submission ID | Status |
|---|---|---|---|---|
| **Level 3 · Task 1** | **Pizza Delivery Full-Stack Application** | [`/WebDev-L3-PizzaDeliveryApp/`](./WebDev-L3-PizzaDeliveryApp) | `MaishaAhmed_Task1` | **Completed & Verified (100% Tests Passing)** |

---

## 🍕 Project Highlight: Level 3 Task 1 — Oasis Pizza

A production-grade, full-stack pizza ordering and kitchen inventory management platform with real-time order tracking, payment integration, and automated stock alerts.

### 🚀 Key Capabilities:
- **Artisanal Menu & Interactive Custom Builder:** 4-step wizard allowing customers to choose between 5 crusts, 5 gourmet sauces, artisan cheeses, and farm-fresh vegetable toppings with a live visual pizza rendering canvas.
- **Real-Time Live Order Tracking:** Live WebSocket synchronization (Socket.IO) updating the 4-stage delivery timeline (*Order Received → In Kitchen → Sent to Delivery → Delivered*) in real time.
- **Secure Dual-Role Authentication:** User registration with email verification, JWT session authentication, and forgot/reset password workflows with bcrypt hashing.
- **Integrated Payment Gateway:** Razorpay test sandbox checkout with order ID generation and instant payment signature verification.
- **Automated Inventory Control:** Stock automatically decrements on order confirmation; background `node-cron` monitors inventory levels and dispatches low-stock email alerts via `nodemailer` when stock falls below configurable thresholds (< 20 units).
- **Dedicated Kitchen Admin Portal:** Complete dashboard for order dispatch, inventory auditing, manual stock replenishment, and email log inspection.

---

## 🛠️ Quick Start Instructions

```bash
# 1. Clone repository
git clone https://github.com/maishaahmed/OIBSIP.git
cd OIBSIP/WebDev-L3-PizzaDeliveryApp

# 2. Install dependencies
npm install

# 3. Seed demo data (admin, users, pizzas, ingredients)
npm run seed

# 4. Run automated test suite
npm test

# 5. Start application
npm start
```

Visit:
- **Customer Storefront:** `http://localhost:5050`
- **Admin Management Portal:** `http://localhost:5050/#admin` (Credentials: `admin@oasis.pizza` / `Admin@12345`)

Detailed documentation, architectural diagrams, API references, and video walkthrough scripts are available inside [`WebDev-L3-PizzaDeliveryApp/README.md`](./WebDev-L3-PizzaDeliveryApp/README.md).

---

## 📌 Submission & Evaluation Checklist
- [x] Repository named exactly `OIBSIP` (all caps)
- [x] Strict folder naming format: `OIBSIP/WebDev-L3-PizzaDeliveryApp/`
- [x] File naming format referenced: `MaishaAhmed_Task1`
- [x] Comprehensive `README.md` documentation with architectural flowcharts
- [x] Tested and runnable end-to-end with automated test suite
- [x] Demo walkthrough script provided for screen recording
- [x] LinkedIn milestone post prepared with `#oasisinfobyte` and `#webdevelopment`
