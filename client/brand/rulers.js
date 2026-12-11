// Numbers on the top ruler, one per 120 px, like the site's.
const nums = document.getElementById("nums");
const ruler = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--r"));
for (let x = ruler + 120, n = 1; x < window.innerWidth; x += 120, n += 1) {
  const label = document.createElement("span");
  label.className = "num";
  label.style.left = `${x + 3}px`;
  label.textContent = String(n);
  nums.append(label);
}
