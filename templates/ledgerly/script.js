const savings = [18, 24, 12, 31, 27, 36];            // in thousands, oldest first
const months = ["Jun", "Jul", "Aug", "Sep", "Oct", "Nov"];
const cats = [["Rent", 25000, 25000], ["Groceries", 9200, 12000], ["Travel", 11800, 10000], ["Eating out", 5400, 8000], ["Subscriptions", 2100, 3000]];
const goals = [["Emergency fund", 240000, 300000], ["Laptop", 62000, 95000], ["Goa trip", 38000, 40000]];
const inr = n => "₹" + n.toLocaleString("en-IN");
const $ = id => document.getElementById(id);
let range = 6;

function bars() {
  const s = savings.slice(-range), m = months.slice(-range), max = Math.max(...s);
  $("bars").innerHTML = s.map((v, i) => `<div><i style="height:0" data-h="${v / max * 85}%"></i>₹${v}k<span>${m[i]}</span></div>`).join("");
  requestAnimationFrame(() => requestAnimationFrame(() => document.querySelectorAll(".bars i").forEach(i => i.style.height = i.dataset.h)));
}
const rows = (data, hotWhenOver) => data.map(([n, v, cap]) => {
  const p = Math.min(100, v / cap * 100);
  return `<li class="${hotWhenOver && v > cap ? "hot" : ""}"><span>${n}</span><div class="t"><i style="width:${p}%"></i></div><em>${inr(v)}</em></li>`; }).join("");

$("bal").textContent = inr(486200); $("inc").textContent = inr(92000); $("out").textContent = inr(53500);
$("cats").innerHTML = rows(cats, true); $("goalList").innerHTML = rows(goals, false);
bars();

$("nav").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return;
  document.querySelectorAll("#nav button").forEach(x => x.classList.toggle("on", x === b));
  document.querySelectorAll(".view").forEach(v => v.classList.toggle("on", v.id === b.dataset.v));
  $("title").textContent = b.textContent; });
$("range").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return;
  document.querySelectorAll("#range button").forEach(x => x.classList.toggle("on", x === b)); range = +b.dataset.m; bars(); });
