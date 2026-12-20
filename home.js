"use strict";

function openLegacyPage() {
  const routes = { "#booking": "raschet.html#booking", "#guide": "podgotovka.html#guide" };
  if (Object.hasOwn(routes, location.hash)) location.replace(routes[location.hash]);
}
openLegacyPage();
window.addEventListener("hashchange", openLegacyPage);
