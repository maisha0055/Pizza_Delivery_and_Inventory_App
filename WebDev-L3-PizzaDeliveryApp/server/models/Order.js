const mongoose = require('mongoose');
const { getStore, getActiveMode } = require('../config/db');

const orderItemSchema = new mongoose.Schema({
  pizzaId: { type: String },
  name: { type: String, required: true },
  isCustom: { type: Boolean, default: false },
  customConfig: {
    base: { type: String },
    sauce: { type: String },
    cheese: { type: String },
    vegetables: [{ type: String }]
  },
  quantity: { type: Number, required: true, default: 1 },
  unitPrice: { type: Number, required: true },
  totalPrice: { type: Number, required: true }
});

const orderSchema = new mongoose.Schema({
  orderNumber: { type: String, required: true, unique: true },
  userId: { type: String, required: true },
  customerName: { type: String, required: true },
  customerEmail: { type: String, required: true },
  customerPhone: { type: String, required: true },
  deliveryAddress: { type: String, required: true },
  items: [orderItemSchema],
  subtotal: { type: Number, required: true },
  tax: { type: Number, required: true },
  deliveryFee: { type: Number, required: true, default: 40 },
  totalAmount: { type: Number, required: true },
  paymentStatus: {
    type: String,
    enum: ['pending', 'paid', 'failed'],
    default: 'pending'
  },
  razorpayOrderId: { type: String },
  razorpayPaymentId: { type: String },
  orderStatus: {
    type: String,
    enum: ['Order Received', 'In Kitchen', 'Sent to Delivery', 'Delivered', 'Cancelled'],
    default: 'Order Received'
  },
  statusHistory: [{
    status: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
    note: { type: String }
  }],
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const MongoOrderModel = mongoose.models.Order || mongoose.model('Order', orderSchema);

class OrderAdapter {
  static get isMongo() {
    return getActiveMode() === 'mongodb' && mongoose.connection.readyState === 1;
  }

  static async find(query = {}) {
    if (this.isMongo) return MongoOrderModel.find(query).sort({ createdAt: -1 });
    const results = await getStore('orders').find(query);
    return results.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  static async findOne(query) {
    if (this.isMongo) return MongoOrderModel.findOne(query);
    return getStore('orders').findOne(query);
  }

  static async findById(id) {
    if (this.isMongo) return MongoOrderModel.findById(id);
    return getStore('orders').findById(id);
  }

  static async create(data) {
    if (this.isMongo) return MongoOrderModel.create(data);
    return getStore('orders').create(data);
  }

  static async findByIdAndUpdate(id, update, opts) {
    if (this.isMongo) return MongoOrderModel.findByIdAndUpdate(id, update, opts);
    return getStore('orders').findByIdAndUpdate(id, update, opts);
  }

  static async updateOne(query, update) {
    if (this.isMongo) return MongoOrderModel.updateOne(query, update);
    return getStore('orders').updateOne(query, update);
  }

  static async deleteMany(query) {
    if (this.isMongo) return MongoOrderModel.deleteMany(query);
    return getStore('orders').deleteMany(query);
  }

  static async countDocuments(query) {
    if (this.isMongo) return MongoOrderModel.countDocuments(query);
    return getStore('orders').countDocuments(query);
  }
}

module.exports = OrderAdapter;
