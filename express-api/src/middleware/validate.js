'use strict';
const { z } = require('zod');

/**
 * Zod validation middleware factory.
 * Usage: router.post('/path', validate(MyZodSchema), handler)
 */
function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const errors = result.error.errors.map((e) => ({
        field: e.path.join('.'),
        message: e.message,
      }));
      return res.status(400).json({ message: 'Validation failed', errors });
    }
    // Replace req[source] with the parsed (sanitized) data
    req[source] = result.data;
    next();
  };
}

module.exports = { validate, z };

