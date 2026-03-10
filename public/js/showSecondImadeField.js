document.getElementById("examYear").max = new Date().getFullYear();
function togglePages(value) {
  const page2 = document.getElementById("page2Field");
  const page2Input = document.querySelector("input[name='page2']");
  const previewImage2 = document.getElementById("previewImage2");
  const plusIcon2 = document.getElementById("plusIcon2");
  const fileLabel2 = document.getElementById("fileLabel2");
  const fileFeedback2 = document.getElementById("fileInvalidFeedback2");

  if (value == 2) {
    page2.style.display = "block";
    page2Input.required = true;
    // clear any previous invalid UI when showing
    if (fileLabel2) fileLabel2.classList.remove("is-invalid-border");
    if (fileFeedback2) {
      fileFeedback2.classList.add("d-none");
      fileFeedback2.classList.remove("d-block");
    }
  } else {
    page2.style.display = "none";
    page2Input.required = false;
    page2Input.value = "";
    // reset preview and UI for second image
    if (previewImage2) {
      previewImage2.src = "";
      previewImage2.classList.add("d-none");
    }
    if (plusIcon2) plusIcon2.classList.remove("d-none");
    if (fileLabel2) fileLabel2.classList.remove("is-invalid-border");
    if (fileFeedback2) {
      fileFeedback2.classList.add("d-none");
      fileFeedback2.classList.remove("d-block");
    }
  }
}

// for boxed input

const fileInput = document.getElementById("fileInput");
const previewImage = document.getElementById("previewImage");
const plusIcon = document.getElementById("plusIcon");

if (fileInput) {
  fileInput.addEventListener("change", function () {
    const file = this.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = function () {
        previewImage.src = reader.result;
        previewImage.classList.remove("d-none");
        plusIcon.classList.add("d-none");
      };
      reader.readAsDataURL(file);
    } else {
      previewImage.classList.add("d-none");
      plusIcon.classList.remove("d-none");
    }
  });
}

// second (back) image preview
const fileInput2 = document.getElementById("image2");
const previewImage2 = document.getElementById("previewImage2");
const plusIcon2 = document.getElementById("plusIcon2");

if (fileInput2) {
  fileInput2.addEventListener("change", function () {
    const file = this.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = function () {
        if (previewImage2) {
          previewImage2.src = reader.result;
          previewImage2.classList.remove("d-none");
        }
        if (plusIcon2) plusIcon2.classList.add("d-none");
        // clear invalid state when a file is chosen
        const fileLabel2El = document.getElementById("fileLabel2");
        const fileFeedback2El = document.getElementById("fileInvalidFeedback2");
        if (fileLabel2El) fileLabel2El.classList.remove("is-invalid-border");
        if (fileFeedback2El) {
          fileFeedback2El.classList.add("d-none");
          fileFeedback2El.classList.remove("d-block");
        }
      };
      reader.readAsDataURL(file);
    } else {
      if (previewImage2) previewImage2.classList.add("d-none");
      if (plusIcon2) plusIcon2.classList.remove("d-none");
    }
  });
}

(function () {
  const fileInput = document.getElementById("fileInput");
  const fileLabel = document.getElementById("fileLabel");
  const plusIcon = document.getElementById("plusIcon");
  const previewImage = document.getElementById("previewImage");
  const fileFeedback = document.getElementById("fileInvalidFeedback");
  const fileInput2 = document.getElementById("image2");
  const fileLabel2 = document.getElementById("fileLabel2");
  const plusIcon2 = document.getElementById("plusIcon2");
  const previewImage2 = document.getElementById("previewImage2");
  const fileFeedback2 = document.getElementById("fileInvalidFeedback2");
  const form = document.querySelector("form.needs-validation");

  if (form) {
    form.addEventListener("submit", function (e) {
      // clear previous state for first and second inputs
      if (fileLabel) fileLabel.classList.remove("is-invalid-border");
      if (fileFeedback) {
        fileFeedback.classList.add("d-none");
        fileFeedback.classList.remove("d-block");
      }
      if (fileLabel2) fileLabel2.classList.remove("is-invalid-border");
      if (fileFeedback2) {
        fileFeedback2.classList.add("d-none");
        fileFeedback2.classList.remove("d-block");
      }

      // allow empty file input when an existing preview image is present (edit form)
      if (!fileInput.files || fileInput.files.length === 0) {
        const hasExistingPreview = previewImage && previewImage.src && previewImage.src.trim() !== "";
        if (!hasExistingPreview) {
          e.preventDefault();
          e.stopPropagation();
          if (fileLabel) fileLabel.classList.add("is-invalid-border");
          if (fileFeedback) {
            fileFeedback.classList.remove("d-none");
            fileFeedback.classList.add("d-block");
          }
          form.classList.add("was-validated");
          // focus the label for accessibility
          fileLabel && fileLabel.focus();
          return;
        }
      }

      const page2FieldDiv = document.getElementById("page2Field");
      if (page2FieldDiv && page2FieldDiv.style.display !== "none") {
        if (!fileInput2 || !fileInput2.files || fileInput2.files.length === 0) {
          const hasExistingPreview2 = previewImage2 && previewImage2.src && previewImage2.src.trim() !== "";
          if (!hasExistingPreview2) {
            e.preventDefault();
            e.stopPropagation();
            if (fileLabel2) fileLabel2.classList.add("is-invalid-border");
            if (fileFeedback2) {
              fileFeedback2.classList.remove("d-none");
              fileFeedback2.classList.add("d-block");
            }
            form.classList.add("was-validated");
            fileLabel2 && fileLabel2.focus();
            return;
          }
        }
      }

      if (!form.checkValidity()) {
        e.preventDefault();
        e.stopPropagation();
        form.classList.add("was-validated");
      }
    });
  }
})();
