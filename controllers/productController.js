const asyncHandler = require('express-async-handler');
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

module.exports = { getProducts, getProductById, createProduct, updateProduct, deleteProduct, addReview };