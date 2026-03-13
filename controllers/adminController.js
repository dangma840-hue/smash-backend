const asyncHandler = require('express-async-handler');
const User = require('../models/userModel');
const Order = require('../models/orderModel');
const Product = require('../models/productModel');

const getDashboardStats = asyncHandler(async (req, res) => {
  const [totalUsers, totalProducts, totalOrders, revenueData] = await Promise.all([
    User.countDocuments({ role: 'user' }),
    Product.countDocuments(),
    Order.countDocuments(),
    Order.aggregate([{ $match: { isPaid: true } }, { $group: { _id: null, total: { $sum: '$totalPrice' } } }]),
  ]);
  const last7days = await Order.aggregate([
    { $match: { createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } } },
    { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 }, revenue: { $sum: '$totalPrice' } } },
    { $sort: { _id: 1 } },
  ]);
  res.json({ success: true, data: { totalUsers, totalProducts, totalOrders, totalRevenue: revenueData[0]?.total || 0, last7days } });
});

const getAllUsers = asyncHandler(async (req, res) => {
  const users = await User.find().sort('-createdAt');
  res.json({ success: true, data: users });
});

const deleteUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) { res.status(404); throw new Error('Không tìm thấy người dùng'); }
  if (user.role === 'admin') { res.status(400); throw new Error('Không thể xóa tài khoản admin'); }
  await user.deleteOne();
  res.json({ success: true, message: 'Đã xóa người dùng' });
});

module.exports = { getDashboardStats, getAllUsers, deleteUser };