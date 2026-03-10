module.exports.isUserLoggedIn = (req, res, next) => {
  if (!req.isAuthenticated()) {
    req.session.userPrevPage = req.originalUrl;
    req.flash("error", "Please log in to continue!");
    return res.redirect("/login");
  }
  next();
};

module.exports.userPrevPage = (req, res, next) => {
  if (req.session.userPrevPage) {
    res.locals.userPrevPage = req.session.userPrevPage;
  }
  next();
};

// To check edit/delete permission for owner upto 30 hours, and admin can edit/delete anytime.
module.exports.checkEditPermission = (Model, options = {}) => {
  const { idParam = "id", ownerField = "owner", hours = 30 } = options;

  return async (req, res, next) => {
    try {
      const itemId =
        (req.params && req.params[idParam]) ||
        (req.body && req.body[idParam]) ||
        (req.query && req.query[idParam]);
      if (!itemId) {
        req.flash && req.flash("error", "Missing item id");
        return res.redirect(req.headers.referer || "/teacher");
      }

      const item = await Model.findById(itemId);
      if (!item) {
        req.flash && req.flash("error", "Item not found");
        return res.redirect(req.headers.referer || "/teacher");
      }

      if (!req.user) {
        req.flash && req.flash("error", "You must be logged in");
        return res.redirect("/login");
      }

      const userId = req.user._id;
      const isAdmin = req.user && req.user.role === "admin";

      if (isAdmin) return next();

      const owner = item[ownerField];
      const ownerMatches =
        owner &&
        (typeof owner.equals === "function"
          ? owner.equals(userId)
          : owner.toString() === userId.toString());

      if (!ownerMatches) {
        req.flash &&
          req.flash("error", "You do not have permission to modify this item");
        return res.redirect(req.headers.referer || "/teacher");
      }

      const createdAt =
        item.createdAt ||
        item.created_at ||
        item.created ||
        item.dateCreated ||
        item.date_created ||
        item.created_on ||
        (item._id && typeof item._id.getTimestamp === "function"
          ? item._id.getTimestamp()
          : null);
      if (!createdAt) {
        // If there's no creation time, be conservative and deny
        req.flash && req.flash("error", "Cannot verify edit window");
        return res.redirect(req.headers.referer || "/teacher");
      }

      const createdTime = new Date(createdAt);
      const now = new Date();
      const elapsedHours = (now - createdTime) / (1000 * 60 * 60);

      if (elapsedHours <= hours) return next();

      // Outside allowed window
      req.flash &&
        req.flash(
          "error",
          "You cannot edit/delete after the allowed time window",
        );
      return res.redirect(req.headers.referer || "/teacher");
    } catch (err) {
      next(err);
    }
  };
};

module.exports.isAdmin = (req, res, next) => {
  if (!req.user) {
    req.flash && req.flash("error", "You must be logged in");
    return res.redirect("/login");
  }

  const isAdmin = req.user && req.user.role === "admin";

  if (isAdmin) return next();

  req.flash && req.flash("error", "Admin access required");
  return res.redirect(req.headers.referer || "/teacher");
};
