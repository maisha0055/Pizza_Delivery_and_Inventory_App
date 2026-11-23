const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DB_FILE = path.join(__dirname, '../../data/db.json');

// In-memory + persistent JSON database adapter for standalone execution
class JsonDatabase {
  constructor(filePath) {
    this.filePath = filePath;
    this.data = {
      users: [],
      inventory: [],
      pizzas: [],
      orders: [],
      notifications: []
    };
    this.init();
  }

  init() {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        this.data = JSON.parse(raw);
      } else {
        this.save();
      }
    } catch (err) {
      console.warn('⚠️ Error loading JSON DB, initializing empty store:', err.message);
      this.save();
    }
  }

  save() {
    try {
      fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch (err) {
      console.error('❌ Failed to save JSON database to disk:', err.message);
    }
  }

  getCollection(name) {
    if (!this.data[name]) {
      this.data[name] = [];
    }
    return new JsonCollection(this, name);
  }
}

class JsonCollection {
  constructor(db, collectionName) {
    this.db = db;
    this.name = collectionName;
  }

  get items() {
    if (!this.db.data[this.name]) {
      this.db.data[this.name] = [];
    }
    return this.db.data[this.name];
  }

  async find(query = {}) {
    let result = this.items.filter(item => this._matches(item, query));
    return result.map(i => ({ ...i, _id: i._id || i.id, id: i._id || i.id }));
  }

  async findOne(query = {}) {
    const item = this.items.find(item => this._matches(item, query));
    if (!item) return null;
    return { ...item, _id: item._id || item.id, id: item._id || item.id };
  }

  async findById(id) {
    const item = this.items.find(item => item._id === id || item.id === id);
    if (!item) return null;
    return { ...item, _id: item._id || item.id, id: item._id || item.id };
  }

  async create(doc) {
    const _id = doc._id || crypto.randomUUID();
    const newDoc = {
      ...doc,
      _id,
      id: _id,
      createdAt: doc.createdAt || new Date().toISOString(),
      updatedAt: doc.updatedAt || new Date().toISOString()
    };
    this.items.push(newDoc);
    this.db.save();
    return newDoc;
  }

  async insertMany(docs) {
    const created = [];
    for (const doc of docs) {
      created.push(await this.create(doc));
    }
    return created;
  }

  async updateOne(query, update) {
    const idx = this.items.findIndex(item => this._matches(item, query));
    if (idx === -1) return { matchedCount: 0, modifiedCount: 0 };

    const item = this.items[idx];
    const updated = this._applyUpdate(item, update);
    this.items[idx] = updated;
    this.db.save();
    return { matchedCount: 1, modifiedCount: 1, doc: updated };
  }

  async findByIdAndUpdate(id, update, options = { new: true }) {
    const idx = this.items.findIndex(item => item._id === id || item.id === id);
    if (idx === -1) return null;

    const updated = this._applyUpdate(this.items[idx], update);
    this.items[idx] = updated;
    this.db.save();
    return updated;
  }

  async findOneAndUpdate(query, update, options = { new: true }) {
    const idx = this.items.findIndex(item => this._matches(item, query));
    if (idx === -1) return null;

    const updated = this._applyUpdate(this.items[idx], update);
    this.items[idx] = updated;
    this.db.save();
    return updated;
  }

  async deleteMany(query = {}) {
    const initialCount = this.items.length;
    this.db.data[this.name] = this.items.filter(item => !this._matches(item, query));
    this.db.save();
    return { deletedCount: initialCount - this.db.data[this.name].length };
  }

  async countDocuments(query = {}) {
    return (await this.find(query)).length;
  }

  _matches(item, query) {
    for (const key of Object.keys(query)) {
      const qVal = query[key];
      const iVal = item[key];
      if (qVal && typeof qVal === 'object' && !Array.isArray(qVal)) {
        if (qVal.$lt !== undefined && !(iVal < qVal.$lt)) return false;
        if (qVal.$lte !== undefined && !(iVal <= qVal.$lte)) return false;
        if (qVal.$gt !== undefined && !(iVal > qVal.$gt)) return false;
        if (qVal.$gte !== undefined && !(iVal >= qVal.$gte)) return false;
        if (qVal.$ne !== undefined && iVal === qVal.$ne) return false;
        if (qVal.$in !== undefined && !qVal.$in.includes(iVal)) return false;
      } else if (key === '_id' || key === 'id') {
        if (item._id !== qVal && item.id !== qVal) return false;
      } else {
        if (iVal !== qVal) return false;
      }
    }
    return true;
  }

  _applyUpdate(original, update) {
    let result = { ...original, updatedAt: new Date().toISOString() };
    if (update.$set) {
      result = { ...result, ...update.$set };
    }
    if (update.$inc) {
      for (const [key, incVal] of Object.entries(update.$inc)) {
        result[key] = (Number(result[key]) || 0) + Number(incVal);
      }
    }
    if (!update.$set && !update.$inc) {
      result = { ...result, ...update };
    }
    return result;
  }
}

let dbInstance = null;
let activeMode = 'json';

async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (uri && uri.trim().length > 0) {
    try {
      console.log('🔄 Attempting MongoDB connection...');
      await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 2500,
        connectTimeoutMS: 2500
      });
      activeMode = 'mongodb';
      console.log('✅ Connected successfully to MongoDB instance');
      return { mode: 'mongodb' };
    } catch (err) {
      console.warn('⚠️ MongoDB connection unavailable. Switching to persistent JSON Store fallback.');
    }
  }

  if (!dbInstance) {
    dbInstance = new JsonDatabase(DB_FILE);
  }
  activeMode = 'json';
  console.log('📦 Using persistent local JSON database (Portable Mode) at data/db.json');
  return { mode: 'json', db: dbInstance };
}

function getStore(collectionName) {
  if (activeMode === 'mongodb' && mongoose.connection.readyState === 1) {
    return null; // Will use mongoose model
  }
  if (!dbInstance) {
    dbInstance = new JsonDatabase(DB_FILE);
  }
  return dbInstance.getCollection(collectionName);
}

function getActiveMode() {
  return activeMode;
}

module.exports = {
  connectDB,
  getStore,
  getActiveMode,
  JsonDatabase
};
