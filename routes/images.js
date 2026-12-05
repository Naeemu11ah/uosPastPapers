const express = require("express");
const router = express.Router();
const asyncWrap = require("../utils/asyncWrap");
const multer = require("multer");
const sharp = require("sharp");
const path = require("path");
const { storage } = require("../cloudConfig");
const { isUserLoggedIn, checkEditPermission } = require("../utils/middlewares");
const Image = require("../models/Image");
const validateImage = require("../utils/validateImage");
const mongoose = require("mongoose");
let cloudinary;
try {
  const cfg = require("../cloudConfig");
  cloudinary = cfg.cloudinary || require("cloudinary").v2;
} catch (e) {
  cloudinary = require("cloudinary").v2;
}
// helper to extract public id from a Cloudinary url
const extractPublicIdFromUrl = (url) => {
  if (!url) return null;
  const m = url.match(/\/upload\/(?:v\d+\/)?(.+)\.[a-zA-Z0-9]+(?:$|\?)/);
  return m ? m[1] : null;
};

// helper to delete image record from Cloudinary; accepts string url or image object with `filename`/`url`
const deleteCloudinaryImage = async (img) => {
  try {
    if (!img) return;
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
};
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 2 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    const isJpegExt = ext === ".jpg" || ext === ".jpeg";
    const isJpegMime = /^image\/(jpe?g)$/i.test(file.mimetype || "");
    if (!isJpegExt || !isJpegMime) {
      return cb(new Error("Only JPG/JPEG image files are allowed."));
    }
    cb(null, true);
  },
});

// getting & posting new image for a teacher's specific subject
router.get(
  "/new",
  isUserLoggedIn,
  asyncWrap(async (req, res) => {
    const { teacherId, subjectId } = req.query;
    res.render("images/newImage", {
      teacherId,
      subjectId,
      title: "Upload Paper – UOS Past Papers",
      metaDescription: "Upload exam papers to contribute to the UOS past papers database."
    });
  }),
);
router.post(
  "/new",
  isUserLoggedIn,
  upload.fields([
    { name: "page1", maxCount: 1 },
    { name: "page2", maxCount: 1 },
  ]),
  validateImage,
  asyncWrap(async (req, res) => {
    // teacher/subject may have been injected by validator from query
    let { semester, examType, examYear, subject, teacher } = req.body;
    // fallback to query just in case
    subject = subject || req.query.subjectId;
    teacher = teacher || req.query.teacherId;
    const participant = req.user && req.user._id;
    const images = [];
    const compressToMaxSize = async (buffer, maxBytes) => {
      if (!buffer) return buffer;
      let quality = 90;
      let out = await sharp(buffer).jpeg({ quality, mozjpeg: true }).toBuffer();
      while (out.length > maxBytes && quality > 30) {
        quality -= 15;
        out = await sharp(buffer).jpeg({ quality, mozjpeg: true }).toBuffer();
      }
      let width = 2000;
      while (out.length > maxBytes && width > 200) {
        out = await sharp(buffer)
          .resize({ width })
          .jpeg({ quality: Math.max(quality, 30), mozjpeg: true })
          .toBuffer();
        width = Math.floor(width * 0.8);
      }
      return out;
    };
    const processAndUpload = async (file) => {
      if (!file) return null;
      const incomingBuffer =
        file.buffer || (file.stream && (await streamToBuffer(file.stream)));
      const maxPerImage = 1 * 1024 * 1024;
      const compressed = await compressToMaxSize(incomingBuffer, maxPerImage);
      const dataUri = `data:image/jpeg;base64,${compressed.toString("base64")}`;
      const result = await cloudinary.uploader.upload(dataUri, {
        resource_type: "image",
        folder: "UOSPastPapers",
        use_filename: true,
        unique_filename: false,
      });

      return {
        url: result.secure_url || result.url,
        filename: result.public_id,
      };
    };
    const streamToBuffer = (stream) =>
      new Promise((resolve, reject) => {
        const chunks = [];
        stream.on("data", (c) => chunks.push(c));
        stream.on("end", () => resolve(Buffer.concat(chunks)));
        stream.on("error", (err) => reject(err));
      });
    if (req.files && req.files.page1 && req.files.page1[0]) {
      const uploaded = await processAndUpload(req.files.page1[0]);
      if (uploaded) images.push(uploaded);
    }
    if (req.files && req.files.page2 && req.files.page2[0]) {
      const uploaded = await processAndUpload(req.files.page2[0]);
      if (uploaded) images.push(uploaded);
    }
    if (!participant) {
      req.flash("error", "You must be signed in to add images.");
      return res.redirect(
        "/image/new?teacherId=" +
          (teacher || "") +
          "&subjectId=" +
          (subject || ""),
      );
    }
    if (!subject || !teacher) {
      req.flash("error", "Missing subject or teacher reference.");
      return res.redirect(
        "/image/new?teacherId=" +
          (teacher || "") +
          "&subjectId=" +
          (subject || ""),
      );
    }
    if (images.length < 1) {
      req.flash("error", "Please provide at least one image file.");
      return res.redirect(
        "/image/new?teacherId=" + teacher + "&subjectId=" + subject,
      );
    }
    const year = Number(examYear);
    const sem = Number(semester);
    const pagesCount = Number(req.body.pages) || images.length;
    try {
      await Image.create({
        subject,
        teacher,
        participant,
        year,
        examType: examType && examType.toLowerCase(),
        semester: sem,
        images,
        pages: pagesCount,
      });
    } catch (err) {
      console.error("Error saving image:", err.message);
      // cleanup: remove any uploaded images from Cloudinary
      try {
        for (const img of images) {
          await deleteCloudinaryImage(img);
        }
      } catch (delErr) {
        console.error("Error deleting uploaded images after DB failure:", delErr);
      }
      req.flash(
        "error",
        `Failed to save paper: ${err.message || "Database error"}`,
      );
      return res.redirect(
        "/image/new?teacherId=" + teacher + "&subjectId=" + subject,
      );
    }
    req.flash("success", "Paper added!");
    const redirectUrl = subject
      ? `/subject/${teacher}/images?subjectId=${subject}`
      : `/teacher/${teacher}`;
    res.redirect(redirectUrl);
  }),
);

router.get(
  "/:id/download/:page",
  asyncWrap(async (req, res) => {
    const { id } = req.params;
    const page = Number(req.params.page);
    if (
      !mongoose.Types.ObjectId.isValid(id) ||
      !Number.isInteger(page) ||
      page < 1
    ) {
      return res.status(404).send("Paper page not found.");
    }

    const paper = await Image.findById(id);
    const image = paper && paper.images[page - 1];
    if (!image || !image.filename || !image.url) {
      return res.status(404).send("Paper page not found.");
    }

    const versionMatch = image.url.match(/\/upload\/(?:[^/]+\/)*v(\d+)\//);
    const urlOptions = {
      secure: true,
      force_version: false,
      format: "jpg",
      transformation: [
        {
          overlay: {
            public_id: "My Brand/UOS_Past_Papers_Academic_Logo_rllfkx",
            format: "png",
          },
          crop: "scale",
          width: "0.18",
          flags: "relative",
          opacity: 75,
        },
        {
          flags: "layer_apply",
          gravity: "south_east",
          x: 18,
          y: 18,
        },
        { quality: "auto:best" },
      ],
    };
    if (versionMatch) {
      urlOptions.version = Number(versionMatch[1]);
    }

    let transformedUrl;
    try {
      transformedUrl = cloudinary.url(image.filename, urlOptions);
    } catch (err) {
      console.error("Could not build Cloudinary watermark URL:", err);
      return res
        .status(502)
        .send("The watermarked paper could not be generated. Please try again.");
    }

    let response;
    try {
      response = await fetch(transformedUrl);
    } catch (err) {
      console.error("Cloudinary watermarked download request failed:", err);
      return res
        .status(502)
        .send("The watermarked paper could not be downloaded. Please try again.");
    }

    const contentType = response.headers.get("content-type");
    if (!response.ok || !contentType || !contentType.startsWith("image/")) {
      console.error(
        `Cloudinary returned an invalid watermarked image response (${response.status}) for paper ${id}, page ${page}.`,
      );
      return res
        .status(502)
        .send("The watermarked paper could not be generated. Please try again.");
    }

    const filename = `UOS-Past-Papers-${paper.examType}-${paper.year}-semester-${paper.semester}-page-${page}.jpg`;
    let imageBuffer;
    try {
      imageBuffer = Buffer.from(await response.arrayBuffer());
    } catch (err) {
      console.error("Cloudinary watermarked download response failed:", err);
      return res
        .status(502)
        .send("The watermarked paper could not be downloaded. Please try again.");
    }
    res.setHeader("Content-Type", "image/jpeg");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader("Cache-Control", "private, no-store");
    res.send(imageBuffer);
  }),
);

// deleting image
router.delete(
  "/:id/delete",
  isUserLoggedIn,
  checkEditPermission(Image, {
    idParam: "id",
    ownerField: "participant",
    hours: 30,
  }),
  asyncWrap(async (req, res) => {
    const { id } = req.params;
    const doc = await Image.findById(id);
    if (doc) {
      const extractPublicIdFromUrl = (url) => {
        if (!url) return null;
        const m = url.match(/\/upload\/(?:v\d+\/)?(.+)\.[a-zA-Z0-9]+(?:$|\?)/);
        return m ? m[1] : null;
      };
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
      await Image.findByIdAndDelete(id);
    }
    req.flash("success", "Paper Deleted!");
    const referer = req.get("referer");
    if (referer) {
      return res.redirect(referer);
    }
    return res.redirect("/teacher");
  }),
);

// editing image
router.get(
  "/:id/edit",
  isUserLoggedIn,
  checkEditPermission(Image, {
    idParam: "id",
    ownerField: "participant",
    hours: 30,
  }),
  asyncWrap(async (req, res) => {
    const { id } = req.params;
    const data = await Image.findById(id);
    if (!data) {
      req.flash("error", "Paper does not exist!");
      return res.redirect("/teacher");
    }
    res.render("images/editImage.ejs", {
      data,
      teacherId: data.teacher,
      subjectId: data.subject,
      title: "Edit Paper – UOS Past Papers",
      metaDescription: "Modify paper details and images."
    });
  }),
);

router.post(
  "/edit",
  isUserLoggedIn,
  upload.fields([
    { name: "page1", maxCount: 1 },
    { name: "page2", maxCount: 1 },
  ]),
  validateImage,
  checkEditPermission(Image, {
    idParam: "id",
    ownerField: "participant",
    hours: 30,
  }),
  asyncWrap(async (req, res) => {
    const { id, semester, examType, examYear } = req.body;
    // these should always be in body because hidden inputs are rendered, but
    // fall back to query or data as necessary
    let subject = req.body.subject || req.query.subjectId;
    let teacher = req.body.teacher || req.query.teacherId;
    if (!id) {
      req.flash("error", "Missing paper id.");
      return res.redirect("/teacher");
    }
    const doc = await Image.findById(id);
    if (!doc) {
      req.flash("error", "Paper not found.");
      return res.redirect("/teacher");
    }

    // helpers (same behavior as /new)
    const streamToBuffer = (stream) =>
      new Promise((resolve, reject) => {
        const chunks = [];
        stream.on("data", (c) => chunks.push(c));
        stream.on("end", () => resolve(Buffer.concat(chunks)));
        stream.on("error", (err) => reject(err));
      });
    const compressToMaxSize = async (buffer, maxBytes) => {
      if (!buffer) return buffer;
      let quality = 90;
      let out = await sharp(buffer).jpeg({ quality, mozjpeg: true }).toBuffer();
      while (out.length > maxBytes && quality > 30) {
        quality -= 15;
        out = await sharp(buffer).jpeg({ quality, mozjpeg: true }).toBuffer();
      }
      let width = 2000;
      while (out.length > maxBytes && width > 200) {
        out = await sharp(buffer)
          .resize({ width })
          .jpeg({ quality: Math.max(quality, 30), mozjpeg: true })
          .toBuffer();
        width = Math.floor(width * 0.8);
      }
      return out;
    };
    const processAndUpload = async (file) => {
      if (!file) return null;
      const incomingBuffer =
        file.buffer || (file.stream && (await streamToBuffer(file.stream)));
      const maxPerImage = 1 * 1024 * 1024;
      const compressed = await compressToMaxSize(incomingBuffer, maxPerImage);
      const dataUri = `data:image/jpeg;base64,${compressed.toString("base64")}`;
      const result = await cloudinary.uploader.upload(dataUri, {
        resource_type: "image",
        folder: "UOSPastPapers",
        use_filename: true,
        unique_filename: false,
      });
      return {
        url: result.secure_url || result.url,
        filename: result.public_id,
      };
    };

    // track newly uploaded images in this edit operation so we can rollback on failure
    const newlyUploaded = [];

    const extractPublicIdFromUrl = (url) => {
      if (!url) return null;
      const m = url.match(/\/upload\/(?:v\d+\/)?(.+)\.[a-zA-Z0-9]+(?:$|\?)/);
      return m ? m[1] : null;
    };

    const deleteCloudinaryImage = async (img) => {
      try {
        if (!img) return;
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
    };

    // build final images array
    const finalImages = Array.isArray(doc.images) ? [...doc.images] : [];

    // handle page1 replacement
    if (req.files && req.files.page1 && req.files.page1[0]) {
      const uploaded = await processAndUpload(req.files.page1[0]);
      if (uploaded) {
        newlyUploaded.push(uploaded);
        // delete old first image
        if (finalImages[0]) await deleteCloudinaryImage(finalImages[0]);
        finalImages[0] = uploaded;
      }
    }

    // handle page2 replacement/add
    if (req.files && req.files.page2 && req.files.page2[0]) {
      const uploaded = await processAndUpload(req.files.page2[0]);
      if (uploaded) {
        newlyUploaded.push(uploaded);
        if (finalImages[1]) await deleteCloudinaryImage(finalImages[1]);
        finalImages[1] = uploaded;
      }
    }

    // handle pages count intent
    let pagesIntent = Number(req.body.pages) || finalImages.length;
    if (pagesIntent === 1 && finalImages.length > 1) {
      // remove second image
      if (finalImages[1]) await deleteCloudinaryImage(finalImages[1]);
      finalImages.splice(1, 1);
    }
    // if pagesIntent ===2 but there is no second image, keep actual length
    if (pagesIntent === 2 && finalImages.length < 2) {
      pagesIntent = finalImages.length;
    }

    // update doc fields
    doc.semester = Number(semester) || doc.semester;
    doc.examType = examType ? examType.toLowerCase() : doc.examType;
    doc.year = Number(examYear) || doc.year;
    doc.subject = subject || doc.subject;
    doc.teacher = teacher || doc.teacher;
    doc.images = finalImages;
    doc.pages = pagesIntent || finalImages.length;

    try {
      await doc.save();
      req.flash("success", "Paper updated!");
    } catch (err) {
      console.log(err);
      // rollback: remove any newly uploaded images since DB save failed
      try {
        for (const img of newlyUploaded) {
          await deleteCloudinaryImage(img);
        }
      } catch (delErr) {
        console.error("Error deleting newly uploaded images after update failure:", delErr);
      }
      req.flash("error", "Failed to update paper.");
    }

    const redirectUrl = subject
      ? `/subject/${teacher}/images?subjectId=${subject}`
      : `/teacher/${teacher}`;
    res.redirect(redirectUrl);
  }),
);

module.exports = router;
