const express = require('express');
const router = express.Router();
const {
  getUserProfile,
  updateUserProfile,
  getAllUsers,
  deleteUser,
} = require('../controllers/userProfile');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');

router
  .route('/profile')
  .get(protect, authorizeRoles('user', 'admin'), getUserProfile)
  .put(protect, authorizeRoles('user', 'admin'), updateUserProfile);

router.route('/').get(protect, authorizeRoles('admin'), getAllUsers);
router.route('/:id').delete(protect, authorizeRoles('admin'), deleteUser);

module.exports = router;