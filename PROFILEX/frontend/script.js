/**
 * PROFILEX Frontend Controller (Vanilla JS + Fetch API)
 *
 * DEPLOYMENT CONFIGURATION:
 * 1. During local development (localhost / 127.0.0.1), requests automatically
 *    route to LOCAL_API_URL ("http://127.0.0.1:5000").
 * 2. After deploying PROFILEX/backend on Render, replace PRODUCTION_API_URL
 *    below with your live Render Web Service URL (no trailing slash), e.g.:
 *    const PRODUCTION_API_URL = "https://profilex-api.onrender.com";
 */
const LOCAL_API_URL = "http://127.0.0.1:5000";
const PRODUCTION_API_URL = "https://profilex-api.onrender.com";

const isLocalHost =
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1";

const API_BASE_URL = (
  window.PROFILEX_API_URL || (isLocalHost ? LOCAL_API_URL : PRODUCTION_API_URL)
).replace(/\/+$/, "");

const DEFAULT_AVATAR_PATH = "assets/default-avatar.svg";
const MAX_BIO_LENGTH = 300;
const VALID_CARD_THEMES = ["blue", "purple", "dark", "minimal"];
const THEME_STORAGE_KEY = "profilex-ui-mode";

const DEFAULT_AVATAR_DATA_URL =
  "data:image/svg+xml;charset=utf-8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><defs><linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#E0E7FF"/><stop offset="100%" stop-color="#EDE9FE"/></linearGradient><linearGradient id="fg" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#2563EB"/><stop offset="100%" stop-color="#7C3AED"/></linearGradient></defs><rect width="240" height="240" rx="28" fill="url(#bg)"/><circle cx="120" cy="92" r="38" fill="url(#fg)" opacity="0.88"/><path d="M52 204c0-35.346 30.445-64 68-64s68 28.654 68 64" fill="url(#fg)" opacity="0.88"/></svg>'
  );

// DOM Elements
const form = document.getElementById("profile-form");
const nameInput = document.getElementById("full-name");
const bioInput = document.getElementById("bio");
const imageUrlInput = document.getElementById("image-url");
const bioCounter = document.getElementById("bio-counter");

const generateBtn = document.getElementById("generate-btn");
const generateSpinner = document.getElementById("generate-spinner");
const generateLabel = document.getElementById("generate-label");
const clearBtn = document.getElementById("clear-btn");

const themeModeToggle = document.getElementById("theme-mode-toggle");
const themeModeLabel = document.getElementById("theme-mode-label");
const cardThemeButtons = document.querySelectorAll("[data-card-theme]");

const previewPanelTitle = document.getElementById("preview-panel-title");
const previewPanelSubtitle = document.getElementById("preview-panel-subtitle");
const viewSwitch = document.getElementById("view-switch");
const viewVerifiedBtn = document.getElementById("view-verified-btn");
const viewDraftBtn = document.getElementById("view-draft-btn");

const statusBanner = document.getElementById("status-banner");
const emptyCardState = document.getElementById("empty-card-state");
const cardStage = document.getElementById("card-stage");
const exportableCardWrap = document.getElementById("exportable-card-wrap");
const profileCard = document.getElementById("profile-card");

const cardAvatar = document.getElementById("card-avatar");
const imageFallbackNote = document.getElementById("image-fallback-note");
const cardName = document.getElementById("card-name");
const cardMeta = document.getElementById("card-meta");
const cardBio = document.getElementById("card-bio");
const cardId = document.getElementById("card-id");

const verifiedActions = document.getElementById("verified-actions");
const downloadPngBtn = document.getElementById("download-png-btn");
const downloadSpinner = document.getElementById("download-spinner");
const downloadLabel = document.getElementById("download-label");
const shareBtn = document.getElementById("share-btn");
const shareLabel = document.getElementById("share-label");
const copyJsonBtn = document.getElementById("copy-json-btn");

const presetNithyaBtn = document.getElementById("preset-nithya");
const presetArjunBtn = document.getElementById("preset-arjun");
const toastRegion = document.getElementById("toast-region");

const fieldErrors = {
  name: document.getElementById("error-name"),
  bio: document.getElementById("error-bio"),
  image_url: document.getElementById("error-image_url"),
};

const fieldInputs = {
  name: nameInput,
  bio: bioInput,
  image_url: imageUrlInput,
};

let selectedCardTheme = "blue";
let previewMode = "draft"; // "draft" | "verified"
let lastServerPayload = null;

// --- Toast Notifications (XSS-safe via textContent) ---
function showToast(type, message) {
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.setAttribute("role", "status");

  const textSpan = document.createElement("span");
  textSpan.textContent = message;

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "toast-close";
  closeBtn.setAttribute("aria-label", "Dismiss notification");
  closeBtn.textContent = "×";
  closeBtn.addEventListener("click", () => toast.remove());

  toast.appendChild(textSpan);
  toast.appendChild(closeBtn);
  toastRegion.appendChild(toast);

  setTimeout(() => {
    if (toast.parentNode) {
      toast.remove();
    }
  }, 4200);
}

// --- Light / Dark UI Mode ---
function applyUiTheme(mode) {
  const isDark = mode === "dark";
  document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
  themeModeToggle.setAttribute("aria-pressed", String(isDark));
  themeModeLabel.textContent = isDark ? "Light Mode" : "Dark Mode";
  try {
    localStorage.setItem(THEME_STORAGE_KEY, isDark ? "dark" : "light");
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function initUiTheme() {
  let saved = null;
  try {
    saved = localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    saved = null;
  }
  if (saved === "dark" || saved === "light") {
    applyUiTheme(saved);
  } else {
    const prefersDark =
      window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches;
    applyUiTheme(prefersDark ? "dark" : "light");
  }
}

// --- Card Theme Management ---
function applyCardThemeClass(themeName) {
  const safeTheme = VALID_CARD_THEMES.includes(themeName) ? themeName : "blue";
  VALID_CARD_THEMES.forEach((theme) => {
    profileCard.classList.remove(`theme-${theme}`);
  });
  profileCard.classList.add(`theme-${safeTheme}`);
}

function setCardTheme(themeName) {
  selectedCardTheme = VALID_CARD_THEMES.includes(themeName) ? themeName : "blue";
  cardThemeButtons.forEach((btn) => {
    const isActive = btn.getAttribute("data-card-theme") === selectedCardTheme;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-pressed", String(isActive));
  });
  applyCardThemeClass(selectedCardTheme);
}

// --- Form Helpers ---
function updateBioCounter() {
  const count = bioInput.value.length;
  bioCounter.textContent = `${count} / ${MAX_BIO_LENGTH}`;
  bioCounter.classList.toggle("over-limit", count > MAX_BIO_LENGTH);
}

function setLoadingState(isLoading) {
  generateBtn.disabled = isLoading;
  clearBtn.disabled = isLoading;
  generateSpinner.classList.toggle("hidden", !isLoading);
  generateLabel.textContent = isLoading ? "Generating..." : "Generate Profile";
}

function clearStatusBanner() {
  statusBanner.textContent = "";
  statusBanner.className = "status-banner hidden";
}

function showStatusBanner(type, message) {
  statusBanner.textContent = message;
  statusBanner.className = `status-banner ${type}`;
}

function clearFieldErrors() {
  Object.keys(fieldErrors).forEach((key) => {
    const errorEl = fieldErrors[key];
    const inputEl = fieldInputs[key];
    if (errorEl) {
      errorEl.textContent = "";
      errorEl.classList.add("hidden");
    }
    if (inputEl) {
      inputEl.classList.remove("invalid");
      inputEl.removeAttribute("aria-invalid");
    }
  });
}

function showFieldError(field, message) {
  const errorEl = fieldErrors[field];
  const inputEl = fieldInputs[field];
  if (errorEl) {
    errorEl.textContent = message;
    errorEl.classList.remove("hidden");
  }
  if (inputEl) {
    inputEl.classList.add("invalid");
    inputEl.setAttribute("aria-invalid", "true");
    inputEl.focus();
  }
}

function applySafeAvatar(urlString) {
  imageFallbackNote.textContent = "";
  imageFallbackNote.classList.add("hidden");

  if (typeof urlString === "string" && urlString.trim().startsWith("https://")) {
    const cleanUrl = urlString.trim();
    cardAvatar.onerror = () => {
      cardAvatar.onerror = null;
      cardAvatar.src = DEFAULT_AVATAR_PATH;
      imageFallbackNote.textContent =
        "Image could not be loaded — showing default profile placeholder.";
      imageFallbackNote.classList.remove("hidden");
    };
    cardAvatar.src = cleanUrl;
  } else {
    cardAvatar.onerror = null;
    cardAvatar.src = DEFAULT_AVATAR_PATH;
  }
}

// --- Render Live Draft (while typing) vs Verified Card (strictly from server JSON) ---
function renderDraftPreview() {
  const draftName = nameInput.value.trim();
  const draftBio = bioInput.value.trim();
  const draftUrl = imageUrlInput.value.trim();

  if (!draftName && !draftBio && !draftUrl && !lastServerPayload) {
    emptyCardState.classList.remove("hidden");
    cardStage.classList.add("hidden");
    verifiedActions.classList.add("hidden");
    previewPanelTitle.textContent = "Live Draft Preview";
    previewPanelSubtitle.textContent = "Updates as you type · Submit to verify with Flask";
    return;
  }

  previewPanelTitle.textContent = "Live Draft Preview";
  previewPanelSubtitle.textContent = "Unsaved draft · Submit to generate verified card";
  applyCardThemeClass(selectedCardTheme);

  // XSS-SAFE RENDERING via textContent
  cardName.textContent = draftName || "Your Name";
  cardBio.textContent = draftBio || "Your bio preview will appear here as you type.";
  cardMeta.textContent = `Draft Preview · ${bioInput.value.length} / ${MAX_BIO_LENGTH} chars`;
  cardId.textContent = "Pending backend verification";

  applySafeAvatar(draftUrl);

  profileCard.classList.remove("animate-reveal");
  emptyCardState.classList.add("hidden");
  cardStage.classList.remove("hidden");
  verifiedActions.classList.add("hidden");
}

function renderVerifiedCard(serverResponse, animate = true) {
  const profile = serverResponse.profile;
  lastServerPayload = serverResponse;
  previewMode = "verified";

  previewPanelTitle.textContent = "Generated Card Output";
  previewPanelSubtitle.textContent = "Constructed from verified Flask JSON response";

  viewSwitch.classList.remove("hidden");
  viewVerifiedBtn.classList.add("active");
  viewVerifiedBtn.setAttribute("aria-pressed", "true");
  viewDraftBtn.classList.remove("active");
  viewDraftBtn.setAttribute("aria-pressed", "false");

  applyCardThemeClass(selectedCardTheme);

  // XSS-SAFE RENDERING: Use textContent exclusively from server response; never innerHTML.
  cardName.textContent = profile.name;
  cardBio.textContent = profile.bio;

  const formattedDate = profile.created_at
    ? new Date(profile.created_at).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "Verified";

  cardMeta.textContent = `Verified Profile · ${profile.bio_length ?? profile.bio.length} chars · ${formattedDate}`;
  cardId.textContent = `ID ${profile.id}`;

  applySafeAvatar(profile.image_url);

  if (animate) {
    profileCard.classList.remove("animate-reveal");
    void profileCard.offsetWidth;
    profileCard.classList.add("animate-reveal");
  }

  emptyCardState.classList.add("hidden");
  cardStage.classList.remove("hidden");
  verifiedActions.classList.remove("hidden");
}

function switchPreviewMode(mode) {
  previewMode = mode;
  if (mode === "verified" && lastServerPayload) {
    renderVerifiedCard(lastServerPayload, false);
  } else {
    viewVerifiedBtn.classList.remove("active");
    viewVerifiedBtn.setAttribute("aria-pressed", "false");
    viewDraftBtn.classList.add("active");
    viewDraftBtn.setAttribute("aria-pressed", "true");
    renderDraftPreview();
  }
}

function resetStudio() {
  form.reset();
  updateBioCounter();
  clearFieldErrors();
  clearStatusBanner();
  lastServerPayload = null;
  previewMode = "draft";
  viewSwitch.classList.add("hidden");
  verifiedActions.classList.add("hidden");
  cardStage.classList.add("hidden");
  emptyCardState.classList.remove("hidden");
  previewPanelTitle.textContent = "Live Draft Preview";
  previewPanelSubtitle.textContent = "Updates as you type · Submit to verify with Flask";
  cardAvatar.src = DEFAULT_AVATAR_PATH;
  imageFallbackNote.textContent = "";
  imageFallbackNote.classList.add("hidden");
  showToast("success", "Studio cleared.");
}

// --- Form Submission (POST /profile) ---
async function handleSubmit(event) {
  event.preventDefault();
  clearFieldErrors();
  clearStatusBanner();

  const payload = {
    name: nameInput.value,
    bio: bioInput.value,
    image_url: imageUrlInput.value,
    theme: selectedCardTheme,
  };

  setLoadingState(true);

  try {
    const response = await fetch(`${API_BASE_URL}/profile`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    });

    let data;
    try {
      data = await response.json();
    } catch {
      const msg = "Received an invalid response from the backend server.";
      showStatusBanner("error", msg);
      showToast("error", msg);
      return;
    }

    if (!response.ok) {
      const errMsg =
        (data && typeof data.error === "string" && data.error) ||
        "Validation failed. Please check your inputs.";

      if (data && typeof data.field === "string" && fieldErrors[data.field]) {
        showFieldError(data.field, errMsg);
      }
      showStatusBanner("error", errMsg);
      showToast("error", errMsg);
      return;
    }

    if (
      !data ||
      data.status !== "success" ||
      !data.profile ||
      typeof data.profile.name !== "string" ||
      typeof data.profile.bio !== "string" ||
      typeof data.profile.image_url !== "string"
    ) {
      const msg = "Server response is missing required profile fields.";
      showStatusBanner("error", msg);
      showToast("error", msg);
      return;
    }

    if (data.profile.theme && VALID_CARD_THEMES.includes(data.profile.theme)) {
      setCardTheme(data.profile.theme);
    }

    renderVerifiedCard(data, true);
    const successMsg =
      data.message || "Profile card generated successfully from backend response.";
    showStatusBanner("success", successMsg);
    showToast("success", successMsg);
  } catch {
    const msg = `Unable to reach the PROFILEX backend at ${API_BASE_URL}. Please ensure the Flask server is running.`;
    showStatusBanner("error", msg);
    showToast("error", "Backend connection failed.");
  } finally {
    setLoadingState(false);
  }
}

// --- Download Card as PNG (html-to-image with CORS-safe image embedding) ---
async function resolveCorsSafeAvatarSrc(src) {
  if (!src || src.startsWith("data:") || src.includes(DEFAULT_AVATAR_PATH)) {
    return {dataUrl: DEFAULT_AVATAR_DATA_URL, usedFallback: false};
  }
  try {
    const resp = await fetch(src, {mode: "cors"});
    if (!resp.ok) throw new Error("Fetch failed");
    const blob = await resp.blob();
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    return {dataUrl, usedFallback: false};
  } catch {
    return {dataUrl: DEFAULT_AVATAR_DATA_URL, usedFallback: true};
  }
}

async function setImageSrcAndWait(imgEl, nextSrc) {
  if (imgEl.getAttribute("src") === nextSrc && imgEl.complete) {
    return;
  }
  await new Promise((resolve) => {
    const done = () => {
      imgEl.removeEventListener("load", done);
      imgEl.removeEventListener("error", done);
      resolve();
    };
    imgEl.addEventListener("load", done, {once: true});
    imgEl.addEventListener("error", done, {once: true});
    imgEl.src = nextSrc;
    setTimeout(done, 1500);
  });
  if (typeof imgEl.decode === "function") {
    await imgEl.decode().catch(() => undefined);
  }
}

async function renderCardToPngDataUrl(node) {
  try {
    return await window.htmlToImage.toPng(node, {
      pixelRatio: 2,
      cacheBust: true,
      backgroundColor: "transparent",
    });
  } catch {
    return await window.htmlToImage.toPng(node, {
      pixelRatio: 2,
      cacheBust: true,
      skipFonts: true,
      backgroundColor: "transparent",
    });
  }
}

async function handleDownloadPng() {
  if (!lastServerPayload || previewMode !== "verified") return;
  if (!window.htmlToImage || typeof window.htmlToImage.toPng !== "function") {
    showToast("error", "PNG export library is still loading. Please try again.");
    return;
  }

  downloadPngBtn.disabled = true;
  downloadSpinner.classList.remove("hidden");
  downloadLabel.textContent = "Exporting PNG...";

  const originalSrc = cardAvatar.getAttribute("src") || DEFAULT_AVATAR_PATH;
  const hadFallbackError = !imageFallbackNote.classList.contains("hidden");
  let swappedForExport = false;

  try {
    const {dataUrl, usedFallback} = await resolveCorsSafeAvatarSrc(originalSrc);
    if (dataUrl && !originalSrc.startsWith("data:")) {
      await setImageSrcAndWait(cardAvatar, dataUrl);
      swappedForExport = true;
    }

    const pngDataUrl = await renderCardToPngDataUrl(exportableCardWrap);

    const slug = lastServerPayload.profile.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "card";

    const link = document.createElement("a");
    link.download = `profilex-${slug}.png`;
    link.href = pngDataUrl;
    document.body.appendChild(link);
    link.click();
    link.remove();

    showToast(
      "success",
      usedFallback
        ? "PNG exported (remote image blocked CORS, used default avatar)."
        : "Profile card downloaded as PNG."
    );
  } catch {
    showToast("error", "Could not export PNG. Please try again.");
  } finally {
    if (swappedForExport && !hadFallbackError) {
      cardAvatar.src = originalSrc;
    }
    downloadPngBtn.disabled = false;
    downloadSpinner.classList.add("hidden");
    downloadLabel.textContent = "Download PNG";
  }
}

// --- Web Share API with Clipboard Fallback ---
async function copyTextSafely(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    await navigator.clipboard.writeText(text);
    return;
  }
  const temp = document.createElement("textarea");
  temp.value = text;
  temp.setAttribute("readonly", "");
  temp.style.position = "fixed";
  temp.style.opacity = "0";
  document.body.appendChild(temp);
  temp.select();
  document.execCommand("copy");
  temp.remove();
}

async function handleShareProfile() {
  if (!lastServerPayload) return;
  const {name, bio} = lastServerPayload.profile;
  const shareText = `${name}\n${bio}\n\nCreated with PROFILEX`;

  shareBtn.disabled = true;
  shareLabel.textContent = "Sharing...";

  try {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `${name} — PROFILEX`,
          text: shareText,
          url: window.location.href,
        });
        shareLabel.textContent = "Shared";
        showToast("success", "Profile shared successfully.");
        return;
      } catch (err) {
        if (err && err.name === "AbortError") {
          shareLabel.textContent = "Share Profile";
          return;
        }
        // Fall through to clipboard if Web Share is restricted
      }
    }

    await copyTextSafely(shareText);
    shareLabel.textContent = "Copied";
    showToast("success", "Profile summary copied to clipboard.");
  } catch {
    showToast("error", "Unable to share or copy profile.");
  } finally {
    shareBtn.disabled = false;
    setTimeout(() => {
      shareLabel.textContent = "Share Profile";
    }, 1600);
  }
}

// --- Event Wiring ---
initUiTheme();

themeModeToggle.addEventListener("click", () => {
  const current = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
  applyUiTheme(current === "dark" ? "light" : "dark");
});

cardThemeButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const theme = btn.getAttribute("data-card-theme") || "blue";
    setCardTheme(theme);
  });
});

[nameInput, bioInput, imageUrlInput].forEach((inputEl) => {
  inputEl.addEventListener("input", () => {
    updateBioCounter();
    if (!lastServerPayload || previewMode === "draft") {
      renderDraftPreview();
    } else {
      previewPanelSubtitle.textContent = "Form modified · Submit to update verified card";
    }
  });
});

viewVerifiedBtn.addEventListener("click", () => switchPreviewMode("verified"));
viewDraftBtn.addEventListener("click", () => switchPreviewMode("draft"));

form.addEventListener("submit", handleSubmit);
clearBtn.addEventListener("click", resetStudio);
downloadPngBtn.addEventListener("click", handleDownloadPng);
shareBtn.addEventListener("click", handleShareProfile);

copyJsonBtn.addEventListener("click", async () => {
  if (!lastServerPayload) return;
  try {
    await copyTextSafely(JSON.stringify(lastServerPayload, null, 2));
    const original = copyJsonBtn.textContent;
    copyJsonBtn.textContent = "Copied";
    showToast("success", "Backend JSON response copied to clipboard.");
    setTimeout(() => {
      copyJsonBtn.textContent = original;
    }, 1600);
  } catch {
    showToast("error", "Clipboard permission was denied by the browser.");
  }
});

presetNithyaBtn.addEventListener("click", () => {
  clearFieldErrors();
  clearStatusBanner();
  nameInput.value = "Nithyasri";
  bioInput.value =
    "Engineering Student building full-stack web applications with Flask, REST APIs, and accessible UI architecture.";
  imageUrlInput.value =
    window.location.protocol === "https:"
      ? new URL("assets/sample-nithya.jpg", window.location.href).href
      : "https://example.com/nithyasri-profile.jpg";
  updateBioCounter();
  if (!lastServerPayload || previewMode === "draft") {
    renderDraftPreview();
  }
});

presetArjunBtn.addEventListener("click", () => {
  clearFieldErrors();
  clearStatusBanner();
  nameInput.value = "Meera Nair";
  bioInput.value =
    "Product Designer crafting clean design systems, spatial typography, and resilient user interfaces.";
  imageUrlInput.value =
    window.location.protocol === "https:"
      ? new URL("assets/sample-arjun.jpg", window.location.href).href
      : "https://example.com/meera-profile.jpg";
  updateBioCounter();
  if (!lastServerPayload || previewMode === "draft") {
    renderDraftPreview();
  }
});

updateBioCounter();
renderDraftPreview();
