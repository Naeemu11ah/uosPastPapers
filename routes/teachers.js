const express = require("express");
const asyncWrap = require("../utils/asyncWrap");
const router = express.Router();
const Teacher = require("../models/Teacher");
const Subject = require("../models/Subject");
const Image = require("../models/Image");
const { isUserLoggedIn, checkEditPermission } = require("../utils/middlewares");
const validateTeacher = require("../utils/validateTeacher");
// const DEFAULT_MALE_PIC =
//   "https://res.cloudinary.com/durkwcjdo/image/upload/v1773388648/assets/g8vziv6thar7b1znvkuq.jpg";
// const DEFAULT_FEMALE_PIC =
//   "https://res.cloudinary.com/durkwcjdo/image/upload/v1773385003/teacher-female-circular-profile-pic_e1wyxy.jpg";
// // Disabled gender-based default profile pictures — views will handle display
// // function getDefaultPic(gender) {
// //   return gender === "male" ? DEFAULT_MALE_PIC : DEFAULT_FEMALE_PIC;
// // }
function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\\]\\]/g, "\\$&");
}

// getting all teachers
router.get(
  "/",
  asyncWrap(async (req, res) => {
    let allTeachers = await Teacher.find({})
      .collation({ locale: "en", strength: 2 })
      .sort({ name: 1 });
    res.render("teachers/allTeachers.ejs", {
      allTeachers,
      title: "Teachers – UOS Past Papers",
      metaDescription:
        "Browse a list of teachers and access their subject papers.",
    });
  }),
);

// adding new teacher
router.get(
  "/new",
  isUserLoggedIn,
  asyncWrap(async (req, res) => {
    res.render("teachers/newTeacher.ejs", {
      title: "Add New Teacher – UOS Past Papers",
      metaDescription:
        "Register a new teacher so students can upload past papers.",
    });
  }),
);
router.post(
  "/new",
  isUserLoggedIn,
  validateTeacher,
  asyncWrap(async (req, res) => {
    let { name, department, gender, confirm } = req.body;
    const participant = req.user && req.user._id;
    if (!name || !name.trim()) {
      req.flash("error", "Please enter teacher name.");
      return res.redirect("/teacher/new");
    }
    name = name.trim();

    const existing = await Teacher.find({
      name: { $regex: `^${escapeRegExp(name)}$`, $options: "i" },
    });

    // If duplicates exist and user hasn't confirmed, show confirmation page
    if (existing.length > 0 && confirm !== "true") {
      return res.render("teachers/confirmAddTeacher.ejs", {
        name,
        department,
        gender,
        existing,
        title: "Confirm Teacher Addition – UOS Past Papers",
        metaDescription: "Confirm adding a teacher when duplicates are found.",
      });
    }

    let data = { name, department, gender, participant };
    await Teacher.create(data);
    req.flash("success", "Teacher added!");
    res.redirect("/teacher");
  }),
);

// teacher's subjects
router.get(
  "/:id",
  asyncWrap(async (req, res) => {
    let { id } = req.params;
    const teacher = await Teacher.findById(id);
    if (!teacher) {
      req.flash("error", "Teacher does not exist!");
      return res.redirect("/teacher");
    }
    const subjects = await Subject.find({ teacher: id })
      .collation({ locale: "en", strength: 2 })
      .sort({ title: 1 });
    res.render("teachers/teacherSubjects.ejs", {
      teacher,
      subjects,
      title: `${teacher.name} – Subjects & Papers`,
      metaDescription: `Explore subjects and papers for ${teacher.name}.`,
    });
  }),
);

// editing teacher
router.get(
  "/:id/edit",
  isUserLoggedIn,
  checkEditPermission(Teacher, { idParam: "id", ownerField: "participant" }),
  asyncWrap(async (req, res) => {
    let { id } = req.params;
    const teacher = await Teacher.findById(id);
    if (!teacher) {
      req.flash("error", "Teacher does not exist!");
      return res.redirect("/teacher");
    }
    res.render("teachers/editTeacher.ejs", {
      teacher,
      title: "Edit Teacher – UOS Past Papers",
      metaDescription: "Update teacher details such as name or department.",
    });
  }),
);
router.patch(
  "/:id/edit",
  isUserLoggedIn,
  checkEditPermission(Teacher, { idParam: "id", ownerField: "participant" }),
  validateTeacher,
  asyncWrap(async (req, res) => {
    let { id } = req.params;
    let { name, department, gender } = req.body;
    const teacher = await Teacher.findById(id);
    if (!teacher) {
      req.flash("error", "Teacher does not exist!");
      return res.redirect("/teacher");
    }
    // Gender-based profile picture updates disabled; views will handle display.
    // const oldGender = teacher.gender;
    // if (gender && gender !== oldGender) {
    //   const oldDefault = getDefaultPic(oldGender);
    //   if (!teacher.profilePic || teacher.profilePic === oldDefault) {
    //     teacher.profilePic = getDefaultPic(gender);
    //   }
    // }
    teacher.name = name;
    teacher.department = department;
    teacher.gender = gender;
    await teacher.save();
    req.flash("success", "Teacher's detail updated!");
    res.redirect(`/teacher`);
  }),
);

// delete teacher
router.delete(
  "/:id/delete",
  isUserLoggedIn,
  checkEditPermission(Teacher, { idParam: "id", ownerField: "participant" }),
  asyncWrap(async (req, res) => {
    const { id } = req.params;
    // load cloudinary (try cloudConfig first like other routes)
    let cloudinary;
    try {
      const cfg = require("../cloudConfig");
      cloudinary = cfg.cloudinary || require("cloudinary").v2;
    } catch (e) {
      cloudinary = require("cloudinary").v2;
    }

    const teacher = await Teacher.findById(id);
    if (!teacher) {
      req.flash("error", "Teacher does not exist!");
      return res.redirect("/teacher");
    }

    // Find and remove all Image docs for this teacher (and their files on Cloudinary)
    const images = await Image.find({ teacher: id });

    const extractPublicIdFromUrl = (url) => {
      if (!url) return null;
      const m = url.match(/\/upload\/(?:v\d+\/)??(.+)\.[a-zA-Z0-9]+(?:$|\?)/);
      return m ? m[1] : null;
    };

    for (const doc of images || []) {
      for (const img of doc.images || []) {
        try {
          if (typeof img === "string") {
            const publicId = extractPublicIdFromUrl(img);
            if (publicId) await cloudinary.uploader.destroy(publicId);
          } else if (img && img.filename) {
            await cloudinary.uploader.destroy(img.filename);
          } else if (img && img.url) {
            const publicId = extractPublicIdFromUrl(img.url);
            if (publicId) await cloudinary.uploader.destroy(publicId);
          }
        } catch (err) {
          console.log("Cloudinary delete error:", err);
        }
      }
      try {
        await Image.findByIdAndDelete(doc._id);
      } catch (err) {
        console.log("Error deleting Image doc:", err);
      }
    }

    // Delete all subjects belonging to this teacher
    try {
      await Subject.deleteMany({ teacher: id });
    } catch (err) {
      console.log("Error deleting subjects:", err);
    }

    // Finally delete the teacher
    try {
      await Teacher.findByIdAndDelete(id);
    } catch (err) {
      console.log("Error deleting teacher:", err);
      req.flash("error", "Failed to delete teacher.");
      return res.redirect("/teacher");
    }

    req.flash(
      "success",
      "Teacher and all related subjects and papers deleted!",
    );
    return res.redirect("/teacher");
  }),
);

module.exports = router;
