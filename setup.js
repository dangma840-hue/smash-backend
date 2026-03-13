const fs = require("fs");
const path = require("path");

const files = {
  "config/db.js": `const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ MongoDB Connected: ' + conn.connection.host);
  } catch (error) {
    console.error('❌ MongoDB Error: ' + error.message);
    process.exit(1);
  }
};

module.exports = connectDB;`,

  "config/cloudinary.js": `const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const multer = require('multer');

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const storage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: 'smash-store/products',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
  },
});

const upload = multer({ storage });
module.exports = { cloudinary, upload };`,

  "utils/generateToken.js": `const jwt = require('jsonwebtoken');

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '30d',
  });
};

module.exports = generateToken;`,

  "middleware/errorMiddleware.js": `const notFound = (req, res, next) => {
  const error = new Error('Không tìm thấy: ' + req.originalUrl);
  res.status(404);
  next(error);
};

const errorHandler = (err, req, res, next) => {
  const statusCode = res.statusCode === 200 ? 500 : res.statusCode;
  res.status(statusCode).json({
    success: false,
    message: err.message,
    stack: process.env.NODE_ENV === 'production' ? null : err.stack,
  });
};

module.exports = { notFound, errorHandler };`,

  "middleware/authMiddleware.js": `const jwt = require('jsonwebtoken');
const asyncHandler = require('express-async-handler');
const User = require('../models/userModel');

const protect = asyncHandler(async (req, res, next) => {
  let token;
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }
  if (!token) { res.status(401); throw new Error('Bạn chưa đăng nhập'); }
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = await User.findById(decoded.id).select('-password');
    if (!req.user) { res.status(401); throw new Error('Tài khoản không tồn tại'); }
    next();
  } catch (err) { res.status(401); throw new Error('Token không hợp lệ'); }
});

const admin = (req, res, next) => {
  if (req.user && req.user.role === 'admin') return next();
  res.status(403); throw new Error('Bạn không có quyền admin');
};

module.exports = { protect, admin };`,

  "models/userModel.js": `const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name:     { type: String, required: true, trim: true },
  email:    { type: String, required: true, unique: true, lowercase: true },
  password: { type: String, required: true, minlength: 6, select: false },
  phone:    { type: String, default: '' },
  address:  { street: String, city: String, district: String },
  role:     { type: String, enum: ['user', 'admin'], default: 'user' },
  avatar:   { type: String, default: '' },
}, { timestamps: true });

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);`,

  "models/productModel.js": `const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
  user:    { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name:    { type: String, required: true },
  rating:  { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, required: true },
}, { timestamps: true });

const productSchema = new mongoose.Schema({
  name:         { type: String, required: true, trim: true },
  brand:        { type: String, required: true },
  category:     { type: String, required: true, enum: ['vot','giay','cau','quan-ao','balo-tui','phu-kien'] },
  description:  { type: String, required: true },
  price:        { type: Number, required: true, min: 0 },
  salePrice:    { type: Number, default: 0 },
  images:       [{ type: String }],
  countInStock: { type: Number, required: true, default: 0 },
  reviews:      [reviewSchema],
  rating:       { type: Number, default: 0 },
  numReviews:   { type: Number, default: 0 },
  isFeatured:   { type: Boolean, default: false },
  specs: { weight: String, balance: String, stiffness: String, material: String },
}, { timestamps: true });

productSchema.methods.calcAverageRating = function () {
  if (this.reviews.length === 0) { this.rating = 0; this.numReviews = 0; }
  else {
    this.rating = this.reviews.reduce((acc, r) => acc + r.rating, 0) / this.reviews.length;
    this.numReviews = this.reviews.length;
  }
};

module.exports = mongoose.model('Product', productSchema);`,

  "models/orderModel.js": `const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
  product:  { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  name:     { type: String, required: true },
  image:    String,
  price:    { type: Number, required: true },
  quantity: { type: Number, required: true, min: 1 },
});

const orderSchema = new mongoose.Schema({
  user:            { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  items:           [orderItemSchema],
  shippingAddress: { fullName: String, phone: String, street: String, district: String, city: String },
  paymentMethod:   { type: String, enum: ['cod','vnpay','momo'], required: true },
  paymentResult:   { status: String, transId: String, updateTime: String },
  itemsPrice:      { type: Number, required: true },
  shippingPrice:   { type: Number, required: true, default: 0 },
  totalPrice:      { type: Number, required: true },
  status:          { type: String, enum: ['pending','confirmed','shipping','delivered','cancelled'], default: 'pending' },
  isPaid:          { type: Boolean, default: false },
  paidAt:          Date,
  isDelivered:     { type: Boolean, default: false },
  deliveredAt:     Date,
  note:            { type: String, default: '' },
}, { timestamps: true });

module.exports = mongoose.model('Order', orderSchema);`,

  "controllers/authController.js": `const asyncHandler = require('express-async-handler');
const User = require('../models/userModel');
const generateToken = require('../utils/generateToken');

const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone } = req.body;
  const exists = await User.findOne({ email });
  if (exists) { res.status(400); throw new Error('Email đã được sử dụng'); }
  const user = await User.create({ name, email, password, phone });
  res.status(201).json({ success: true, data: { _id: user._id, name: user.name, email: user.email, role: user.role, token: generateToken(user._id) } });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.matchPassword(password))) { res.status(401); throw new Error('Email hoặc mật khẩu không đúng'); }
  res.json({ success: true, data: { _id: user._id, name: user.name, email: user.email, role: user.role, token: generateToken(user._id) } });
});

const getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  res.json({ success: true, data: user });
});

const updateMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  user.name = req.body.name || user.name;
  user.phone = req.body.phone || user.phone;
  user.address = req.body.address || user.address;
  if (req.body.password) user.password = req.body.password;
  const updated = await user.save();
  res.json({ success: true, data: { _id: updated._id, name: updated.name, email: updated.email, token: generateToken(updated._id) } });
});

module.exports = { register, login, getMe, updateMe };`,

  "controllers/productController.js": `const asyncHandler = require('express-async-handler');
const Product = require('../models/productModel');

const getProducts = asyncHandler(async (req, res) => {
  const pageSize = Number(req.query.limit) || 12;
  const page = Number(req.query.page) || 1;
  const filter = {};
  if (req.query.category) filter.category = req.query.category;
  if (req.query.brand) filter.brand = req.query.brand;
  if (req.query.featured) filter.isFeatured = true;
  if (req.query.keyword) filter.$or = [{ name: { $regex: req.query.keyword, $options: 'i' } }, { brand: { $regex: req.query.keyword, $options: 'i' } }];
  if (req.query.minPrice || req.query.maxPrice) {
    filter.price = {};
    if (req.query.minPrice) filter.price.$gte = Number(req.query.minPrice);
    if (req.query.maxPrice) filter.price.$lte = Number(req.query.maxPrice);
  }
  const total = await Product.countDocuments(filter);
  const products = await Product.find(filter).sort(req.query.sort || '-createdAt').skip(pageSize * (page - 1)).limit(pageSize);
  res.json({ success: true, total, pages: Math.ceil(total / pageSize), page, data: products });
});

const getProductById = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id).populate('reviews.user', 'name avatar');
  if (!product) { res.status(404); throw new Error('Không tìm thấy sản phẩm'); }
  res.json({ success: true, data: product });
});

const createProduct = asyncHandler(async (req, res) => {
  const product = await Product.create(req.body);
  res.status(201).json({ success: true, data: product });
});

const updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!product) { res.status(404); throw new Error('Không tìm thấy sản phẩm'); }
  res.json({ success: true, data: product });
});

const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) { res.status(404); throw new Error('Không tìm thấy sản phẩm'); }
  res.json({ success: true, message: 'Đã xóa sản phẩm' });
});

const addReview = asyncHandler(async (req, res) => {
  const { rating, comment } = req.body;
  const product = await Product.findById(req.params.id);
  if (!product) { res.status(404); throw new Error('Không tìm thấy sản phẩm'); }
  const alreadyReviewed = product.reviews.find(r => r.user.toString() === req.user._id.toString());
  if (alreadyReviewed) { res.status(400); throw new Error('Bạn đã đánh giá sản phẩm này rồi'); }
  product.reviews.push({ user: req.user._id, name: req.user.name, rating, comment });
  product.calcAverageRating();
  await product.save();
  res.status(201).json({ success: true, message: 'Đánh giá thành công' });
});

module.exports = { getProducts, getProductById, createProduct, updateProduct, deleteProduct, addReview };`,

  "controllers/orderController.js": `const asyncHandler = require('express-async-handler');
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

module.exports = { createOrder, getMyOrders, getOrderById, cancelOrder, getAllOrders, updateOrderStatus };`,

  "controllers/adminController.js": `const asyncHandler = require('express-async-handler');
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

module.exports = { getDashboardStats, getAllUsers, deleteUser };`,

  "controllers/paymentController.js": `const asyncHandler = require('express-async-handler');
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

module.exports = { createVNPayUrl, vnpayCallback };`,

  "routes/authRoutes.js": `const express = require('express');
const router = express.Router();
const { register, login, getMe, updateMe } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
router.post('/register', register);
router.post('/login', login);
router.get('/me', protect, getMe);
router.put('/me', protect, updateMe);
module.exports = router;`,

  "routes/productRoutes.js": `const express = require('express');
const router = express.Router();
const { getProducts, getProductById, createProduct, updateProduct, deleteProduct, addReview } = require('../controllers/productController');
const { protect, admin } = require('../middleware/authMiddleware');
router.get('/', getProducts);
router.get('/:id', getProductById);
router.post('/', protect, admin, createProduct);
router.put('/:id', protect, admin, updateProduct);
router.delete('/:id', protect, admin, deleteProduct);
router.post('/:id/reviews', protect, addReview);
module.exports = router;`,

  "routes/orderRoutes.js": `const express = require('express');
const router = express.Router();
const { createOrder, getMyOrders, getOrderById, cancelOrder, getAllOrders, updateOrderStatus } = require('../controllers/orderController');
const { protect, admin } = require('../middleware/authMiddleware');
router.post('/', protect, createOrder);
router.get('/my', protect, getMyOrders);
router.get('/', protect, admin, getAllOrders);
router.get('/:id', protect, getOrderById);
router.put('/:id/cancel', protect, cancelOrder);
router.put('/:id/status', protect, admin, updateOrderStatus);
module.exports = router;`,

  "routes/adminRoutes.js": `const express = require('express');
const router = express.Router();
const { getDashboardStats, getAllUsers, deleteUser } = require('../controllers/adminController');
const { protect, admin } = require('../middleware/authMiddleware');
router.use(protect, admin);
router.get('/stats', getDashboardStats);
router.get('/users', getAllUsers);
router.delete('/users/:id', deleteUser);
module.exports = router;`,

  "routes/paymentRoutes.js": `const express = require('express');
const router = express.Router();
const { createVNPayUrl, vnpayCallback } = require('../controllers/paymentController');
const { protect } = require('../middleware/authMiddleware');
router.post('/vnpay/create', protect, createVNPayUrl);
router.get('/vnpay/callback', vnpayCallback);
module.exports = router;`,

  "seeder.js": `const mongoose = require('mongoose');
const dotenv = require('dotenv');
dotenv.config();
const Product = require('./models/productModel');
const User = require('./models/userModel');

const products = [
  { name: 'Yonex Astrox 88D Pro', brand: 'Yonex', category: 'vot', description: 'Vợt tấn công chuyên nghiệp.', price: 5500000, salePrice: 4200000, countInStock: 20, isFeatured: true, images: [], specs: { weight: '3U', balance: 'Head Heavy', stiffness: 'Stiff', material: 'HM Graphite' } },
  { name: 'Li-Ning Axforce 90', brand: 'Li-Ning', category: 'vot', description: 'Vợt cân bằng cao cấp.', price: 4600000, salePrice: 3800000, countInStock: 15, isFeatured: true, images: [] },
  { name: 'Victor Thruster K 9900', brand: 'Victor', category: 'vot', description: 'Vợt phòng thủ linh hoạt.', price: 3800000, countInStock: 12, images: [] },
  { name: 'Yonex Power Cushion 65 Z3', brand: 'Yonex', category: 'giay', description: 'Giày thi đấu chuyên nghiệp.', price: 2900000, countInStock: 30, isFeatured: true, images: [] },
  { name: 'Yonex AS-50 Aerosensa', brand: 'Yonex', category: 'cau', description: 'Cầu lông lông vũ cao cấp, hộp 12 quả.', price: 500000, salePrice: 380000, countInStock: 100, isFeatured: true, images: [] },
  { name: 'Victor BR9009 Backpack', brand: 'Victor', category: 'balo-tui', description: 'Balo thể thao cao cấp.', price: 1200000, salePrice: 950000, countInStock: 18, images: [] },
  { name: 'Yonex BG80 String', brand: 'Yonex', category: 'phu-kien', description: 'Dây căng vợt độ bền cao.', price: 150000, salePrice: 120000, countInStock: 200, images: [] },
];

async function seedData() {
  await mongoose.connect(process.env.MONGO_URI);
  if (process.argv[2] === '--destroy') {
    await Product.deleteMany(); await User.deleteMany();
    console.log('🗑️  Đã xóa toàn bộ dữ liệu');
  } else {
    await Product.deleteMany();
    await Product.insertMany(products);
    const adminExists = await User.findOne({ email: 'admin@smash.vn' });
    if (!adminExists) await User.create({ name: 'Admin SMASH', email: 'admin@smash.vn', password: 'admin123456', role: 'admin' });
    console.log('✅ Đã thêm ' + products.length + ' sản phẩm');
    console.log('👤 Admin: admin@smash.vn / admin123456');
  }
  process.exit();
}

seedData().catch(err => { console.error(err); process.exit(1); });`
};

let count = 0;
for (const [filePath, content] of Object.entries(files)) {
  fs.writeFileSync(path.join(__dirname, filePath), content, "utf8");
  console.log("✅ " + filePath);
  count++;
}

console.log("\n🎉 Xong! Đã ghi " + count + " files.");
console.log("👉 Chạy tiếp: npm run dev");
