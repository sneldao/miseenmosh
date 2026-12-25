// Fail-safe: if the module never boots (blocked CDN, ancient browser,
// file://), say so instead of sitting on black. External file + listener so
// it runs under script-src 'self'.
(function () {
  var btn = document.getElementById("boot-retry");
  if (btn) {
    btn.addEventListener("click", function () {
      location.reload();
    });
  }
  setTimeout(function () {
    if (!window.__booted) {
      var b = document.getElementById("boot");
      var s = document.getElementById("boot-status");
      if (b && s) {
        b.classList.add("stalled");
        s.textContent =
          "still lighting the pass — check your connection, then retry.";
      }
    }
  }, 15000);
})();
