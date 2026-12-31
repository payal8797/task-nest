const express = require('express');
const router = express.Router();
const discussion = require('../controllers/discussionController');
const { imageLimit } = require('../middleware/limits');

const MAX_IMAGE_SIZE = '5mb';

router.get('/tasks/:id/timeline', discussion.getTimeline);
router.post('/tasks/:id/comments', discussion.addComment);
router.put('/comments/:id', discussion.editComment);
router.delete('/comments/:id', discussion.deleteComment);

router.post('/tasks/:id/images', imageLimit, express.raw({ type: 'image/*', limit: MAX_IMAGE_SIZE }), discussion.addImage);
router.get('/images/:id', discussion.getImage);

module.exports = router;
