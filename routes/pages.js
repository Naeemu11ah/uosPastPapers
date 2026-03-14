const express = require("express");
const router = express.Router();
const asyncWrap = require("../utils/asyncWrap");
const Teacher = require("../models/Teacher");
const Subject = require("../models/Subject");
const Image = require("../models/Image");
const User = require("../models/user");

// Landing page - all teachers
router.get(
  "/",
  asyncWrap(async (req, res) => {
    let allTeachers = await Teacher.find({});
    res.render("teachers/allTeachers.ejs", {
      allTeachers,
      title: "Teachers – UOS Past Papers",
      metaDescription:
        "Browse a list of teachers and access their subject papers.",
    });
  }),
);

// participant page is named "allUsers" and rendered from `user route` as "/user"

// getting terms and condition page
router.get(
  "/terms",
  asyncWrap(async (req, res) => {
    res.render("pages/terms&conditions", {
      title: "Terms & Conditions – UOS Past Papers",
      metaDescription:
        "Read our terms and conditions for using UOS Past Papers.",
    });
  }),
);

// getting privacy and policy page
router.get(
  "/privacy",
  asyncWrap(async (req, res) => {
    res.render("pages/privacyPolicy", {
      title: "Privacy Policy – UOS Past Papers",
      metaDescription: "Learn how we protect your privacy at UOS Past Papers.",
    });
  }),
);

// searched listings
router.post(
  "/search",
  asyncWrap(async (req, res) => {
    let searchQuery = (req.body.searchedQuery || "").trim();
    let filter = (req.body.filter || "").toString().toLowerCase();

    if (!searchQuery) {
      return res.render("searchedResults", {
        results: [],
        searchQuery,
        filter,
      });
    }
    // Helpers
    const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const levenshtein = (a = "", b = "") => {
      const m = a.length;
      const n = b.length;
      if (m === 0) return n;
      if (n === 0) return m;
      const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
      for (let i = 0; i <= m; i++) dp[i][0] = i;
      for (let j = 0; j <= n; j++) dp[0][j] = j;
      for (let i = 1; i <= m; i++) {
        for (let j = 1; j <= n; j++) {
          const cost = a[i - 1] === b[j - 1] ? 0 : 1;
          dp[i][j] = Math.min(
            dp[i - 1][j] + 1,
            dp[i][j - 1] + 1,
            dp[i - 1][j - 1] + cost,
          );
        }
      }
      return dp[m][n];
    };

    // Build token-regex to match any token (improves recall)
    const tokens = searchQuery.split(/\s+/).filter(Boolean);
    const tokenRegex = new RegExp(tokens.map(escapeRegex).join("|"), "i");

    // Query only the collection specified by filter
    let docs = [];
    if (filter === "teacher" || filter === "teachers") {
      docs = await Teacher.find({
        $or: [
          { name: tokenRegex },
          { department: tokenRegex },
          { designation: tokenRegex },
          { subjects: tokenRegex },
        ],
      }).lean();
    } else if (filter === "subject" || filter === "subjects") {
      // Subjects use `title` field and we need the teacher populated for links
      docs = await Subject.find({
        $or: [{ title: tokenRegex }],
      })
        .populate("teacher")
        .lean();
    } else if (
      filter === "image" ||
      filter === "images" ||
      filter === "paper" ||
      filter === "papers"
    ) {
      // Images reference Subject and Teacher by ObjectId. Populate them
      // and filter in JS because subject is an object ref (title lives on Subject).
      // Ensure images are ordered by `year` (newest first) before filtering/grouping.
      docs = await Image.find({})
        .populate("subject")
        .populate("teacher")
        .sort({ year: -1 })
        .lean();
    } else {
      // If filter not recognized, return empty to respect user's request to only search the filtered collection
      return res.render("searchedResults", {
        results: [],
        searchQuery,
        filter,
      });
    }
    // Post-query: apply filter-specific matching/sorting
    let results = [];

    if (filter === "teacher" || filter === "teachers") {
      // Already matched in DB; sort A→Z by `name`
      results = docs
        .sort((a, b) =>
          (a.name || "").localeCompare(b.name || "", undefined, {
            sensitivity: "base",
          }),
        )
        .slice(0, 100);
    } else if (filter === "subject" || filter === "subjects") {
      // Subjects matched by title; ensure teacher was populated and sort A→Z by `title`
      results = docs
        .sort((a, b) =>
          (a.title || "").localeCompare(b.title || "", undefined, {
            sensitivity: "base",
          }),
        )
        .slice(0, 100);
    } else if (
      filter === "image" ||
      filter === "images" ||
      filter === "paper" ||
      filter === "papers"
    ) {
      // Populate participant too so uploader name is available
      docs = await Image.find({})
        .populate("subject")
        .populate("teacher")
        .populate("participant")
        .sort({ year: -1 })
        .lean();

      // We populated subject and teacher; filter in JS because subject is a populated object
      const filtered = docs.filter((doc) => {
        const parts = [];
        if (doc.subject && doc.subject.title) parts.push(doc.subject.title);
        if (doc.teacher && doc.teacher.name) parts.push(doc.teacher.name);
        if (doc.examType) parts.push(doc.examType);
        if (doc.year) parts.push(String(doc.year));
        if (doc.semester) parts.push(String(doc.semester));
        if (doc.images)
          parts.push(
            doc.images.map((i) => i.filename || i.url || "").join(" "),
          );
        const combined = parts.join(" ");
        return tokenRegex.test(combined);
      });

      // Group images by subject so the template can render like subjectImages.ejs
      const imagesBySubject = Object.create(null);
      for (const img of filtered) {
        const subj =
          img.subject && img.subject._id ? String(img.subject._id) : "";
        if (!imagesBySubject[subj]) imagesBySubject[subj] = [];
        imagesBySubject[subj].push(img);
      }

      // Sort each subject's images by year (newest first)
      for (const k of Object.keys(imagesBySubject)) {
        imagesBySubject[k].sort((a, b) => (b.year || 0) - (a.year || 0));
        imagesBySubject[k] = imagesBySubject[k].slice(0, 100);
      }

      // Build subjects array (populated Subject objects) in the same order as keys
      const subjects = [];
      for (const img of filtered) {
        if (
          img.subject &&
          !subjects.find((s) => String(s._id) === String(img.subject._id))
        ) {
          subjects.push(img.subject);
        }
      }

      results = subjects.slice(0, 100);

      // attach imagesBySubject for template rendering
      return res.render("searchedResults", {
        results,
        searchQuery,
        filter,
        imagesBySubject,
        title: "Search Results – UOS Past Papers",
        metaDescription:
          "Search for exam papers, subjects, teachers, and more.",
      });
    } else {
      // Fallback: compute scored relevance (shouldn't reach here because filter branches handled earlier)
      const scoreDoc = (doc) => {
        const fields = [];
        if (doc.name) fields.push(doc.name);
        if (doc.title) fields.push(doc.title);
        if (doc.subject && typeof doc.subject === "string")
          fields.push(doc.subject);
        if (doc.description) fields.push(doc.description);
        if (doc.department) fields.push(doc.department);
        if (doc.code) fields.push(doc.code);
        if (doc.tags)
          fields.push(Array.isArray(doc.tags) ? doc.tags.join(" ") : doc.tags);
        if (doc.subjects)
          fields.push(
            Array.isArray(doc.subjects) ? doc.subjects.join(" ") : doc.subjects,
          );
        const combined = fields.join(" ").trim();
        let hits = 0;
        for (const t of tokens) {
          const re = new RegExp(escapeRegex(t), "i");
          if (re.test(combined)) hits += 1;
        }
        let minDist = Infinity;
        for (const f of fields) {
          const fv = (f || "").toString();
          const d = levenshtein(searchQuery.toLowerCase(), fv.toLowerCase());
          if (d < minDist) minDist = d;
        }
        if (minDist === Infinity) minDist = searchQuery.length;
        return hits * 10 - minDist;
      };

      results = docs
        .map((d) => ({ doc: d, score: scoreDoc(d) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 100)
        .map((s) => s.doc);
    }

    res.render("searchedResults", {
      results,
      searchQuery,
      filter,
      title: "Search Results – UOS Past Papers",
      metaDescription: "Search for exam papers, subjects, teachers, and more.",
    });
  }),
);

// getting about page
router.get(
  "/about",
  asyncWrap(async (req, res) => {
    teachersCount = await Teacher.countDocuments({});
    subjectsCount = await Subject.countDocuments({});
    papersCount = await Image.countDocuments({});
    usersCount = await User.countDocuments({});
    res.render("pages/about", {
      teachersCount,
      subjectsCount,
      papersCount,
      usersCount,
      title: "About – UOS Past Papers",
      metaDescription:
        "Learn about the UOS Past Papers project and our mission.",
    });
  }),
);

// getting course page
router.get(
  "/course",
  asyncWrap(async (req, res) => {
    res.render("pages/course", {
      title: "Courses – UOS Past Papers",
      metaDescription: "Browse courses and their past papers.",
    });
  }),
);

// getting contribute page
router.get(
  "/contribute",
  asyncWrap(async (req, res) => {
    res.render("pages/contribute", {
      title: "Contribute – UOS Past Papers",
      metaDescription:
        "Help us build the UOS Past Papers database by contributing.",
    });
  }),
);

module.exports = router;
