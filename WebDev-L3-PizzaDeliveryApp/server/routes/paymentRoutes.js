const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const { protect } = require('../middleware/auth');

router.post('/create-order', protect, paymentController.createRazorpayOrder);
router.post('/verify-payment', protect, paymentController.verifyPayment);

module.exports = router;
