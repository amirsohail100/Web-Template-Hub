const items = document.querySelectorAll("#list li");
function select(li) {
  items.forEach(x => x.classList.toggle("on", x === li));
  document.getElementById("text").textContent = li.dataset.t;
  document.getElementById("year").textContent = li.dataset.y;
}
items.forEach(li => { li.tabIndex = 0;
  li.addEventListener("mouseenter", () => select(li));
  li.addEventListener("focus", () => select(li));
  li.addEventListener("click", () => select(li)); });
