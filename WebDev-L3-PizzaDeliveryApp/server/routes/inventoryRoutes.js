const express = require('express');
const router = express.Router();
const inventoryController = require('../controllers/inventoryController');
const { protect, adminOnly } = require('../middleware/auth');

router.get('/', inventoryController.getInventory);
router.put('/:id', protect, adminOnly, inventoryController.updateInventoryItem);
router.post('/check-stock', protect, adminOnly, inventoryController.runStockAudit);

module.exports = router;
