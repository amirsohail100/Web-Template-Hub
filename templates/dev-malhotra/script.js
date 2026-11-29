const tracks = document.querySelectorAll(".track");
tracks.forEach(t => t.addEventListener("click", () => {
  const on = t.classList.contains("on");
  tracks.forEach(x => x.classList.remove("on"));
  if (!on) t.classList.add("on");
  document.getElementById("now").textContent = on ? "Select a track to preview the player." : `Now playing: ${t.dataset.n}`;
}));
// Count up the numbers when they scroll into view
const io = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return; io.unobserve(e.target);
  const el = e.target, end = +el.dataset.n, t0 = performance.now();
  const step = t => { const p = Math.min(1, (t - t0) / 1200); el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}), { threshold: .6 });
document.querySelectorAll(".stats b").forEach(b => io.observe(b));
document.getElementById("form").addEventListener("submit", e => {
  e.preventDefault();
  document.getElementById("ok").textContent = `Thanks ${e.target.name.value}. Dev will reply within two days.`;
  e.target.reset();
});
