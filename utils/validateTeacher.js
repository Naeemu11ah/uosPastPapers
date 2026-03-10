const Joi = require("joi");
const expressError = require("./expressError");

// schema mirroring mongoose Teacher model
const teacherSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required(),
  department: Joi.string().trim().min(3).max(100).required(),
  gender: Joi.string().valid("male", "female").required(),
  // participant is set server-side, ignore if provided
});

module.exports = function validateTeacher(req, res, next) {
  const { error } = teacherSchema.validate(req.body, {
    abortEarly: false,
    stripUnknown: true,
  });
  if (error) {
    const msg = error.details.map((el) => el.message).join(", ");
    return next(new expressError(400, msg));
  }
  next();
};