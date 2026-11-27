const express = require('express');
const router = express.Router();
const {
  createOrder,
  getMyOrders,
  getAllOrders,
  updateOrderStatus,
  deleteOrder,
} = require('../controllers/orderController');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');

router
  .route('/')
  .post(protect, authorizeRoles('user', 'admin'), createOrder)
  .get(protect, authorizeRoles('admin'), getAllOrders);

router.get('/my-orders', protect, authorizeRoles('user', 'admin'), getMyOrders);

router.put('/:id/status', protect, authorizeRoles('admin'), updateOrderStatus);

router.delete('/:id', protect, authorizeRoles('user', 'admin'), deleteOrder);

module.exports = router;