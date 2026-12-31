const express = require('express');
const router = express.Router();
const team = require('../controllers/teamController');

router.get('/me', team.getMe);
router.put('/me', team.updateMe);

router.post('/teams', team.createTeam);
router.get('/teams/:id', team.loadTeam, team.getTeam);
router.put('/teams/:id', team.loadTeam, team.requireAdmin, team.renameTeam);
router.put('/teams/:id/statuses', team.loadTeam, team.requireAdmin, team.updateStatuses);
router.post('/teams/:id/labels', team.loadTeam, team.addLabel);
router.put('/teams/:id/labels/:key', team.loadTeam, team.requireAdmin, team.updateLabel);
router.delete('/teams/:id/labels/:key', team.loadTeam, team.requireAdmin, team.deleteLabel);
router.delete('/teams/:id', team.loadTeam, team.requireAdmin, team.deleteTeam);
router.post('/teams/:id/invite', team.loadTeam, team.requireAdmin, team.createInvite);
router.put('/teams/:id/members/:userId', team.loadTeam, team.requireAdmin, team.updateMemberRole);
router.delete('/teams/:id/members/:userId', team.loadTeam, team.removeMember);

router.get('/invites/:token', team.getInvite);
router.post('/invites/:token/accept', team.acceptInvite);

module.exports = router;
