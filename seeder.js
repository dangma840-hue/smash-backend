const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');
dns.setServers(['8.8.8.8', '8.8.4.4']);

const mongoose = require('mongoose');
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

seedData().catch(err => { console.error(err); process.exit(1); });