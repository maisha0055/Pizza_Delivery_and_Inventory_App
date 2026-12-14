require('dotenv').config();
const bcrypt = require('bcryptjs');
const { connectDB } = require('../config/db');
const User = require('../models/User');
const Inventory = require('../models/Inventory');
const Pizza = require('../models/Pizza');
const Order = require('../models/Order');

async function seedDatabase() {
  console.log('🌱 Starting Oasis Pizza Database Seeder...');
  await connectDB();

  // 1. Clear existing data
  await User.deleteMany({});
  await Inventory.deleteMany({});
  await Pizza.deleteMany({});
  await Order.deleteMany({});

  console.log('🧹 Purged existing database collections.');

  // 2. Create Users
  const salt = await bcrypt.genSalt(10);
  const adminPassword = await bcrypt.hash('Admin@12345', salt);
  const userPassword = await bcrypt.hash('Password@123', salt);

  const admin = await User.create({
    name: 'Oasis Administrator',
    email: 'admin@oasis.pizza',
    password: adminPassword,
    role: 'admin',
    isVerified: true
  });

  const demoUser = await User.create({
    name: 'Maisha Ahmed (Demo User)',
    email: 'john@example.com',
    password: userPassword,
    role: 'user',
    isVerified: true
  });

  console.log('👤 Seeded Admin & Demo User accounts');

  // 3. Seed Inventory (5 bases, 5 sauces, cheeses, veggies)
  const inventoryItems = [
    // 5 Pizza Bases (Step 1)
    { name: 'Thin Crust', category: 'base', stock: 45, threshold: 20, price: 30, unit: 'crusts', description: 'Crispy & light Italian style crust' },
    { name: 'Hand Tossed', category: 'base', stock: 50, threshold: 20, price: 20, unit: 'crusts', description: 'Classic dough tossed by our pizzaiolo' },
    { name: 'Cheese Burst', category: 'base', stock: 35, threshold: 20, price: 75, unit: 'crusts', description: 'Crust filled with molten gouda & cheddar' },
    { name: 'Pan Crust', category: 'base', stock: 18, threshold: 20, price: 40, unit: 'crusts', description: 'Deep dish golden butter-fried crust' }, // < 20 to test alert
    { name: 'Gluten-Free Crust', category: 'base', stock: 25, threshold: 15, price: 60, unit: 'crusts', description: 'Cauliflower & almond flour artisan blend' },

    // 5 Pizza Sauces (Step 2)
    { name: 'Classic Marinara', category: 'sauce', stock: 60, threshold: 20, price: 15, unit: 'portions', description: 'Slow-simmered San Marzano tomatoes with oregano' },
    { name: 'Spicy Peri-Peri', category: 'sauce', stock: 40, threshold: 20, price: 25, unit: 'portions', description: 'Fiery bird-eye chili reduction' },
    { name: 'Creamy Alfredo', category: 'sauce', stock: 30, threshold: 20, price: 30, unit: 'portions', description: 'Rich white garlic butter parmesan cream' },
    { name: 'Tangy BBQ', category: 'sauce', stock: 19, threshold: 20, price: 25, unit: 'portions', description: 'Sweet hickory smoke barbecue sauce' }, // < 20
    { name: 'Pesto Basilico', category: 'sauce', stock: 28, threshold: 20, price: 35, unit: 'portions', description: 'Fresh pine nuts, Genovese basil & olive oil' },

    // Cheeses (Step 3)
    { name: 'Fresh Mozzarella', category: 'cheese', stock: 70, threshold: 20, price: 45, unit: 'portions', description: 'Creamy Italian whole milk fior di latte' },
    { name: 'Sharp Cheddar', category: 'cheese', stock: 42, threshold: 20, price: 40, unit: 'portions', description: 'Aged English yellow cheddar' },
    { name: 'Creamy Ricotta', category: 'cheese', stock: 30, threshold: 20, price: 50, unit: 'portions', description: 'Silky whipped artisanal whole milk ricotta' },
    { name: 'Aged Parmesan', category: 'cheese', stock: 38, threshold: 20, price: 55, unit: 'portions', description: 'Parmigiano-Reggiano flakes aged 24 months' },
    { name: 'Vegan Cashew Cheese', category: 'cheese', stock: 22, threshold: 15, price: 60, unit: 'portions', description: 'Dairy-free organic cultured cashew blend' },

    // Vegetables (Step 4 - Multiple select)
    { name: 'Bell Peppers', category: 'veggie', stock: 65, threshold: 20, price: 20, unit: 'portions', description: 'Crunchy trio of green, red & yellow peppers' },
    { name: 'Red Onions', category: 'veggie', stock: 55, threshold: 20, price: 15, unit: 'portions', description: 'Thinly sliced sweet caramelized red onions' },
    { name: 'Black Olives', category: 'veggie', stock: 48, threshold: 20, price: 25, unit: 'portions', description: 'Sliced Spanish pitted black olives' },
    { name: 'Button Mushrooms', category: 'veggie', stock: 16, threshold: 20, price: 25, unit: 'portions', description: 'Fresh earthy brown button mushrooms' }, // < 20
    { name: 'Pickled Jalapeños', category: 'veggie', stock: 45, threshold: 20, price: 20, unit: 'portions', description: 'Tangy & spicy Mexican pepper coins' },
    { name: 'Golden Sweet Corn', category: 'veggie', stock: 50, threshold: 20, price: 15, unit: 'portions', description: 'Sweet steamed American kernel corn' },
    { name: 'Sundried Tomatoes', category: 'veggie', stock: 32, threshold: 20, price: 30, unit: 'portions', description: 'Herbed Mediterranean sun-dried tomato strips' },
    { name: 'Baby Spinach', category: 'veggie', stock: 35, threshold: 20, price: 20, unit: 'portions', description: 'Tender baby farm spinach leaves' }
  ];

  await Inventory.insertMany(inventoryItems.map(item => ({ ...item, isAvailable: true })));
  console.log(`📦 Seeded ${inventoryItems.length} Inventory items (Bases, Sauces, Cheeses, Veggies)`);

  // 4. Seed Signature Pizzas
  const pizzas = [
    {
      name: 'Margherita Rustica',
      description: 'The timeless Italian classic with San Marzano marinara, fresh mozzarella slices, extra virgin olive oil, and aromatic basil.',
      price: 299,
      category: 'Veg',
      image: 'https://images.unsplash.com/photo-1604382355076-af4b0eb60143?auto=format&fit=crop&w=600&q=80',
      base: 'Hand Tossed',
      sauce: 'Classic Marinara',
      cheese: 'Fresh Mozzarella',
      vegetables: ['Sundried Tomatoes', 'Baby Spinach'],
      isAvailable: true
    },
    {
      name: 'Pepperoni Inferno',
      description: 'Loaded with smoky artisanal pepperoni cuts, melted aged mozzarella, and spicy chili flakes on crispy thin crust.',
      price: 449,
      category: 'Non-Veg',
      image: 'https://images.unsplash.com/photo-1628840042765-356cda07504e?auto=format&fit=crop&w=600&q=80',
      base: 'Thin Crust',
      sauce: 'Classic Marinara',
      cheese: 'Fresh Mozzarella',
      vegetables: ['Pickled Jalapeños'],
      isAvailable: true
    },
    {
      name: 'Farmhouse Garden Supreme',
      description: 'Bursting with crunchy bell peppers, tender button mushrooms, sweet golden corn, and red onions with molten cheese burst crust.',
      price: 389,
      category: 'Veg',
      image: 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=600&q=80',
      base: 'Cheese Burst',
      sauce: 'Classic Marinara',
      cheese: 'Sharp Cheddar',
      vegetables: ['Bell Peppers', 'Red Onions', 'Button Mushrooms', 'Golden Sweet Corn'],
      isAvailable: true
    },
    {
      name: 'Smoky BBQ Roast',
      description: 'Tossed in rich sweet hickory BBQ sauce, topped with grilled savory chunks, red onions, and smoked gouda cheese.',
      price: 429,
      category: 'Non-Veg',
      image: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=600&q=80',
      base: 'Pan Crust',
      sauce: 'Tangy BBQ',
      cheese: 'Sharp Cheddar',
      vegetables: ['Red Onions', 'Pickled Jalapeños'],
      isAvailable: true
    },
    {
      name: 'Truffle & Forest Funghi',
      description: 'Gourmet white pizza with creamy garlic alfredo sauce, sautéed button mushrooms, truffle essence, and aged parmesan flakes.',
      price: 499,
      category: 'Veg',
      image: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=600&q=80',
      base: 'Thin Crust',
      sauce: 'Creamy Alfredo',
      cheese: 'Aged Parmesan',
      vegetables: ['Button Mushrooms', 'Baby Spinach'],
      isAvailable: true
    },
    {
      name: 'Verde Pesto & Cashew (Vegan)',
      description: 'A 100% plant-based delight with aromatic Genovese basil pesto, sweet cherry tomatoes, black olives, and cashew cheese.',
      price: 419,
      category: 'Veg',
      image: 'https://images.unsplash.com/photo-1593560708920-61dd98c46a4e?auto=format&fit=crop&w=600&q=80',
      base: 'Gluten-Free Crust',
      sauce: 'Pesto Basilico',
      cheese: 'Vegan Cashew Cheese',
      vegetables: ['Sundried Tomatoes', 'Black Olives', 'Baby Spinach'],
      isAvailable: true
    }
  ];

  await Pizza.insertMany(pizzas);
  console.log(`🍕 Seeded ${pizzas.length} Signature Pizzas`);

  // 5. Seed sample demo order
  await Order.create({
    orderNumber: 'OASIS-204918',
    userId: demoUser._id || demoUser.id,
    customerName: demoUser.name,
    customerEmail: demoUser.email,
    customerPhone: '+91 98765 43210',
    deliveryAddress: 'Flat 402, Sunshine Apartments, Palm Avenue, Tech City',
    items: [
      {
        pizzaId: null,
        name: 'Custom Artisan Pizza',
        isCustom: true,
        customConfig: {
          base: 'Cheese Burst',
          sauce: 'Spicy Peri-Peri',
          cheese: 'Fresh Mozzarella',
          vegetables: ['Bell Peppers', 'Button Mushrooms', 'Pickled Jalapeños']
        },
        quantity: 1,
        unitPrice: 310,
        totalPrice: 310
      }
    ],
    subtotal: 310,
    tax: 16,
    deliveryFee: 40,
    totalAmount: 366,
    paymentStatus: 'paid',
    razorpayOrderId: 'order_seed_demo_01',
    razorpayPaymentId: 'pay_demo_success_881',
    orderStatus: 'In Kitchen',
    statusHistory: [
      { status: 'Order Placed (Awaiting Payment)', timestamp: new Date(Date.now() - 3600000).toISOString(), note: 'Order initialized' },
      { status: 'Order Received', timestamp: new Date(Date.now() - 3400000).toISOString(), note: 'Payment verified via Razorpay' },
      { status: 'In Kitchen', timestamp: new Date(Date.now() - 1800000).toISOString(), note: 'Pizzaiolo is baking your artisanal crust' }
    ]
  });

  console.log('✅ Seeding completed successfully!');
  if (process.env.RUN_STANDALONE) {
    process.exit(0);
  }
}

if (require.main === module) {
  process.env.RUN_STANDALONE = 'true';
  seedDatabase().catch(err => {
    console.error('❌ Seeding failed:', err);
    process.exit(1);
  });
}

module.exports = seedDatabase;
