const express = require('express');
const router = express.Router();
const {
  getProductRecommendations,
  exportRapidMinerDataset,
} = require('../controllers/analyticsController');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');

router.get(
  '/recommendations',
  protect,
  authorizeRoles('user', 'admin'),
  getProductRecommendations
);

router.get(
  '/export-training-data',
  protect,
  authorizeRoles('admin'),
  exportRapidMinerDataset
);

module.exports = router;