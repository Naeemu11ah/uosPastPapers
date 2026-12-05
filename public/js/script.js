(() => {
  "use strict";

  function showLoader() {
    const overlay = document.getElementById("loader-overlay");
    if (overlay) overlay.classList.remove("d-none");
  }

  document.addEventListener("click", async (event) => {
    const button = event.target.closest(".download-btn");
    if (!button || button.disabled) return;

    const pageCount = Number(button.dataset.pageCount);
    const downloadUrl = button.dataset.downloadUrl;
    if (!downloadUrl || !Number.isInteger(pageCount) || pageCount < 1) {
      window.alert("This paper is not available for download.");
      return;
    }

    const originalText = button.textContent;
    button.disabled = true;
    button.textContent = "Preparing download...";
    try {
      for (let page = 1; page <= pageCount; page++) {
        const response = await fetch(`${downloadUrl}/${page}`);
        if (!response.ok) {
          throw new Error(
            `Download failed (${response.status}). Please try again.`,
          );
        }

        const blob = await response.blob();
        if (!blob.type.startsWith("image/")) {
          throw new Error("The watermarked paper could not be downloaded.");
        }

        const objectUrl = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = objectUrl;
        link.download = `${button.dataset.downloadName}-page-${page}.jpg`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
      }
    } catch (error) {
      console.error("Watermarked paper download failed:", error);
      window.alert(
        error.message || "The watermarked paper could not be downloaded.",
      );
    } finally {
      button.disabled = false;
      button.textContent = originalText;
    }
  });

  const forms = document.querySelectorAll(".needs-validation");
  Array.from(forms).forEach((form) => {
    form.addEventListener(
      "submit",
      (event) => {
        if (!form.checkValidity()) {
          event.preventDefault();
          event.stopPropagation();
        } else {
          // valid; show loader while the request is processed
          showLoader();
        }
        form.classList.add("was-validated");
      },
      false
    );
  });

  // also show loader when any form (not only validated ones) submits
  // this covers delete-confirm forms and other simple POSTs
  document.addEventListener("submit", (e) => {
    // if the event has not been prevented yet, show loader
    if (!e.defaultPrevented) showLoader();
  });

  /* ------------------------------------------------------------------------
     theme toggle helpers
  */

  function updateThemeIcon() {
    const icons = document.querySelectorAll("#theme-icon, #theme-icon-offcanvas");
    icons.forEach(icon => {
      if (!icon) return;
      if (document.body.classList.contains("dark-mode")) {
        icon.classList.remove("fa-moon");
        icon.classList.add("fa-sun");
        icon.title = "Switch to light mode";
      } else {
        icon.classList.remove("fa-sun");
        icon.classList.add("fa-moon");
        icon.title = "Switch to dark mode";
      }
    });
  }

  function setTheme(theme) {
    if (theme === "dark") {
      document.body.classList.add("dark-mode");
    } else {
      document.body.classList.remove("dark-mode");
    }
    localStorage.setItem("theme", theme);
    updateThemeIcon();
  }

  function toggleTheme() {
    // only spin the icon itself, not the containing button/link
    const icons = document.querySelectorAll("#theme-icon, #theme-icon-offcanvas");
    icons.forEach(icon => {
      if (icon) {
        icon.classList.add("theme-toggle-spin");
        setTimeout(() => icon.classList.remove("theme-toggle-spin"), 500);
      }
    });
    const dark = document.body.classList.toggle("dark-mode");
    setTheme(dark ? "dark" : "light");
  }

  document.addEventListener("DOMContentLoaded", () => {
    // initialize theme on page load (light by default)
    const stored = localStorage.getItem("theme");
    if (stored === "dark") {
      setTheme("dark");
    } else {
      setTheme("light");
    }
    // mark active navbar/offcanvas links based on current path
    function markActiveNav() {
      const path = location.pathname || "/";
      // desktop nav links
      document.querySelectorAll('.nav-link').forEach(a => {
        try {
          const href = a.getAttribute('href');
          if (!href) return;
          if (href === '/' ? path === '/' : path.startsWith(href)) {
            a.classList.add('active');
          } else {
            a.classList.remove('active');
          }
        } catch (e) {}
      });
      // offcanvas/mobile links
      document.querySelectorAll('.offcanvas_anchorTags').forEach(a => {
        try {
          const href = a.getAttribute('href');
          if (!href || href === '#') return;
          if (href === '/' ? path === '/' : path.startsWith(href)) {
            a.classList.add('active');
          } else {
            a.classList.remove('active');
          }
        } catch (e) {}
      });
    }
    markActiveNav();
    const btns = document.querySelectorAll("#theme-toggle, #theme-toggle-offcanvas");
    btns.forEach(btn => {
      if (btn) btn.addEventListener("click", toggleTheme);
    });
  });
})();
