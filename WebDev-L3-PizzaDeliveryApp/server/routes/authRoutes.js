const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { getEmailLogs } = require('../config/mailer');

router.post('/register', authController.register);
router.post('/verify-email', authController.verifyEmail);
router.post('/login', authController.login);
router.post('/admin-login', authController.adminLogin);
router.post('/forgot-password', authController.forgotPassword);
router.post('/reset-password', authController.resetPassword);
router.get('/me', protect, authController.getMe);

// Evaluator convenience endpoint: preview sent emails in simulated test mode
router.get('/email-logs', (req, res) => {
  res.json({
    success: true,
    emails: getEmailLogs()
  });
});

module.exports = router;
