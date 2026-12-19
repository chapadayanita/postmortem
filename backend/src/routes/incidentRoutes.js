const express = require('express');
const {
  listIncidents,
  getIncidentById,
  createIncident,
  updateIncident,
  deleteIncident,
  addTimelineEntry,
  addActionItem,
  toggleActionItem,
} = require('../controllers/incidentController');

const router = express.Router();

router.get('/', listIncidents);
router.post('/', createIncident);
router.get('/:id', getIncidentById);
router.put('/:id', updateIncident);
router.delete('/:id', deleteIncident);

router.post('/:id/timeline', addTimelineEntry);
router.post('/:id/actions', addActionItem);
router.patch('/:id/actions/:actionId', toggleActionItem);

module.exports = router;
