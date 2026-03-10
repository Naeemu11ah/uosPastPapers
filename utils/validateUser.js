const Joi = require("joi");
const expressError = require("./expressError");

const userBase = {
  name: Joi.string().trim().min(1).max(40).required(),
  department: Joi.string().trim().min(3).max(40).required(),
  gender: Joi.string().valid("male", "female").required(),
  profileUrl: Joi.string()
    .uri({ scheme: ["http", "https"] })
    .optional()
    .allow(""),
};

// for signup we need username & password
const signupSchema = Joi.object(
  Object.assign({}, userBase, {
    username: Joi.string().alphanum().min(5).max(30).required(),
    password: Joi.string().min(8).max(128).required(),
  }),
);
// for edit password and username are optional
const editSchema = Joi.object(
  Object.assign({}, userBase, {
    username: Joi.string().alphanum().min(5).max(30).optional(),
    password: Joi.string().min(8).max(128).optional().allow(""),
  }),
);

function validateUserSignup(req, res, next) {
  const { error } = signupSchema.validate(req.body, {
    abortEarly: false,
    stripUnknown: true,
  });
  if (error) {
    const msg = error.details.map((el) => el.message).join(", ");
    return next(new expressError(400, msg));
  }
  next();
}

function validateUserEdit(req, res, next) {
  const { error } = editSchema.validate(req.body, {
    abortEarly: false,
    stripUnknown: true,
  });
  if (error) {
    const msg = error.details.map((el) => el.message).join(", ");
    return next(new expressError(400, msg));
  }
  next();
}

module.exports = { validateUserSignup, validateUserEdit };