/**
 * middleware/validate.js
 * express-validator helper — call after defining validation chains.
 * Returns 400 with field-level errors if validation fails.
 */

const { validationResult } = require('express-validator');

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      error: 'Validation failed',
      fields: errors.array().reduce((acc, e) => {
        acc[e.path] = e.msg;
        return acc;
      }, {}),
    });
  }
  next();
};

module.exports = validate;
