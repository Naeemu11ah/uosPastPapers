const express = require("express");
const router = express.Router({ mergeParams: true });
const asyncWrap = require("../utils/asyncWrap");
const passport = require("passport");
const { userPrevPage, isAdmin } = require("../utils/middlewares");
const {
  validateUserSignup,
  validateUserEdit,
} = require("../utils/validateUser");
const controllersUser = require("../controllers/user");
const multer = require("multer");
const { CloudinaryStorage } = require("multer-storage-cloudinary");
const cloudConfig = require("../cloudConfig");
const isUserLoggedIn = require("../utils/middlewares").isUserLoggedIn;
// Multer-storage for profile pictures (store under `assets` folder)
const profileStorage = new CloudinaryStorage({
  cloudinary: cloudConfig.cloudinary,
  params: {
    folder: "assets",
    allowed_formats: ["png", "jpg", "jpeg"],
  },
});
const upload = multer({ storage: profileStorage });

// get list of contributors and admins
router.get("/user", asyncWrap(controllersUser.listUsers));

// show the logged-in user's profile
router.get(
  "/profile",
  isUserLoggedIn,
  asyncWrap(controllersUser.showUserProfile),
);

router.get(
  "/profile/name/edit",
  isUserLoggedIn,
  asyncWrap(controllersUser.renderEditProfileName),
);
router.post(
  "/profile/name",
  isUserLoggedIn,
  asyncWrap(controllersUser.updateProfileName),
);
router.post(
  "/profile/picture",
  isUserLoggedIn,
  upload.single("profilePic"),
  asyncWrap(controllersUser.updateProfilePicture),
);

// show individual user profile
router.get("/user/:id", asyncWrap(controllersUser.showUserProfile));

// delete a user (admin only)
router.delete(
  "/user/:id/delete",
  isUserLoggedIn,
  isAdmin,
  asyncWrap(controllersUser.deleteUser),
);

// editing user
router.get(
  "/user/:id/edit",
  isUserLoggedIn,
  isAdmin,
  asyncWrap(controllersUser.renderEditForm),
);
router.patch(
  "/user/:id/edit",
  isUserLoggedIn,
  isAdmin,
  validateUserEdit,
  // Profile picture uploads are allowed only during signup.
  // upload.single("profilePic"),
  asyncWrap(controllersUser.updateUser),
);

// signup or creating new accounts (admin-only)
router
  .route("/signup")
  .get(isUserLoggedIn, isAdmin, controllersUser.renderSignupForm)
  .post(
    isUserLoggedIn,
    isAdmin,
    validateUserSignup,
    upload.single("profilePic"),
    asyncWrap(controllersUser.postingSignupForm),
  );

// logging in
router
  .route("/login")
  .get(controllersUser.renderLoginForm)
  .post(
    userPrevPage,
    passport.authenticate("local", {
      failureRedirect: "/login",
      failureFlash: true,
    }),
    controllersUser.afterLogin,
  );

// logout
router.get("/logout", controllersUser.logout);

module.exports = router;
