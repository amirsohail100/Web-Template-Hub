const header = document.querySelector("header");
addEventListener("scroll", () => header.classList.toggle("stuck", scrollY > 10), { passive: true });
document.getElementById("tabs").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  document.querySelectorAll("#tabs button").forEach(x => x.classList.toggle("on", x === b));
  document.querySelectorAll("#items article").forEach(a => a.hidden = b.dataset.c !== "all" && a.dataset.c !== b.dataset.c);
});
