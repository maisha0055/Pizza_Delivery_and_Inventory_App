const mongoose = require('mongoose');
const { getStore, getActiveMode } = require('../config/db');

const inventorySchema = new mongoose.Schema({
  name: { type: String, required: true },
  category: { 
    type: String, 
    required: true, 
    enum: ['base', 'sauce', 'cheese', 'veggie'] 
  },
  stock: { type: Number, required: true, default: 50 },
  threshold: { type: Number, required: true, default: 20 },
  price: { type: Number, required: true, default: 0 },
  unit: { type: String, default: 'units' },
  description: { type: String, default: '' },
  isAvailable: { type: Boolean, default: true },
  lastAlertSentAt: { type: Date },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const MongoInventoryModel = mongoose.models.Inventory || mongoose.model('Inventory', inventorySchema);

class InventoryAdapter {
  static get isMongo() {
    return getActiveMode() === 'mongodb' && mongoose.connection.readyState === 1;
  }

  static async find(query = {}) {
    if (this.isMongo) return MongoInventoryModel.find(query);
    return getStore('inventory').find(query);
  }

  static async findOne(query) {
    if (this.isMongo) return MongoInventoryModel.findOne(query);
    return getStore('inventory').findOne(query);
  }

  static async findById(id) {
    if (this.isMongo) return MongoInventoryModel.findById(id);
    return getStore('inventory').findById(id);
  }

  static async create(data) {
    if (this.isMongo) return MongoInventoryModel.create(data);
    return getStore('inventory').create(data);
  }

  static async insertMany(data) {
    if (this.isMongo) return MongoInventoryModel.insertMany(data);
    return getStore('inventory').insertMany(data);
  }

  static async findByIdAndUpdate(id, update, opts) {
    if (this.isMongo) return MongoInventoryModel.findByIdAndUpdate(id, update, opts);
    return getStore('inventory').findByIdAndUpdate(id, update, opts);
  }

  static async updateOne(query, update) {
    if (this.isMongo) return MongoInventoryModel.updateOne(query, update);
    return getStore('inventory').updateOne(query, update);
  }

  static async deleteMany(query) {
    if (this.isMongo) return MongoInventoryModel.deleteMany(query);
    return getStore('inventory').deleteMany(query);
  }

  static async countDocuments(query) {
    if (this.isMongo) return MongoInventoryModel.countDocuments(query);
    return getStore('inventory').countDocuments(query);
  }
}

module.exports = InventoryAdapter;
