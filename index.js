if (process.env.NODE_ENV != "production") {
  require("dotenv").config();
}

// Validate required environment variables
const requiredEnvVars = [
  "MY_SECRET",
  "CLOUD_NAME",
  "API_KEY",
  "API_SECRET",
  // "MONGODB_ATLAS_URL",
];
const missingEnvVars = requiredEnvVars.filter((v) => !process.env[v]);
if (missingEnvVars.length > 0) {
  console.error(
    `Missing required environment variables: ${missingEnvVars.join(", ")}`,
  );
  process.exit(1);
}

const mongoose = require("mongoose");
const PORT = process.env.PORT || 3000;
const express = require("express");
const app = express();
const path = require("path");
const ejsMate = require("ejs-mate");
const session = require("express-session");
// const { MongoStore } = require("connect-mongo");
const imagesRoute = require("./routes/images");
const pagesRoute = require("./routes/pages");
const subjectsRoute = require("./routes/subjects");
const teachersRoute = require("./routes/teachers");
const userRoute = require("./routes/user");
const methodOverride = require("method-override");
const flash = require("connect-flash");
const User = require("./models/user");
const passport = require("passport");
const LocalStrategy = require("passport-local");

// const store = MongoStore.create({
//   mongoUrl: process.env.MONGODB_ATLAS_URL,
//   crypto: {
//     secret: process.env.MY_SECRET,
//   },
//   touchAfter: 24 * 60 * 60,
// });
// store.on("error", (err) => {
//   console.log("Error in Mongo Session store!", err);
// });

const sessionOption = {
  // store,
  secret: process.env.MY_SECRET,
  resave: false,
  saveUninitialized: true,
  cookie: {
    expires: Date.now() + 14 * 24 * 60 * 60 * 1000,
    maxAge: 14 * 24 * 60 * 60 * 1000,
    httpOnly: true,
  },
};

app.set("views", path.join(__dirname, "/views"));
app.set("view engine", "ejs");
app.engine("ejs", ejsMate);
app.use(express.static(path.join(__dirname, "public")));
app.use(express.urlencoded({ extended: true }));
app.use(methodOverride("__method"));
app.use(session(sessionOption));
app.use(flash());
app.use(passport.initialize());
app.use(passport.session());
passport.use(new LocalStrategy(User.authenticate()));
passport.serializeUser(User.serializeUser());
passport.deserializeUser(User.deserializeUser());

// connecting to mongodb
async function main() {
  const mongoUrl =
    process.env.MONGODB_ATLAS_URL || "mongodb://localhost:27017/UOSPastPapers";
  await mongoose.connect(mongoUrl);
}
main()
  .then(() => {
    console.log("Database connection successful");
  })
  .catch((err) => {
    console.error("Failed to connect to MongoDB:", err.message);
    process.exit(1);
  });

// flash messages middleware
app.use((req, res, next) => {
  res.locals.successMessage = req.flash("success");
  res.locals.errorMessage = req.flash("error");
  res.locals.currentUser = req.user;
  // Helper to check if current user is admin
  res.locals.isAdminUser = req.user && req.user.role === "admin";
  // expose the current request path so templates can mark active links
  res.locals.currentPath = req.path;
  // make request object available to views (for og:url etc.)
  res.locals.request = req;
  // default SEO locals -- can be overridden by route handlers
  res.locals.title = "";
  res.locals.metaDescription = "";
  app.locals.capitalize = function (str) {
    if (!str) return "";
    return str.charAt(0).toUpperCase() + str.slice(1);
  };
  next();
});

// routing
app.use("/teacher", teachersRoute);
app.use("/subject", subjectsRoute);
app.use("/image", imagesRoute);
app.use("/", userRoute);
app.use("/", pagesRoute);

// Error handling middlewares
app.use((err, req, res, next) => {
  let { status = 500, message = "Something went wrong" } = err;
  res.status(status).render("error.ejs", { message });
});

app.use((req, res, next) => {
  let message = "Page Not Found!";
  res.status(404).render("error.ejs", { message });
});

const server = app.listen(PORT, () => {
  console.log(`Server started on port ${PORT}`);
});

server.on("error", (err) => {
  console.error("Server error:", err.message);
  process.exit(1);
});
