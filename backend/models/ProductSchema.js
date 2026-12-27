const mongoose = require("mongoose");

const productSchema = new mongoose.Schema({
  productName: { type: String, required: true, trim: true },
  description: { type: String, required: true },
  originalPrice: { type: Number, required: true, min: 0 },
  salePrice: { type: Number }, // Calculated automatically
  discountPercentage: { type: Number, default: 0, min: 0, max: 100 },
  stock: { type: Number, required: true, min: 0, default: 0 },
  animalType: {
    type: String,
    required: true,
    enum: ["Dog", "Cat", "Bird", "Other"]
  },
  productType: {
    type: String,
    required: true,
    enum: ["Food", "Medicines", "Toys", "Accessories", "Grooming", "Snacks"]
  },
  store: { type: mongoose.Schema.ObjectId, ref: "Store", required: true },
  images: [{
    url: { type: String, required: true },
    public_id: { type: String, required: true },
  }],
  createdAt: { type: Date, default: Date.now },
});

productSchema.pre("save", function (next) {
  // If no discount, Sale Price = Original Price
  if (!this.discountPercentage || this.discountPercentage === 0) {
    this.salePrice = this.originalPrice;
    this.discountPercentage = 0;
  } else {
    // Calculate salePrice based on percentage
    // Formula: Sale Price = Original - (Original * (Discount / 100))
    const discountAmount = (this.originalPrice * this.discountPercentage) / 100;
    this.salePrice = Math.round((this.originalPrice - discountAmount) * 100) / 100;
  }
  next();
});

module.exports = mongoose.model("Product", productSchema);
