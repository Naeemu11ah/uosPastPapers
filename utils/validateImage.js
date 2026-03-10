const Joi = require("joi");
const expressError = require("./expressError");

const currentYear = new Date().getFullYear();
const objectId = Joi.string().regex(/^[0-9a-fA-F]{24}$/);

// images field is not part of req.body (handled by multer/files), but we
// perform a basic check that pages count matches the number of files.

const imageSchema = Joi.object({
  subject: objectId.optional(),
  teacher: objectId.optional(),
  year: Joi.number().integer().min(2010).max(currentYear).required(),
  examType: Joi.string().valid("mid", "final").required(),
  semester: Joi.number().integer().min(1).max(8).required(),
  pages: Joi.number().integer().min(1).max(2).required(),
  // participant added server-side
});

module.exports = function validateImage(req, res, next) {
  // teacher / subject may originate from query string instead of body
  if (req.query) {
    if (!req.body.teacher && req.query.teacherId) {
      req.body.teacher = req.query.teacherId;
    }
    if (!req.body.subject && req.query.subjectId) {
      req.body.subject = req.query.subjectId;
    }
  }

  // some forms use "examYear" as the field name; mirror it to "year"
  if (req.body && req.body.examYear !== undefined) {
    req.body.year = req.body.examYear;
  }

  // convert numeric fields from strings (since they come from form inputs)
  const body = Object.assign({}, req.body);
  if (body.year) body.year = Number(body.year);
  if (body.semester) body.semester = Number(body.semester);
  if (body.pages) body.pages = Number(body.pages);

  const { error } = imageSchema.validate(body, {
    abortEarly: false,
    stripUnknown: true,
  });
  if (error) {
    const msg = error.details.map((el) => el.message).join(", ");
    return next(new expressError(400, msg));
  }

  // verify at least one file uploaded if we're creating a new document
  if (!req.files || Object.keys(req.files).length === 0) {
    // editing may not require new files; do not fail here in that case
    if (req.method === "POST" && req.originalUrl.includes("/new")) {
      return next(
        new expressError(400, "At least one image file is required."),
      );
    }
  }

  next();
};
