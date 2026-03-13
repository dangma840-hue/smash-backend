const mongoose = require('mongoose');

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

module.exports = mongoose.model('Order', orderSchema);