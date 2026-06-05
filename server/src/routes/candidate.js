const express = require('express');
const router = express.Router();
const candidateController = require('../controllers/candidateController');
const authMiddleware = require('../middleware/authMiddleware');
const requirePaidUser = require('../middleware/requirePaidUser');

// All candidate routes are protected by auth
router.use(authMiddleware);

// Premium routes require paid subscription
router.post('/', requirePaidUser, candidateController.createCandidate);
router.get('/', requirePaidUser, candidateController.getCandidates);
router.get('/:id', requirePaidUser, candidateController.getCandidateById);
router.put('/:id', requirePaidUser, candidateController.updateCandidate);
router.delete('/:id', requirePaidUser, candidateController.deleteCandidate);

module.exports = router;
