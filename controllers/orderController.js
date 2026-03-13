const asyncHandler = require('express-async-handler');
const Order = require('../models/orderModel');
const Product = require('../models/productModel');

const createOrder = asyncHandler(async (req, res) => {
  const { items, shippingAddress, paymentMethod, note } = req.body;
  if (!items || items.length === 0) { res.status(400); throw new Error('Không có sản phẩm trong đơn hàng'); }
  const orderItems = [];
  let itemsPrice = 0;
  for (const item of items) {
    const product = await Product.findById(item.product);
    if (!product) { res.status(404); throw new Error('Sản phẩm không tồn tại'); }
    if (product.countInStock < item.quantity) { res.status(400); throw new Error(product.name + ' không đủ hàng'); }
    const price = product.salePrice > 0 ? product.salePrice : product.price;
    orderItems.push({ product: product._id, name: product.name, image: product.images[0] || '', price, quantity: item.quantity });
    itemsPrice += price * item.quantity;
    product.countInStock -= item.quantity;
    await product.save();
  }
  const shippingPrice = itemsPrice >= 500000 ? 0 : 30000;
  const order = await Order.create({ user: req.user._id, items: orderItems, shippingAddress, paymentMethod, itemsPrice, shippingPrice, totalPrice: itemsPrice + shippingPrice, note });
  res.status(201).json({ success: true, data: order });
});

const getMyOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({ user: req.user._id }).sort('-createdAt');
  res.json({ success: true, data: orders });
});

const getOrderById = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id).populate('user', 'name email');
  if (!order) { res.status(404); throw new Error('Không tìm thấy đơn hàng'); }
  if (order.user._id.toString() !== req.user._id.toString() && req.user.role !== 'admin') { res.status(403); throw new Error('Không có quyền truy cập'); }
  res.json({ success: true, data: order });
});

const cancelOrder = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) { res.status(404); throw new Error('Không tìm thấy đơn hàng'); }
  if (order.status !== 'pending') { res.status(400); throw new Error('Chỉ hủy được đơn hàng đang chờ xác nhận'); }
  for (const item of order.items) { await Product.findByIdAndUpdate(item.product, { $inc: { countInStock: item.quantity } }); }
  order.status = 'cancelled';
  await order.save();
  res.json({ success: true, message: 'Đã hủy đơn hàng' });
});

const getAllOrders = asyncHandler(async (req, res) => {
  const page = Number(req.query.page) || 1;
  const pageSize = Number(req.query.limit) || 20;
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  const total = await Order.countDocuments(filter);
  const orders = await Order.find(filter).populate('user', 'name email').sort('-createdAt').skip(pageSize * (page - 1)).limit(pageSize);
  res.json({ success: true, total, pages: Math.ceil(total / pageSize), data: orders });
});

const updateOrderStatus = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) { res.status(404); throw new Error('Không tìm thấy đơn hàng'); }
  order.status = req.body.status;
  if (req.body.status === 'delivered') { order.isDelivered = true; order.deliveredAt = Date.now(); order.isPaid = true; order.paidAt = Date.now(); }
  await order.save();
  res.json({ success: true, data: order });
});

module.exports = { createOrder, getMyOrders, getOrderById, cancelOrder, getAllOrders, updateOrderStatus };