const express = require('express');
const router = express.Router();
const { createVNPayUrl, vnpayCallback } = require('../controllers/paymentController');
const { protect } = require('../middleware/authMiddleware');
router.post('/vnpay/create', protect, createVNPayUrl);
router.get('/vnpay/callback', vnpayCallback);
module.exports = router;