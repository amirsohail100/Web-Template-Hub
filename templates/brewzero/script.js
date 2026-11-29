const flavours = [["Classic", "#e8b27a"], ["Vanilla", "#f2e3a1"], ["Mocha", "#b5764a"], ["Coconut", "#8fd3c2"]];
const box = document.getElementById("flavours"), root = document.documentElement;
box.innerHTML = flavours.map(([n, c], i) => `<button type="button" style="--c:${c}" aria-pressed="${i === 0}"><i></i>${n}</button>`).join("");
function pick(i) {
  const [name, color] = flavours[i];
  root.style.setProperty("--a", color);
  document.getElementById("cName").textContent = name;
  box.querySelectorAll("button").forEach((b, k) => b.setAttribute("aria-pressed", k === i));
}
box.addEventListener("click", e => { const b = e.target.closest("button"); if (b) pick([...box.children].indexOf(b)); });
