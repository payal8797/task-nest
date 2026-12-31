const express = require('express');
const router = express.Router();
const { getNotifications, markRead, clear, restore } = require('../controllers/notificationController');

router.get('/', getNotifications);
router.post('/read', markRead);
router.post('/clear', clear);
router.post('/restore', restore);

module.exports = router;
