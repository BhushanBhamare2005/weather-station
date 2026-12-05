const express = require('express');
const controller = require('../controllers/weatherController');

const router = express.Router();
router.get('/current', controller.current);
router.get('/forecast', controller.forecast);
router.get('/history', controller.history);

module.exports = router;