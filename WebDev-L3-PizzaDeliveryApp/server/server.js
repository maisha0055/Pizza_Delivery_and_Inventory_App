require('dotenv').config();
const express = require('express');
const http = require('http');
const path = require('path');
const cors = require('cors');

const { connectDB } = require('./config/db');
const { initMailer } = require('./config/mailer');
const { initSocket } = require('./services/socketService');
const { initCronService } = require('./services/cronService');
const errorHandler = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const pizzaRoutes = require('./routes/pizzaRoutes');
const inventoryRoutes = require('./routes/inventoryRoutes');
const orderRoutes = require('./routes/orderRoutes');
const paymentRoutes = require('./routes/paymentRoutes');

const app = express();
const server = http.createServer(app);

// Initialize WebSockets
initSocket(server);

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve frontend static assets
const publicPath = path.join(__dirname, '../public');
app.use(express.static(publicPath));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/pizzas', pizzaRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/payment', paymentRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    app: 'Oasis Pizza Delivery Platform',
    timestamp: new Date().toISOString()
  });
});

// Single Page Application Fallback for client-side routing
app.use((req, res, next) => {
  if (req.path.startsWith('/api')) {
    return next();
  }
  res.sendFile(path.join(publicPath, 'index.html'));
});

// Global Error Handler
app.use(errorHandler);

const PORT = process.env.PORT || 5050;

async function startServer() {
  try {
    // 1. Connect to DB (Mongo or JSON fallback)
    await connectDB();

    // 2. Initialize Mailer
    await initMailer();

    // 3. Initialize node-cron background monitor
    initCronService();

    // 4. Auto-seed if empty
    const Inventory = require('./models/Inventory');
    const count = await Inventory.countDocuments();
    if (count === 0) {
      console.log('🌱 No existing inventory found. Automatically running database seeder...');
      const seedDatabase = require('./scripts/seed');
      await seedDatabase();
    }

    // 5. Start listening
    server.listen(PORT, () => {
      console.log(`\n======================================================`);
      console.log(`🍕 OASIS PIZZA FULL-STACK PLATFORM RUNNING`);
      console.log(`🌐 Server Address: http://localhost:${PORT}`);
      console.log(`👑 Admin Portal:  http://localhost:${PORT}/#admin`);
      console.log(`📦 Architecture:  Node.js + Express + React + WebSockets`);
      console.log(`======================================================\n`);
    });
  } catch (err) {
    console.error('❌ Failed to launch application server:', err);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = { app, server, startServer };
