(() => {
  "use strict";

  function showLoader() {
    const overlay = document.getElementById("loader-overlay");
    if (overlay) overlay.classList.remove("d-none");
  }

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
