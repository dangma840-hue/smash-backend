const asyncHandler = require('express-async-handler');
const crypto = require('crypto');
const Order = require('../models/orderModel');

function sortObject(obj) {
  return Object.keys(obj).sort().reduce((r, k) => { r[k] = obj[k]; return r; }, {});
}

const createVNPayUrl = asyncHandler(async (req, res) => {
  const { orderId } = req.body;
  const order = await Order.findById(orderId);
  if (!order) { res.status(404); throw new Error('Không tìm thấy đơn hàng'); }
  const createDate = new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
  let params = sortObject({
    vnp_Version: '2.1.0', vnp_Command: 'pay', vnp_TmnCode: process.env.VNPAY_TMN_CODE,
    vnp_Amount: order.totalPrice * 100, vnp_CreateDate: createDate, vnp_CurrCode: 'VND',
    vnp_IpAddr: req.ip || '127.0.0.1', vnp_Locale: 'vn',
    vnp_OrderInfo: 'Thanh toan don hang ' + orderId, vnp_OrderType: 'other',
    vnp_ReturnUrl: process.env.VNPAY_RETURN_URL, vnp_TxnRef: orderId.toString(),
  });
  const signData = new URLSearchParams(params).toString();
  const hmac = crypto.createHmac('sha512', process.env.VNPAY_HASH_SECRET);
  params.vnp_SecureHash = hmac.update(Buffer.from(signData, 'utf-8')).digest('hex');
  res.json({ success: true, paymentUrl: process.env.VNPAY_URL + '?' + new URLSearchParams(params).toString() });
});

const vnpayCallback = asyncHandler(async (req, res) => {
  const params = { ...req.query };
  const secureHash = params.vnp_SecureHash;
  delete params.vnp_SecureHash; delete params.vnp_SecureHashType;
  const signData = new URLSearchParams(sortObject(params)).toString();
  const hmac = crypto.createHmac('sha512', process.env.VNPAY_HASH_SECRET);
  const signed = hmac.update(Buffer.from(signData, 'utf-8')).digest('hex');
  if (secureHash !== signed) return res.status(400).json({ success: false, message: 'Chữ ký không hợp lệ' });
  if (params.vnp_ResponseCode === '00') {
    const order = await Order.findById(params.vnp_TxnRef);
    if (order) { order.isPaid = true; order.paidAt = Date.now(); order.paymentResult = { status: 'SUCCESS', transId: params.vnp_TransactionNo, updateTime: params.vnp_PayDate }; await order.save(); }
    res.json({ success: true, message: 'Thanh toán thành công' });
  } else { res.status(400).json({ success: false, message: 'Thanh toán thất bại' }); }
});

module.exports = { createVNPayUrl, vnpayCallback };