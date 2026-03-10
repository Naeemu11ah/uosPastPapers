const express = require("express");
const router = express.Router();
const Subject = require("../models/Subject");
const Teacher = require("../models/Teacher");
const Image = require("../models/Image");
const { cloudinary } = require("../cloudConfig");
const asyncWrap = require("../utils/asyncWrap");
const { isUserLoggedIn, checkEditPermission } = require("../utils/middlewares");
const validateSubject = require("../utils/validateSubject");
function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// adding new subject -- for a specific teacher
router.get(
  "/new/:teacherId",
  isUserLoggedIn,
  asyncWrap(async (req, res) => {
    const { teacherId } = req.params;
    res.render("subjects/newSubject", {
      teacherId,
      title: "Add Subject – UOS Past Papers",
      metaDescription: "Create a new subject for the selected teacher."
    });
  }),
);
router.post(
  "/new/:teacherId",
  isUserLoggedIn,
  validateSubject,
  asyncWrap(async (req, res) => {
    let { title } = req.body;
    const { teacherId } = req.params;
    const participant = req.user && req.user._id;
    if (!title || !title.trim()) {
      req.flash("error", "Please enter a subject name.");
      return res.redirect(`/subject/new/${teacherId}`);
    }
    title = title.trim();
    const existing = await Subject.findOne({
      teacher: teacherId,
      title: { $regex: `^${escapeRegExp(title)}$`, $options: "i" },
    });
    if (existing) {
      req.flash("error", "Subject already exists for this teacher!");
      return res.redirect(`/teacher/${teacherId}`);
    }
    await Subject.create({ title, teacher: teacherId, participant });
    req.flash("success", "Subject added!");
    res.redirect(`/teacher/${teacherId}`);
  }),
);

// subject's papers / images
router.get(
  "/:teacherId/images",
  asyncWrap(async (req, res) => {
    const { teacherId } = req.params;
    const { subjectId } = req.query;
    const teacher = await Teacher.findById(teacherId);
    if (!teacher) {
      req.flash("error", "Teacher does not exist!");
      return res.redirect("/teacher");
    }

    let subjects;
    if (subjectId) {
      // ensure the subject exists and belongs to this teacher
      const subj = await Subject.findById(subjectId);
      if (!subj || String(subj.teacher) !== String(teacherId)) {
        req.flash("error", "Subject does not exist for this teacher!");
        return res.redirect(`/teacher/${teacherId}`);
      }
      subjects = [subj];
    } else {
      subjects = await Subject.find({ teacher: teacherId });
    }

    const imagesBySubject = {};
    for (let subj of subjects) {
      const imgs = await Image.find({ subject: subj._id })
        .populate("participant")
        .sort({ year: -1 });
      imagesBySubject[subj._id] = imgs;
    }

    res.render("subjects/subjectImages", {
      teacher,
      subjects,
      imagesBySubject,
      subjectId: subjectId || null,
      title: `${teacher.name} Papers – UOS Past Papers`,
      metaDescription: `View past papers uploaded for ${teacher.name}.`,
    });
  }),
);

// editing subject
router.get(
  "/:id/edit",
  isUserLoggedIn,
  checkEditPermission(Subject, { idParam: "id", ownerField: "participant" }),
  asyncWrap(async (req, res) => {
    const { id } = req.params;
    const subject = await Subject.findById(id);
    if (!subject) {
      req.flash("error", "Subject does not exist!");
      return res.redirect("/teacher");
    }
    res.render("subjects/editSubject", {
      subject,
      title: "Edit Subject – UOS Past Papers",
      metaDescription: "Modify the subject name or details."
    });
  }),
);
router.patch(
  "/:id/edit",
  isUserLoggedIn,
  checkEditPermission(Subject, { idParam: "id", ownerField: "participant" }),
  validateSubject,
  asyncWrap(async (req, res) => {
    const { id } = req.params;
    let { title } = req.body;
    const subject = await Subject.findById(id);
    if (!subject) {
      req.flash("error", "Subject does not exist!");
      return res.redirect("/teacher");
    }
    if (!title || !title.trim()) {
      req.flash("error", "Please enter a subject name.");
      return res.redirect(`/subject/${id}/edit`);
    }
    title = title.trim();
    const conflict = await Subject.findOne({
      teacher: subject.teacher,
      _id: { $ne: id },
      title: { $regex: `^${escapeRegExp(title)}$`, $options: "i" },
    });
    if (conflict) {
      req.flash(
        "error",
        "Another subject with that name already exists for this teacher.",
      );
      return res.redirect(`/subject/${id}/edit`);
    }
    await Subject.findByIdAndUpdate(id, { title });
    req.flash("success", "Subject updated!");
    res.redirect(`/teacher/${subject.teacher}`);
  }),
);

// deleting subject
router.delete(
  "/:id/delete",
  isUserLoggedIn,
  checkEditPermission(Subject, { idParam: "id", ownerField: "participant" }),
  asyncWrap(async (req, res) => {
    const { id } = req.params;
    const subject = await Subject.findById(id);
    if (!subject) {
      req.flash("error", "Subject does not exist!");
      return res.redirect("/teacher");
    }

    // find all papers (images) for this subject
    const papers = await Image.find({ subject: id });

    // delete each image file from Cloudinary
    for (let paper of papers) {
      if (Array.isArray(paper.images)) {
        for (let img of paper.images) {
          if (img && img.filename) {
            try {
              await cloudinary.uploader.destroy(img.filename);
            } catch (err) {
              console.error("Cloudinary delete error:", err);
            }
          }
        }
      }
    }
    // remove paper documents and the subject
    await Image.deleteMany({ subject: id });
    await Subject.findByIdAndDelete(id);

    req.flash("success", "Subject and its papers deleted!");
    res.redirect(`/teacher/${subject.teacher}`);
  }),
);

module.exports = router;
