// Day and night are local to this page. No preference is stored.
const lighting = document.querySelector(".lighting");
if (lighting) {
  lighting.hidden = false;
  lighting.addEventListener("click", () => {
    const night = document.body.classList.toggle("night");
    lighting.setAttribute("aria-pressed", String(night));
  });
}

const menu = document.querySelector(".mobile-menu");
if (menu) {
  document.addEventListener("click", (event) => {
    if (!menu.contains(event.target) || event.target.closest("a")) menu.open = false;
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu.open) {
      menu.open = false;
      menu.querySelector("summary").focus();
    }
  });
}

// Sample actions only swap the card for a confirmation. Nothing is sent or saved.
for (const button of document.querySelectorAll("[data-reply]")) {
  const card = button.closest(".sample");
  button.hidden = false;
  button.addEventListener("click", () => {
    const result = document.createElement("p");
    result.className = "result";
    const reset = document.createElement("button");
    reset.type = "button";
    reset.textContent = "Reset";
    result.append(button.dataset.reply, reset);
    card.after(result);
    card.hidden = true;
    reset.focus({ preventScroll: true });
    reset.addEventListener("click", () => {
      result.remove();
      card.hidden = false;
      button.focus({ preventScroll: true });
    });
  });
}

// Copy button.
for (const button of document.querySelectorAll("[data-copy]")) {
  const source = document.getElementById(button.dataset.copy);
  const label = button.querySelector("span");
  if (!source || !navigator.clipboard) continue;
  button.hidden = false;
  let timer;
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(source.textContent.trim());
      label.textContent = "Copied";
    } catch {
      label.textContent = "Select and copy";
    }
    clearTimeout(timer);
    timer = setTimeout(() => (label.textContent = "Copy"), 2000);
  });
}

// Download button: the installer for this computer, when the page can tell which.
const LATEST = "https://github.com/TisaneFruitRouge/mimi/releases/latest/download/";
const download = document.getElementById("download");
const note = document.getElementById("download-note");

function point(file, label, os, extra) {
  download.href = LATEST + file;
  download.querySelector("span").textContent = label;
  for (const a of document.querySelectorAll(`.packages a[data-os="${os}"]`)) a.classList.add("yours");
  if (extra) {
    note.replaceChildren(...extra);
    note.hidden = false;
  }
}

function link(text, href) {
  const a = document.createElement("a");
  a.href = href;
  a.textContent = text;
  return a;
}

async function pickDownload() {
  if (!download) return;
  const ua = navigator.userAgent;
  const platform = navigator.userAgentData?.platform ?? navigator.platform ?? "";
  if (/iPhone/i.test(ua)) {
    download.href = "#iphone";
    download.querySelector("span").textContent = "Mimi for iPhone";
    download.querySelector("svg").remove();
    note.textContent = "Private testing · Requires iOS 26";
    note.hidden = false;
    return;
  }
  // Avoid offering a desktop installer on Android or an iPad reporting itself as a Mac.
  if (/iPad|Android/i.test(ua)) return;
  if (/Mac/i.test(platform) && navigator.maxTouchPoints <= 1) {
    // Browsers built on Chromium can tell Apple silicon from Intel; Safari and Firefox
    // always say "Intel", so Apple silicon (every Mac since late 2020) is the default.
    let arch = "";
    try {
      arch = (await navigator.userAgentData?.getHighEntropyValues(["architecture"]))?.architecture ?? "";
    } catch {
      // Not available: keep the default.
    }
    if (arch === "x86") {
      point("Mimi_x64.dmg", "Download for Mac", "mac-intel", [
        "For Intel Macs · ",
        link("Mac with Apple silicon?", LATEST + "Mimi_aarch64.dmg"),
      ]);
    } else {
      point("Mimi_aarch64.dmg", "Download for Mac", "mac-arm", [
        "For Apple silicon · ",
        link("Mac with Intel?", LATEST + "Mimi_x64.dmg"),
      ]);
    }
  } else if (/Linux/i.test(platform) && !/arm|aarch64/i.test(platform + ua)) {
    download.title = "AppImage for 64-bit Intel and AMD";
    point("Mimi_amd64.AppImage", "Download for Linux", "linux", [
      "Free and open source · ",
      link("All downloads", "#install"),
    ]);
  }
}
pickDownload();
