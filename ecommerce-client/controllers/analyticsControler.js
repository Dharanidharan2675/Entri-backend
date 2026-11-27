const Order = require('../models/order');
const Product = require('../models/product');

// @desc    Get intelligent product recommendations (RapidMiner + Fallback Engine)
// @route   GET /api/analytics/recommendations
// @access  Private (user, admin)
const getProductRecommendations = async (req, res, next) => {
  try {
    const userId = req.user._id;

    // 1. Gather user's past orders to extract behavioral signals
    const userOrders = await Order.find({ user: userId }).populate(
      'items.product',
      'name category price tags'
    );

    const purchasedProductIds = new Set();
    const preferredCategories = {};

    userOrders.forEach((order) => {
      order.items.forEach((item) => {
        if (item.product) {
          purchasedProductIds.add(item.product._id.toString());
          const cat = item.product.category;
          preferredCategories[cat] =
            (preferredCategories[cat] || 0) + item.quantity;
        }
      });
    });

    // 2. Attempt RapidMiner AI Hub REST Process Call
    if (process.env.RAPIDMINER_API_URL) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 3000);

        const rmResponse = await fetch(process.env.RAPIDMINER_API_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: userId.toString(),
            purchasedIds: Array.from(purchasedProductIds),
            categoryWeights: preferredCategories,
          }),
          signal: controller.signal,
        });
        clearTimeout(timeout);

        if (rmResponse.ok) {
          const rmData = await rmResponse.json();
          return res.status(200).json({
            success: true,
            source: 'RapidMiner AI Hub Predictive Model',
            recommendations: rmData,
          });
        }
      } catch (rmErr) {
        // RapidMiner server offline/unreachable -> fall through to behavioral engine
      }
    }

    // 3. Predictive Behavioral Scoring Fallback (Category Affinity + Popularity)
    const sortedCategories = Object.keys(preferredCategories).sort(
      (a, b) => preferredCategories[b] - preferredCategories[a]
    );

    let recommendations = [];

    if (sortedCategories.length > 0) {
      // Recommend unpurchased products from user's top categories
      recommendations = await Product.find({
        _id: { $nin: Array.from(purchasedProductIds) },
        category: { $in: sortedCategories },
        stock: { $gt: 0 },
      }).limit(5);
    }

    // If user has no order history yet or fewer than 5 matches, fill with top available products
    if (recommendations.length < 5) {
      const existingIds = [
        ...Array.from(purchasedProductIds),
        ...recommendations.map((p) => p._id.toString()),
      ];

      const fallbackProducts = await Product.find({
        _id: { $nin: existingIds },
        stock: { $gt: 0 },
      })
        .sort({ createdAt: -1 })
        .limit(5 - recommendations.length);

      recommendations = [...recommendations, ...fallbackProducts];
    }

    res.status(200).json({
      success: true,
      source: 'Behavioral Affinity Engine (RapidMiner Ready)',
      userTopCategories: sortedCategories,
      count: recommendations.length,
      data: recommendations,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Export dataset in CSV/JSON format for RapidMiner Studio training
// @route   GET /api/analytics/export-training-data
// @access  Private/Admin
const exportRapidMinerDataset = async (req, res, next) => {
  try {
    const orders = await Order.find({})
      .populate('user', 'name email role')
      .populate('items.product', 'name category price');

    const dataset = [];
    orders.forEach((order) => {
      order.items.forEach((item) => {
        if (order.user && item.product) {
          dataset.push({
            userId: order.user._id,
            productId: item.product._id,
            productName: item.product.name,
            category: item.product.category,
            price: item.price,
            quantity: item.quantity,
            orderDate: order.createdAt,
          });
        }
      });
    });

    res.status(200).json({
      success: true,
      message: 'Training dataset ready for RapidMiner Studio FP-Growth / Collaborative Filtering',
      records: dataset.length,
      data: dataset,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProductRecommendations,
  exportRapidMinerDataset,
};