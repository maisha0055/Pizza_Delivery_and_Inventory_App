require('dotenv').config();
const assert = require('assert');
const { connectDB } = require('../server/config/db');
const User = require('../server/models/User');
const Inventory = require('../server/models/Inventory');
const Pizza = require('../server/models/Pizza');
const Order = require('../server/models/Order');
const { decrementInventoryForOrder } = require('../server/controllers/paymentController');
const { checkAndNotifyLowStock } = require('../server/services/cronService');
const seedDatabase = require('../server/scripts/seed');

async function runTests() {
  console.log('🧪 Starting Oasis Pizza Full-Stack Automated Test Suite...\n');
  await connectDB();
  await seedDatabase();

  let passed = 0;
  let total = 0;

  async function test(name, fn) {
    total++;
    try {
      await fn();
      console.log(`  ✅ PASS: ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ❌ FAIL: ${name}`);
      console.error(`     Reason: ${err.message}`);
    }
  }

  // Test 1: User & Admin accounts exist
  await test('Admin and Demo user seeded with correct roles', async () => {
    const admin = await User.findOne({ email: 'admin@oasis.pizza' });
    const user = await User.findOne({ email: 'john@example.com' });
    assert(admin, 'Admin user should exist');
    assert.strictEqual(admin.role, 'admin');
    assert(user, 'Demo user should exist');
    assert.strictEqual(user.role, 'user');
    assert.strictEqual(user.isVerified, true);
  });

  // Test 2: Custom Pizza Builder Options (5 bases, 5 sauces)
  await test('Inventory contains at least 5 bases and 5 sauces as specified in requirements', async () => {
    const bases = await Inventory.find({ category: 'base', isAvailable: true });
    const sauces = await Inventory.find({ category: 'sauce', isAvailable: true });
    const cheeses = await Inventory.find({ category: 'cheese', isAvailable: true });
    const veggies = await Inventory.find({ category: 'veggie', isAvailable: true });

    assert(bases.length >= 5, `Expected >= 5 bases, found ${bases.length}`);
    assert(sauces.length >= 5, `Expected >= 5 sauces, found ${sauces.length}`);
    assert(cheeses.length >= 1, `Expected cheese options, found ${cheeses.length}`);
    assert(veggies.length >= 4, `Expected vegetable options, found ${veggies.length}`);
  });

  // Test 3: Signature pizzas available
  await test('Signature pizzas list is populated with prices and ingredients', async () => {
    const pizzas = await Pizza.find({ isAvailable: true });
    assert(pizzas.length >= 5, `Expected >= 5 signature pizzas, found ${pizzas.length}`);
    for (const p of pizzas) {
      assert(p.name, 'Pizza must have a name');
      assert(p.price > 0, 'Pizza price must be positive');
      assert(p.base && p.sauce && p.cheese, 'Pizza must have base, sauce, and cheese');
    }
  });

  // Test 4: Inventory auto-decrement logic
  await test('Order payment automatically decrements custom pizza inventory stock', async () => {
    const baseBefore = await Inventory.findOne({ name: 'Thin Crust', category: 'base' });
    const sauceBefore = await Inventory.findOne({ name: 'Classic Marinara', category: 'sauce' });
    const initialBaseStock = Number(baseBefore.stock);
    const initialSauceStock = Number(sauceBefore.stock);

    const testOrder = {
      items: [
        {
          quantity: 2,
          isCustom: true,
          customConfig: {
            base: 'Thin Crust',
            sauce: 'Classic Marinara',
            cheese: 'Fresh Mozzarella',
            vegetables: ['Bell Peppers', 'Red Onions']
          }
        }
      ]
    };

    await decrementInventoryForOrder(testOrder);

    const baseAfter = await Inventory.findOne({ name: 'Thin Crust', category: 'base' });
    const sauceAfter = await Inventory.findOne({ name: 'Classic Marinara', category: 'sauce' });

    assert.strictEqual(Number(baseAfter.stock), initialBaseStock - 2, 'Base stock should decrement by 2');
    assert.strictEqual(Number(sauceAfter.stock), initialSauceStock - 2, 'Sauce stock should decrement by 2');
  });

  // Test 5: Low stock detection and alert triggering
  await test('Low stock monitor flags items below threshold (< 20 units)', async () => {
    // Set an item below threshold
    const testItem = await Inventory.findOne({ category: 'base' });
    await Inventory.findByIdAndUpdate(testItem._id || testItem.id, { $set: { stock: 5, threshold: 20 } });

    const auditResult = await checkAndNotifyLowStock();
    assert(auditResult.triggered, 'Low stock alert should trigger when item stock is below threshold');
    assert(auditResult.count > 0, 'Should detect at least 1 low stock item');
  });

  // Test 6: Order status state machine transition
  await test('Order tracks status timeline transitions correctly', async () => {
    const order = await Order.create({
      orderNumber: 'TEST-ORD-999',
      userId: 'test_user_id',
      customerName: 'Test Customer',
      customerEmail: 'test@example.com',
      customerPhone: '9999999999',
      deliveryAddress: '123 Baker St',
      items: [{ name: 'Test Pizza', quantity: 1, unitPrice: 200, totalPrice: 200 }],
      subtotal: 200,
      tax: 10,
      deliveryFee: 40,
      totalAmount: 250,
      paymentStatus: 'paid',
      orderStatus: 'Order Received',
      statusHistory: [{ status: 'Order Received', timestamp: new Date().toISOString() }]
    });

    assert.strictEqual(order.orderStatus, 'Order Received');

    // Transition to In Kitchen
    const inKitchen = await Order.findByIdAndUpdate(order._id || order.id, {
      $set: { orderStatus: 'In Kitchen' }
    });
    assert.strictEqual(inKitchen.orderStatus, 'In Kitchen');

    // Transition to Sent to Delivery
    const sent = await Order.findByIdAndUpdate(order._id || order.id, {
      $set: { orderStatus: 'Sent to Delivery' }
    });
    assert.strictEqual(sent.orderStatus, 'Sent to Delivery');

    // Transition to Delivered
    const delivered = await Order.findByIdAndUpdate(order._id || order.id, {
      $set: { orderStatus: 'Delivered' }
    });
    assert.strictEqual(delivered.orderStatus, 'Delivered');
  });

  console.log(`\n📊 Test Suite Summary: ${passed}/${total} Tests Passed (${Math.round((passed/total)*100)}% Success Rate)\n`);
  if (passed === total) {
    console.log('🎉 ALL INTEGRATION TESTS PASSED CLEANLY!\n');
    process.exit(0);
  } else {
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
