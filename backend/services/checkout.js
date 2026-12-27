const mongoose = require("mongoose");
const Product = require("../models/ProductSchema");
const Order = require("../models/OrderSchema");

class CheckoutError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function validateCart(items, shipping) {
  if (!Array.isArray(items) || !items.length) throw new CheckoutError("Your cart is empty.");
  const ids = new Set();
  for (const item of items) {
    if (typeof item?.product !== "string" || !mongoose.isObjectIdOrHexString(item.product) ||
        !Number.isSafeInteger(item.quantity) || item.quantity < 1) {
      throw new CheckoutError("Choose a valid product and a positive whole quantity.");
    }
    const id = item.product.toLowerCase();
    if (ids.has(id)) throw new CheckoutError("Combine repeated products in the cart.");
    ids.add(id);
  }
  const address = {};
  for (const field of ["address", "city", "country", "postalCode"]) {
    if (typeof shipping?.[field] !== "string" || !shipping[field].trim()) {
      throw new CheckoutError("Complete the shipping address.");
    }
    address[field] = shipping[field].trim();
  }
  return address;
}

async function checkout(user, cart) {
  const shippingInfo = validateCart(cart?.orderItems, cart?.shippingInfo);
  return mongoose.connection.transaction(async session => {
    // The driver can retry this callback. Keep all mutable state inside it.
    const groups = new Map();
    let subtotal = 0;
    for (const { product, quantity } of cart.orderItems) {
      const updated = await Product.findOneAndUpdate(
        { _id: product, stock: { $gte: quantity } },
        { $inc: { stock: -quantity } },
        { session, new: true }
      );
      if (!updated) throw new CheckoutError("An item is unavailable. Review your cart.", 409);

      const store = String(updated.store);
      if (!groups.has(store)) groups.set(store, { store, orderItems: [], paise: 0 });
      const group = groups.get(store);
      const unit = Math.round((updated.salePrice ?? updated.originalPrice) * 100);
      if (!Number.isSafeInteger(unit) || unit < 0 || !Number.isSafeInteger(subtotal + unit * quantity)) {
        throw new CheckoutError("This product's price is unavailable.", 409);
      }
      group.orderItems.push({ product, name: updated.productName, price: unit / 100, quantity });
      group.paise += unit * quantity;
      subtotal += unit * quantity;
    }

    const shipping = subtotal >= 50000 ? 0 : 4000;
    if (!Number.isFinite(cart.totalPrice) || Math.round(cart.totalPrice * 100) !== subtotal + shipping) {
      throw new CheckoutError("The total has changed. Refresh your cart before ordering.", 409);
    }

    // A seller fulfills one order. Split the single cart fee without losing a paise.
    const orders = [];
    for (const { store, orderItems, paise } of groups.values()) {
      const fee = Math.floor(shipping / groups.size) + (orders.length < shipping % groups.size ? 1 : 0);
      const order = new Order({
        user, store, shippingInfo, orderItems, itemsPrice: paise / 100,
        shippingPrice: fee / 100, totalPrice: (paise + fee) / 100,
      });
      await order.save({ session });
      orders.push(order);
    }
    return orders;
  });
}

module.exports = { checkout, CheckoutError };
