(() => {
  "use strict";

  const params = new URLSearchParams(window.location.search);
  const requestedView = params.get("view");
  const shouldUseDesktop = requestedView === "desktop"
    || (requestedView !== "mobile" && window.matchMedia("(min-width: 860px)").matches);

  if (!shouldUseDesktop) return;

  params.delete("view");
  const target = new URL("desktop.html", window.location.href);
  target.search = params.toString();
  target.hash = window.location.hash;
  window.location.replace(target.href);
})();
