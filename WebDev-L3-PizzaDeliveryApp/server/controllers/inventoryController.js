const Inventory = require('../models/Inventory');
const { broadcastInventoryUpdate } = require('../services/socketService');
const { checkAndNotifyLowStock } = require('../services/cronService');

// @desc Get all inventory items
// @route GET /api/inventory
exports.getInventory = async (req, res, next) => {
  try {
    const items = await Inventory.find();
    res.json({
      success: true,
      count: items.length,
      inventory: items
    });
  } catch (err) {
    next(err);
  }
};

// @desc Update single inventory item stock manually
// @route PUT /api/inventory/:id
exports.updateInventoryItem = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { stock, threshold, isAvailable, price } = req.body;

    const existing = await Inventory.findById(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Inventory item not found' });
    }

    const updateFields = {};
    if (stock !== undefined) updateFields.stock = Number(stock);
    if (threshold !== undefined) updateFields.threshold = Number(threshold);
    if (isAvailable !== undefined) updateFields.isAvailable = Boolean(isAvailable);
    if (price !== undefined) updateFields.price = Number(price);

    const updated = await Inventory.findByIdAndUpdate(id, { $set: updateFields }, { new: true });

    // Broadcast change in real-time
    broadcastInventoryUpdate(updated);

    // If stock fell below threshold, trigger notification check
    if (updated.stock <= (updated.threshold || 20)) {
      checkAndNotifyLowStock();
    }

    res.json({
      success: true,
      message: 'Inventory item updated successfully',
      item: updated
    });
  } catch (err) {
    next(err);
  }
};

// @desc Trigger manual stock audit / cron check
// @route POST /api/inventory/check-stock
exports.runStockAudit = async (req, res, next) => {
  try {
    const result = await checkAndNotifyLowStock();
    res.json({
      success: true,
      message: 'Stock check executed',
      result
    });
  } catch (err) {
    next(err);
  }
};
