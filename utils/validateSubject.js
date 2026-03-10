const Joi = require("joi");
const expressError = require("./expressError");

// Use a simple objectid regex for mongodb ids
const objectId = Joi.string().regex(/^[0-9a-fA-F]{24}$/);

const subjectSchema = Joi.object({
  title: Joi.string().trim().min(4).max(50).required(),
  // teacher may come from URL param instead of body
  teacher: objectId.optional(),
  // participant set on server; ignore if submitted
});

module.exports = function validateSubject(req, res, next) {
  // if teacherId is passed via params (new-subject route), copy it into body
  if (req.params && req.params.teacherId && !req.body.teacher) {
    req.body.teacher = req.params.teacherId;
  }

  const { error } = subjectSchema.validate(req.body, {
    abortEarly: false,
    stripUnknown: true,
  });
  if (error) {
    const msg = error.details.map((el) => el.message).join(", ");
    return next(new expressError(400, msg));
  }
  next();
};
