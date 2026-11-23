const Order = require('../models/Order');
const Inventory = require('../models/Inventory');
const { broadcastOrderStatus, broadcastNewOrder } = require('../services/socketService');

// @desc Create draft/pending order
// @route POST /api/orders
exports.createOrder = async (req, res, next) => {
  try {
    const { items, customerPhone, deliveryAddress } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'Order must contain at least one item' });
    }

    if (!deliveryAddress || !customerPhone) {
      return res.status(400).json({ success: false, message: 'Please provide delivery address and contact phone number' });
    }

    let subtotal = 0;
    const processedItems = [];

    for (const item of items) {
      const quantity = Math.max(1, Number(item.quantity) || 1);
      let unitPrice = 0;

      if (item.isCustom) {
        // Base starting price
        let itemCost = 150; // Standard base starting price in INR

        if (item.customConfig) {
          const { base, sauce, cheese, vegetables } = item.customConfig;

          if (base) {
            const baseItem = await Inventory.findOne({ name: base, category: 'base' });
            if (baseItem && baseItem.price) itemCost += Number(baseItem.price);
          }
          if (sauce) {
            const sauceItem = await Inventory.findOne({ name: sauce, category: 'sauce' });
            if (sauceItem && sauceItem.price) itemCost += Number(sauceItem.price);
          }
          if (cheese) {
            const cheeseItem = await Inventory.findOne({ name: cheese, category: 'cheese' });
            if (cheeseItem && cheeseItem.price) itemCost += Number(cheeseItem.price);
          }
          if (Array.isArray(vegetables)) {
            for (const v of vegetables) {
              const vegItem = await Inventory.findOne({ name: v, category: 'veggie' });
              if (vegItem && vegItem.price) itemCost += Number(vegItem.price);
            }
          }
        }
        unitPrice = itemCost;
      } else {
        unitPrice = Number(item.unitPrice || item.price || 299);
      }

      const itemTotal = unitPrice * quantity;
      subtotal += itemTotal;

      processedItems.push({
        pizzaId: item.pizzaId || null,
        name: item.name || (item.isCustom ? 'Custom Crafted Pizza' : 'Pizza'),
        isCustom: Boolean(item.isCustom),
        customConfig: item.customConfig || null,
        quantity,
        unitPrice,
        totalPrice: itemTotal
      });
    }

    const tax = Math.round(subtotal * 0.05); // 5% GST
    const deliveryFee = subtotal > 500 ? 0 : 40; // Free delivery over ₹500, else ₹40
    const totalAmount = subtotal + tax + deliveryFee;

    const orderNumber = 'OASIS-' + Math.floor(100000 + Math.random() * 900000);

    const newOrder = await Order.create({
      orderNumber,
      userId: req.user.id,
      customerName: req.user.name,
      customerEmail: req.user.email,
      customerPhone,
      deliveryAddress,
      items: processedItems,
      subtotal,
      tax,
      deliveryFee,
      totalAmount,
      paymentStatus: 'pending',
      orderStatus: 'Order Received',
      statusHistory: [{
        status: 'Order Placed (Awaiting Payment)',
        timestamp: new Date().toISOString(),
        note: 'Initial checkout initiated'
      }]
    });

    // Notify admin channel
    broadcastNewOrder(newOrder);

    res.status(201).json({
      success: true,
      order: newOrder
    });
  } catch (err) {
    next(err);
  }
};

// @desc Get orders for logged in user
// @route GET /api/orders/my-orders
exports.getMyOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({ userId: req.user.id });
    res.json({
      success: true,
      count: orders.length,
      orders
    });
  } catch (err) {
    next(err);
  }
};

// @desc Get single order by ID
// @route GET /api/orders/:id
exports.getOrderById = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    // Check ownership if not admin
    if (req.user.role !== 'admin' && order.userId !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Unauthorized to view this order' });
    }

    res.json({
      success: true,
      order
    });
  } catch (err) {
    next(err);
  }
};

// @desc Admin: Get all orders
// @route GET /api/orders
exports.getAllOrders = async (req, res, next) => {
  try {
    const orders = await Order.find();
    res.json({
      success: true,
      count: orders.length,
      orders
    });
  } catch (err) {
    next(err);
  }
};

// @desc Admin: Update order status (Order Received -> In Kitchen -> Sent to Delivery -> Delivered)
// @route PUT /api/orders/:id/status
exports.updateOrderStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, note } = req.body;

    const allowedStatuses = ['Order Received', 'In Kitchen', 'Sent to Delivery', 'Delivered', 'Cancelled'];
    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid order status transition' });
    }

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const historyEntry = {
      status,
      timestamp: new Date().toISOString(),
      note: note || `Status updated to ${status} by Administrator`
    };

    const updated = await Order.findByIdAndUpdate(
      id,
      {
        $set: { orderStatus: status, updatedAt: new Date().toISOString() },
        $push: { statusHistory: historyEntry }
      },
      { new: true }
    );

    // Broadcast update via WebSockets to customer and admin
    broadcastOrderStatus(updated);

    res.json({
      success: true,
      message: `Order status successfully updated to "${status}"`,
      order: updated
    });
  } catch (err) {
    next(err);
  }
};
