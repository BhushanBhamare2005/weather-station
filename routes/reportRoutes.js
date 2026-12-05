const express = require('express');
const controller = require('../controllers/reportController');
const { validateReport } = require('../middleware/validator');

const router = express.Router();
router.get('/', controller.list);
router.post('/', validateReport, controller.create);
router.get('/:id', controller.get);
router.put('/:id', validateReport, controller.update);
router.delete('/:id', controller.remove);

module.exports = router;