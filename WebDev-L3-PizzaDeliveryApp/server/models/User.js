const mongoose = require('mongoose');
const { getStore, getActiveMode } = require('../config/db');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  isVerified: { type: Boolean, default: false },
  verificationToken: { type: String },
  resetPasswordToken: { type: String },
  resetPasswordExpires: { type: Date },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const MongoUserModel = mongoose.models.User || mongoose.model('User', userSchema);

class UserAdapter {
  static get isMongo() {
    return getActiveMode() === 'mongodb' && mongoose.connection.readyState === 1;
  }

  static async find(query) {
    if (this.isMongo) return MongoUserModel.find(query);
    return getStore('users').find(query);
  }

  static async findOne(query) {
    if (this.isMongo) return MongoUserModel.findOne(query);
    return getStore('users').findOne(query);
  }

  static async findById(id) {
    if (this.isMongo) return MongoUserModel.findById(id);
    return getStore('users').findById(id);
  }

  static async create(data) {
    if (this.isMongo) return MongoUserModel.create(data);
    return getStore('users').create(data);
  }

  static async findByIdAndUpdate(id, update, opts) {
    if (this.isMongo) return MongoUserModel.findByIdAndUpdate(id, update, opts);
    return getStore('users').findByIdAndUpdate(id, update, opts);
  }

  static async findOneAndUpdate(query, update, opts) {
    if (this.isMongo) return MongoUserModel.findOneAndUpdate(query, update, opts);
    return getStore('users').findOneAndUpdate(query, update, opts);
  }

  static async deleteMany(query) {
    if (this.isMongo) return MongoUserModel.deleteMany(query);
    return getStore('users').deleteMany(query);
  }

  static async countDocuments(query) {
    if (this.isMongo) return MongoUserModel.countDocuments(query);
    return getStore('users').countDocuments(query);
  }
}

module.exports = UserAdapter;
