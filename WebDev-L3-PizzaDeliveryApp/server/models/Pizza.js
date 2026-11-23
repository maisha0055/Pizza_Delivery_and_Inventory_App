const mongoose = require('mongoose');
const { getStore, getActiveMode } = require('../config/db');

const pizzaSchema = new mongoose.Schema({
  name: { type: String, required: true },
  description: { type: String, required: true },
  price: { type: Number, required: true },
  category: { type: String, enum: ['Veg', 'Non-Veg'], default: 'Veg' },
  image: { type: String, required: true },
  base: { type: String, required: true },
  sauce: { type: String, required: true },
  cheese: { type: String, required: true },
  vegetables: [{ type: String }],
  isCustom: { type: Boolean, default: false },
  isAvailable: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now }
});

const MongoPizzaModel = mongoose.models.Pizza || mongoose.model('Pizza', pizzaSchema);

class PizzaAdapter {
  static get isMongo() {
    return getActiveMode() === 'mongodb' && mongoose.connection.readyState === 1;
  }

  static async find(query = {}) {
    if (this.isMongo) return MongoPizzaModel.find(query);
    return getStore('pizzas').find(query);
  }

  static async findById(id) {
    if (this.isMongo) return MongoPizzaModel.findById(id);
    return getStore('pizzas').findById(id);
  }

  static async create(data) {
    if (this.isMongo) return MongoPizzaModel.create(data);
    return getStore('pizzas').create(data);
  }

  static async insertMany(data) {
    if (this.isMongo) return MongoPizzaModel.insertMany(data);
    return getStore('pizzas').insertMany(data);
  }

  static async deleteMany(query) {
    if (this.isMongo) return MongoPizzaModel.deleteMany(query);
    return getStore('pizzas').deleteMany(query);
  }

  static async countDocuments(query) {
    if (this.isMongo) return MongoPizzaModel.countDocuments(query);
    return getStore('pizzas').countDocuments(query);
  }
}

module.exports = PizzaAdapter;
