const express = require('express');
const router = express.Router();
const discussion = require('../controllers/discussionController');
const { uploadLimit } = require('../middleware/limits');

const MAX_IMAGE_SIZE = '5mb';
const MAX_FILE_SIZE = '10mb';

router.get('/tasks/:id/timeline', discussion.getTimeline);
router.post('/tasks/:id/comments', discussion.addComment);
router.put('/comments/:id', discussion.editComment);
router.delete('/comments/:id', discussion.deleteComment);

router.post('/tasks/:id/images', uploadLimit, express.raw({ type: 'image/*', limit: MAX_IMAGE_SIZE }), discussion.addImage);
router.get('/images/:id', discussion.getImage);

router.post('/tasks/:id/files', uploadLimit, express.raw({ type: 'application/octet-stream', limit: MAX_FILE_SIZE }), discussion.addFile);
router.get('/files/:id', discussion.getFile);
router.delete('/files/:id', discussion.deleteFile);

module.exports = router;
