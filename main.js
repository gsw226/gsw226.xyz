const photo = document.getElementById("photo");
const caption = document.getElementById("caption");
const buttons = document.querySelectorAll(".picks button");

const loaded = () => photo.classList.remove("loading");
photo.addEventListener("load", loaded);
photo.addEventListener("error", loaded); // a photo that fails to load shows its description instead of staying invisible

for (const button of buttons) {
  button.addEventListener("click", () => {
    if (button.getAttribute("aria-pressed") === "true") return;
    for (const b of buttons) b.setAttribute("aria-pressed", b === button);
    photo.classList.add("loading");
    photo.src = button.dataset.photo;
    photo.alt = button.dataset.alt;
    caption.textContent = button.firstElementChild.alt;
  });
}
