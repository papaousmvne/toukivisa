import {
  checklistKey,
  describeProgress,
  readChecked,
  writeChecked,
} from "../content/checklist";
import { all, one } from "./parts";

// The boxes are in the page, invisible. Without a memory, they stay hidden: a
// box that forgets everything would be misleading.

const controls = one("check-controls");
const progress = one("check-progress");
const boxes = all<HTMLInputElement>("checkbox");
const parts = [...all("check"), controls, progress];
const key = checklistKey(controls.dataset.code ?? "");

function showProgress(): void {
  const done = boxes.filter((box) => box.checked).length;
  progress.textContent = describeProgress(done, boxes.length);
}

function load(): void {
  const checked = readChecked(localStorage.getItem(key));
  for (const box of boxes) box.checked = checked.has(box.value);
  showProgress();
}

/** An item that is no longer in the sheet is forgotten. */
function save(): void {
  const checked = boxes.filter((box) => box.checked).map((box) => box.value);
  if (checked.length > 0) localStorage.setItem(key, writeChecked(checked));
  else localStorage.removeItem(key);
  showProgress();
}

/** Some browsers refuse to keep anything, or have no room left. */
function attempt(action: () => void): void {
  try {
    action();
  } catch {
    for (const part of parts) part.hidden = true;
  }
}

for (const box of boxes) {
  box.addEventListener("change", () => {
    attempt(save);
  });
}
one("uncheck-all").addEventListener("click", () => {
  for (const box of boxes) box.checked = false;
  attempt(save);
});

// Another tab, or a page that the browser had kept aside.
for (const event of ["storage", "pageshow"]) {
  window.addEventListener(event, () => {
    attempt(load);
  });
}

attempt(() => {
  localStorage.setItem("checklist-test", "");
  localStorage.removeItem("checklist-test");
  load();
  for (const part of parts) part.classList.remove("invisible");
});
