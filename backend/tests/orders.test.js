const { after, before, beforeEach, test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { MongoMemoryReplSet } = require('mongodb-memory-server-core');
const User = require('../models/UserSchema');
const Store = require('../models/StoreSchema');
const Product = require('../models/ProductSchema');
const Order = require('../models/OrderSchema');

let db, server, buyer, seller, other, first, second;
const shippingInfo = { address: 'Test street', city: 'Test city', postalCode: '000000', country: 'India' };

before(async () => {
  db = await MongoMemoryReplSet.create({ replSet: { count: 1, ip: '127.0.0.1' } });
  process.env.MONGO_URI = db.getUri('test');
  process.env.JWT_SECRET = 'local-test-only';
  process.env.CLOUDINARY_URL = 'cloudinary://test:test@demo';
  process.env.DOTENV_CONFIG_PATH = require('node:os').devNull;
  const app = require('../server');
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const health = await fetch(`http://127.0.0.1:${server.address().port}/api/health`);
  assert.equal(health.status, 200);
  await Promise.all([User.init(), Store.init(), Product.init(), Order.init()]);
  [buyer, seller, other] = await User.create(['customer', 'admin', 'admin'].map((role, i) =>
    ({ role, name: 'User ' + i, email: i + '@example.org', isVerified: true })));
  const stores = await Store.create([seller, other].map((owner, i) =>
    ({ owner: owner._id, name: 'Store ' + i, description: 'Test' })));
  [first, second] = await Product.create(stores.map((store, i) => ({
    productName: i ? 'Leash' : 'Collar', description: 'Test', store: store._id,
    originalPrice: i ? 99.95 : 100, discountPercentage: i ? 0 : 10, stock: 10,
    animalType: 'Dog', productType: 'Accessories',
  })));
});

beforeEach(async () => {
  await Order.deleteMany({});
  await Product.updateMany({}, { stock: 10 });
});

after(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
  await mongoose.disconnect();
  if (db) await db.stop();
});

async function request(user, path, method = 'GET', body) {
  const token = jwt.sign({ user: { id: user.id } }, process.env.JWT_SECRET);
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/${path}`, {
    method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify(body),
  });
  return { status: response.status, data: await response.json() };
}

function order(lines, totalPrice) {
  const orderItems = lines.map(([product, quantity]) => ({ product: product.id, quantity }));
  return request(buyer, 'orders/create', 'POST', { shippingInfo, orderItems, totalPrice });
}

async function stock(item) {
  return (await Product.findById(item.id)).stock;
}

test('store price, quantity, shipping and sales agree', async () => {
  const { status, data } = await order([[first, 3]], 310);
  assert.equal(status, 201);
  assert.equal(data.order.itemsPrice, 270);
  assert.equal(data.order.shippingPrice, 40);
  assert.equal(await stock(first), 7);
  const { data: stats } = await request(seller, 'store/analytics');
  assert.equal(stats.sales.totalRevenue, 270);
  assert.equal(stats.sales.monthlyBreakdown[0].revenue, 270);
});

test('insufficient second item rolls back the whole cart', async () => {
  assert.equal((await order([[first, 1], [second, 11]], 1189.45)).status, 409);
  assert.equal(await stock(first), 10);
  assert.equal(await Order.countDocuments(), 0);
});

test('stale total and invalid quantities never reduce stock', async () => {
  assert.equal((await order([[first, 1]], 140)).status, 409);
  for (const qty of [0, -1, 1.5]) assert.equal((await order([[first, qty]], 130)).status, 400);
  assert.equal(await stock(first), 10);
});

test('two requests racing for the last unit produce one order', async () => {
  await Product.updateOne({ _id: first.id }, { stock: 1 });
  const results = await Promise.all([order([[first, 1]], 130), order([[first, 1]], 130)]);
  assert.deepEqual(results.map(r => r.status).sort(), [201, 409]);
  assert.equal(await stock(first), 0);
  assert.equal(await Order.countDocuments(), 1);
});

test('stores fulfill independently while sharing a single cart fee', async () => {
  const { data } = await order([[first, 1], [second, 1]], 229.95);
  assert.equal(data.orders.length, 2);
  assert.deepEqual(data.orders.map(o => o.totalPrice), [110, 119.95]);
  for (const [i, owner] of [seller, other].entries()) {
    const { data: page } = await request(owner, 'orders/admin/store');
    assert.deepEqual(page.orders.map(o => o._id), [data.orders[i]._id]);
  }
  const path = 'orders/admin/' + data.orders[0]._id + '/status';
  assert.equal((await request(other, path, 'PUT', {status:'Shipped'})).status, 409);
  assert.equal((await request(seller, path, 'PUT', {status:'Shipped'})).status, 200);
  assert.equal((await Order.findById(data.orders[1]._id)).orderStatus, 'Processing');
});

test('cancellation returns stock once and removes sales from the chart', async () => {
  const { data } = await order([[first, 6]], 540);
  assert.equal(data.order.shippingPrice, 0);
  const path = 'orders/user/' + data.order._id + '/status';
  assert.equal((await request(buyer, path, 'PUT')).status, 200);
  assert.equal((await request(buyer, path, 'PUT')).status, 409);
  assert.equal(await stock(first), 10);
  assert.equal((await request(seller, 'store/analytics')).data.sales.totalRevenue, 0);
});
