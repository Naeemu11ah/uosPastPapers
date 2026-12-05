let User = require("../models/user");
const Teacher = require("../models/Teacher");
const Subject = require("../models/Subject");
const Image = require("../models/Image");
const cloudConfig = require("../cloudConfig");

const getProfilePicturePublicId = (profilePic) => {
  if (!profilePic) return null;
  if (typeof profilePic === "object" && profilePic.filename) {
    return profilePic.filename;
  }

  const url =
    typeof profilePic === "string" ? profilePic : profilePic.url;
  if (typeof url !== "string" || !url.includes("res.cloudinary.com/")) {
    return null;
  }

  const match = url.match(/\/upload\/(?:v\d+\/)?(.+)\.[^/.?]+(?:\?.*)?$/);
  return match ? match[1] : null;
};
// const DEFAULT_MALE_PIC =
//   "https://res.cloudinary.com/durkwcjdo/image/upload/v1773388648/assets/g8vziv6thar7b1znvkuq.jpg";
// const DEFAULT_FEMALE_PIC =
//   "https://res.cloudinary.com/durkwcjdo/image/upload/v1773385003/teacher-female-circular-profile-pic_e1wyxy.jpg";
// function getDefaultPic(gender) {
//   return gender === "male" ? DEFAULT_MALE_PIC : DEFAULT_FEMALE_PIC;
// }

module.exports.renderSignupForm = (req, res) => {
  res.render("users/signup", {
    title: "Create Account – UOS Past Papers",
    metaDescription: "Sign up to contribute exam papers to the UOS database.",
  });
};

module.exports.postingSignupForm = async (req, res, next) => {
  try {
    let { name, username, department, profileUrl, gender, password } = req.body;
    // Prefer uploaded file; fallback to profileUrl if provided.
    // If none provided, store an empty URL — view will choose gender-based
    // fallback at render time.
    let profilePic = { url: "" };
    if (req.file) {
      profilePic = { url: req.file.path, filename: req.file.filename };
    } else if (profileUrl && profileUrl.trim() !== "") {
      profilePic = { url: profileUrl.trim() };
    }
    // Auto-set role to admin for specific username
    const role = username === "adminNaeem993" ? "admin" : "user";
    let newUser = new User({
      name,
      username,
      department,
      profilePic,
      gender,
      role,
    });
    await User.register(newUser, password);
    // Do NOT auto-login after signup; just create account and redirect to user list
    req.flash("success", "Account created!");
    res.redirect("/user");
  } catch (err) {
    req.flash(
      "error",
      err && err.message ? err.message : "Account didn't created!!",
    );
    res.redirect("/signup");
  }
};

module.exports.renderLoginForm = (req, res) => {
  res.render("users/login", {
    title: "Login – UOS Past Papers",
    metaDescription: "Login to your UOS Past Papers account.",
  });
};

module.exports.afterLogin = async (req, res) => {
  req.flash("success", "Successfully Logged in!");
  let userPrevPage = res.locals.userPrevPage || "/teacher";
  res.redirect(userPrevPage);
};

module.exports.logout = (req, res, next) => {
  req.logOut((err) => {
    if (err) {
      return next(err);
    }
    req.flash("success", "Successfully Logged out!");
    res.redirect("/teacher");
  });
};

module.exports.listUsers = async (req, res) => {
  const allUsers = await User.find({
    role: { $in: ["user", "admin"] },
  }).sort({ name: 1 });
  res.render("users/allUsers.ejs", {
    allUsers,
    title: "Contributors – UOS Past Papers",
    metaDescription:
      "Browse all users and contributors who have uploaded past papers.",
  });
};

module.exports.showUserProfile = async (req, res) => {
  const id = req.params.id || req.user._id;
  const user = await User.findById(id);
  const teachers = await Teacher.find({ participant: id }).sort({ name: 1 });
  const subjects = await Subject.find({ participant: id })
    .sort({ title: 1 })
    .populate("teacher");
  const papers = await Image.find({ participant: id })
    .sort({ year: -1 })
    .populate("subject")
    .populate("teacher")
    .lean();

  const imagesBySubject = Object.create(null);
  for (const img of papers) {
    const subjId =
      img.subject && img.subject._id ? String(img.subject._id) : "";
    if (!imagesBySubject[subjId]) imagesBySubject[subjId] = [];
    imagesBySubject[subjId].push(img);
  }
  for (const k of Object.keys(imagesBySubject)) {
    imagesBySubject[k].sort((a, b) => (b.year || 0) - (a.year || 0));
  }
  const paperSubjects = [];
  for (const img of papers) {
    if (
      img.subject &&
      !paperSubjects.find((s) => String(s._id) === String(img.subject._id))
    ) {
      paperSubjects.push(img.subject);
    }
  }

  // Compute participant counts (teachers, subjects, images)
  const participantTeacherCount = await Teacher.countDocuments({
    participant: id,
  });
  const participantSubjectCount = await Subject.countDocuments({
    participant: id,
  });
  const participantPaperCount = papers.length;
  const participantContributionTotal =
    participantTeacherCount + participantSubjectCount + participantPaperCount;

  // Compute global totals across the site
  const totalTeachers = await Teacher.countDocuments();
  const totalSubjects = await Subject.countDocuments();
  const totalPapers = await Image.countDocuments();
  const globalTotal = totalTeachers + totalSubjects + totalPapers;

  const contributionPercent =
    globalTotal && globalTotal > 0
      ? Math.round((participantContributionTotal / globalTotal) * 100)
      : 0;

  res.render("users/userProfile.ejs", {
    user,
    isOwnProfile: Boolean(
      req.user && String(req.user._id) === String(user._id),
    ),
    teachers,
    subjects,
    papers,
    imagesBySubject,
    paperSubjects,
    // Keep the raw totals available if needed in the view
    totalTeachers,
    totalSubjects,
    totalPapers,
    participantTeacherCount,
    participantSubjectCount,
    participantPaperCount,
    contributionPercent,
    title: `${user.name} Profile – UOS Past Papers`,
    metaDescription: `View ${user.name}'s contributed papers and profile information.`,
  });
};

module.exports.renderEditProfileName = (req, res) => {
  res.render("users/editProfileName.ejs", {
    user: req.user,
    title: "Edit Name – UOS Past Papers",
    metaDescription: "Update the name shown on your profile.",
  });
};

module.exports.updateProfileName = async (req, res) => {
  const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
  if (!name || name.length > 40) {
    req.flash("error", "Name must be between 1 and 40 characters.");
    return res.redirect("/profile/name/edit");
  }

  const user = await User.findById(req.user._id);
  if (!user) {
    req.flash("error", "User does not exist!");
    return res.redirect("/profile");
  }

  user.name = name;
  await user.save();
  req.flash("success", "Your name has been updated.");
  res.redirect("/profile");
};

module.exports.updateProfilePicture = async (req, res) => {
  if (!req.file) {
    req.flash("error", "Please choose an image to upload.");
    return res.redirect("/profile");
  }

  const user = await User.findById(req.user._id);
  if (!user) {
    req.flash("error", "User does not exist!");
    return res.redirect("/profile");
  }

  const previousPublicId = getProfilePicturePublicId(user.profilePic);
  user.profilePic = { url: req.file.path, filename: req.file.filename };
  await user.save();

  if (previousPublicId && previousPublicId !== req.file.filename) {
    await cloudConfig.cloudinary.uploader.destroy(previousPublicId);
  }

  req.flash("success", "Your profile picture has been updated.");
  res.redirect("/profile");
};

module.exports.deleteUser = async (req, res) => {
  const { id } = req.params;
  const user = await User.findById(id);
  if (user) {
    const pic = user.profilePic;
    const picFilename = pic && pic.filename ? pic.filename : null;
    const picUrl =
      pic && (pic.url ? pic.url : typeof pic === "string" ? pic : null);
    if (picFilename) {
      try {
        await cloudConfig.cloudinary.uploader.destroy(picFilename);
      } catch (err) {
        console.error("Cloudinary deletion error:", err);
      }
    } else if (
      !picFilename &&
      picUrl &&
      typeof picUrl === "string" &&
      picUrl.includes("/upload/")
    ) {
      try {
        const match = picUrl.match(/\/v\d+\/(.+)\.[a-zA-Z]+$/);
        if (match && match[1]) {
          const publicId = match[1];
          await cloudConfig.cloudinary.uploader.destroy(publicId);
        }
      } catch (err) {
        console.error("Cloudinary deletion (url parse) error:", err);
      }
    }
    await User.findByIdAndDelete(id);
    req.flash("success", "User deleted!");
  } else {
    req.flash("error", "User not found");
  }
  res.redirect("/user");
};

module.exports.renderEditForm = async (req, res) => {
  const { id } = req.params;
  const user = await User.findById(id);
  res.render("users/editUser.ejs", {
    user,
    title: "Edit User – UOS Past Papers",
    metaDescription: "Edit user details and profile information.",
  });
};

module.exports.updateUser = async (req, res) => {
  const { id } = req.params;
  const { name, username, department, gender, password } = req.body;
  const user = await User.findById(id);

  if (!user) {
    req.flash("error", "User does not exist!");
    return res.redirect("/user");
  }
  const targetGender = gender || user.gender;

  // Profile pictures are set during signup and cannot be changed while editing.
  // const prevPic = user.profilePic;
  // const prevFilename = prevPic && prevPic.filename ? prevPic.filename : null;
  // const prevPicUrl =
  //   prevPic &&
  //   (prevPic.url ? prevPic.url : typeof prevPic === "string" ? prevPic : null);
  //
  // async function tryDeletePrevious() {
  //   if (prevFilename) {
  //     try {
  //       await cloudConfig.cloudinary.uploader.destroy(prevFilename);
  //     } catch (err) {
  //       console.error("Cloudinary deletion error:", err);
  //     }
  //   } else if (
  //     !prevFilename &&
  //     typeof prevPicUrl === "string" &&
  //     prevPicUrl &&
  //     prevPicUrl.includes("/upload/")
  //   ) {
  //     try {
  //       const match = prevPicUrl.match(/\/v\d+\/(.+)\.[a-zA-Z]+$/);
  //       if (match && match[1]) {
  //         const publicId = match[1];
  //         await cloudConfig.cloudinary.uploader.destroy(publicId);
  //       }
  //     } catch (err) {
  //       console.error("Cloudinary deletion (url parse) error:", err);
  //     }
  //   }
  // }
  //
  // if (req.file) {
  //   await tryDeletePrevious();
  //   user.profilePic = { url: req.file.path, filename: req.file.filename };
  // } else {
  //   await tryDeletePrevious();
  //   user.profilePic = { url: "" };
  // }
  if (name) user.name = name;
  if (department) user.department = department;
  if (username) user.username = username;
  if (gender) user.gender = gender;

  if (password && password.trim() !== "") {
    await new Promise((resolve, reject) => {
      user.setPassword(password, function (err, updatedUser) {
        if (err) return reject(err);
        resolve(updatedUser);
      });
    });
  }
  await user.save();
  req.flash("success", "User details updated!");
  res.redirect(`/user`);
};
