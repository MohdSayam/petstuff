const mongoose = require("mongoose");
const Order = require("../models/OrderSchema");
const Product = require("../models/ProductSchema");
const Store = require("../models/StoreSchema");
const { checkout, CheckoutError } = require("../services/checkout");

async function createOrder(req, res) {
  try {
    const orders = await checkout(req.user._id, req.body);
    res.status(201).json({ success: true, orders, order: orders[0] });
  } catch (error) {
    if (!(error instanceof CheckoutError)) throw error;
    res.status(error.status).json({ success: false, message: error.message });
  }
}

async function getSingleOrder(req, res) {
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id })
    .populate("orderItems.product", "images productName");
  if (!order) return res.status(404).json({ message: "Order not found" });
  res.json({ success: true, order });
}

function pagination(query) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 10));
  return { page, limit, skip: (page - 1) * limit };
}

async function myOrders(req, res) {
  const { page, limit, skip } = pagination(req.query);
  const filter = { user: req.user._id };
  const totalOrders = await Order.countDocuments(filter);
  const orders = await Order.find(filter).sort({ createdAt: -1, _id: -1 })
    .skip(skip).limit(limit).populate("orderItems.product", "images productName");
  res.json({ success: true, orders, totalOrders, totalPages: Math.ceil(totalOrders / limit), currentPage: page });
}

async function sellerFilter(owner) {
  const store = await Store.findOne({ owner }).select("_id");
  if (!store) return null;
  // Old orders lack a store ID. Only expose an old order if every item belongs to this store.
  const ids = await Product.distinct("_id", { store: store._id });
  return { $or: [
    { store: store._id },
    { store: null, "orderItems.0": { $exists: true },
      orderItems: { $not: { $elemMatch: { product: { $nin: ids } } } } },
  ] };
}

async function getStoreOrders(req, res) {
  const filter = await sellerFilter(req.user._id);
  if (!filter) return res.status(404).json({ message: "Store not found" });
  if (req.query.status && req.query.status !== "All") filter.orderStatus = String(req.query.status);
  const { page, limit, skip } = pagination(req.query);
  const [summary] = await Order.aggregate([
    { $match: filter },
    { $group: { _id: null, count: { $sum: 1 }, amount: { $sum: "$totalPrice" } } },
  ]);
  const totalOrdersCount = summary?.count || 0;
  const orders = await Order.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit)
    .populate("user", "name email").populate("orderItems.product", "images productName");
  res.json({ success: true, totalOrdersCount, currentPage: page,
    totalPages: Math.ceil(totalOrdersCount / limit), totalAmount: summary?.amount || 0, orders });
}

async function cancelOrder(filter, res) {
  const order = await mongoose.connection.transaction(async session => {
    // The status condition makes repeated cancellations safe.
    const cancelled = await Order.findOneAndUpdate(
      { ...filter, orderStatus: { $in: ["Pending", "Processing"] } },
      { $set: { orderStatus: "Cancelled" } }, { new: true, session }
    );
    if (!cancelled) return null;
    for (const item of cancelled.orderItems) {
      await Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } }, { session });
    }
    return cancelled;
  });
  if (!order) return res.status(409).json({ message: "This order cannot be cancelled." });
  res.json({ success: true, message: "Order cancelled", order });
}

function cancelMyOrder(req, res) {
  return cancelOrder({ _id: req.params.id, user: req.user._id }, res);
}

async function updateOrderStatus(req, res) {
  const filter = await sellerFilter(req.user._id);
  if (!filter) return res.status(404).json({ message: "Store not found" });
  filter._id = req.params.id;
  const status = req.body?.status;
  if (status === "Cancelled") return cancelOrder(filter, res);
  const transitions = { Processing: ["Pending"], Shipped: ["Processing"], Delivered: ["Shipped"] };
  if (typeof status !== "string" || !Object.hasOwn(transitions, status)) {
    return res.status(400).json({ message: "Unknown status" });
  }
  filter.orderStatus = { $in: transitions[status] };
  const update = { orderStatus: status };
  if (status === "Delivered") update.deliveredAt = new Date();
  const order = await Order.findOneAndUpdate(filter, { $set: update }, { new: true });
  if (!order) return res.status(409).json({ message: "This order cannot move to that status." });
  res.json({ success: true, order });
}

async function deleteOrder(req, res) {
  const filter = await sellerFilter(req.user._id);
  if (!filter) return res.status(404).json({ message: "Store not found" });
  const order = await Order.findOneAndDelete({
    ...filter, _id: req.params.id, orderStatus: { $in: ["Delivered", "Cancelled"] }
  });
  if (!order) return res.status(404).json({ message: "No completed order found" });
  res.json({ success: true, message: "Order deleted" });
}

module.exports = { createOrder, getSingleOrder, myOrders, getStoreOrders,
  updateOrderStatus, deleteOrder, cancelMyOrder };
