let User = require("../models/user");
const Teacher = require("../models/Teacher");
const Subject = require("../models/Subject");
const Image = require("../models/Image");
const cloudConfig = require("../cloudConfig");
const DEFAULT_MALE_PIC =
  "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRvG_T2e_jE-VxZCIkDp0h6wPskEtxsXcwbcA&s";
const DEFAULT_FEMALE_PIC =
  "https://static.vecteezy.com/system/resources/previews/039/845/007/non_2x/placeholder-avatar-female-person-default-woman-avatar-image-gray-profile-anonymous-face-picture-illustration-isolated-on-white-vector.jpg";
function getDefaultPic(gender) {
  return gender === "male" ? DEFAULT_MALE_PIC : DEFAULT_FEMALE_PIC;
}

module.exports.renderSignupForm = (req, res) => {
  res.render("users/signup", {
    title: "Create Account – UOS Past Papers",
    metaDescription: "Sign up to contribute exam papers to the UOS database.",
  });
};

module.exports.postingSignupForm = async (req, res, next) => {
  try {
    let { name, username, department, profileUrl, gender, password } = req.body;
    // Prefer uploaded file; fallback to profileUrl if provided
    let profilePic;
    if (req.file) {
      profilePic = { url: req.file.path, filename: req.file.filename };
    } else if (profileUrl && profileUrl.trim() !== "") {
      profilePic = { url: profileUrl.trim() };
    }
    // Auto-set role to admin for specific username
    const role = username === "adminNaeem@993" ? "admin" : "user";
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
  const adminUsers = await User.find({ role: "admin" });
  const allUsers = await User.find({ role: { $ne: "admin" } });
  res.render("users/allUsers.ejs", {
    allUsers,
    adminUsers,
    title: "Contributors – UOS Past Papers",
    metaDescription:
      "Browse all users and contributors who have uploaded past papers.",
  });
};

module.exports.showUserProfile = async (req, res) => {
  const { id } = req.params;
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

  res.render("users/userProfile.ejs", {
    user,
    teachers,
    subjects,
    papers,
    imagesBySubject,
    paperSubjects,
    title: `${user.name} Profile – UOS Past Papers`,
    metaDescription: `View ${user.name}'s contributed papers and profile information.`,
  });
};

module.exports.deleteUser = async (req, res) => {
  const { id } = req.params;
  const user = await User.findById(id);
  if (user) {
    const pic = user.profilePic;
    const picFilename = pic && pic.filename ? pic.filename : null;
    const isDefault = pic === DEFAULT_MALE_PIC || pic === DEFAULT_FEMALE_PIC;
    if (picFilename) {
      try {
        await cloudConfig.cloudinary.uploader.destroy(picFilename);
      } catch (err) {
        console.error("Cloudinary deletion error:", err);
      }
    } else if (!picFilename && !isDefault && typeof pic === "string") {
      try {
        const match = pic.match(/\/v\d+\/(.+)\.[a-zA-Z]+$/);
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

  const prevPic = user.profilePic;
  const prevFilename = prevPic && prevPic.filename ? prevPic.filename : null;
  const prevPicUrl =
    prevPic &&
    (prevPic.url ? prevPic.url : typeof prevPic === "string" ? prevPic : null);
  const prevIsDefault =
    prevPicUrl === DEFAULT_MALE_PIC || prevPicUrl === DEFAULT_FEMALE_PIC;

  async function tryDeletePrevious() {
    if (prevFilename) {
      try {
        await cloudConfig.cloudinary.uploader.destroy(prevFilename);
      } catch (err) {
        console.error("Cloudinary deletion error:", err);
      }
    } else if (
      !prevFilename &&
      !prevIsDefault &&
      typeof prevPicUrl === "string" &&
      prevPicUrl
    ) {
      try {
        const match = prevPicUrl.match(/\/v\d+\/(.+)\.[a-zA-Z]+$/);
        if (match && match[1]) {
          const publicId = match[1];
          await cloudConfig.cloudinary.uploader.destroy(publicId);
        }
      } catch (err) {
        console.error("Cloudinary deletion (url parse) error:", err);
      }
    }
  }

  if (req.file) {
    await tryDeletePrevious();
    user.profilePic = { url: req.file.path, filename: req.file.filename };
  } else {
    await tryDeletePrevious();
    user.profilePic = { url: getDefaultPic(targetGender) };
  }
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
