# PROFILEX — User Profile Card Generator

> **"Your Identity, Beautifully Presented."**

PROFILEX is a full-stack web application that allows users to generate clean, glassmorphic profile cards through a decoupled HTML5/CSS3/Vanilla JavaScript frontend and a Python Flask REST API with strict server-side validation and XSS-safe DOM rendering.

---

## 1. Project Objective

The objective of PROFILEX is to demonstrate real client-server architecture where user input (**Full Name**, **Bio**, and **Profile Image URL**) is sent from a browser client via the Fetch API to a Python Flask backend (`POST /profile`), validated strictly on the server, returned as structured JSON, and rendered safely into a dynamic profile card using only the server's verified response.

---

## 2. Features

- **Glassmorphic Profile Studio**: Modern blue, purple, and white interface with Light Mode and Dark Mode support, smooth animations, and responsive desktop, tablet, and mobile layouts.
- **Live Draft Preview + Verified Card Separation**: Preview edits in real time as you type, while the final generated card is built exclusively from the successful Flask `POST /profile` JSON response.
- **Four Signature Card Themes**: Switch cleanly between **Blue**, **Purple**, **Dark**, and **Minimal** card aesthetics.
- **Download as PNG**: Export the verified profile card as a high-resolution PNG image using `html-to-image` with automatic CORS-safe avatar fallback.
- **Share Profile**: Share verified profiles natively via the Web Share API with an automatic clipboard fallback and toast confirmation.
- **Real REST API Integration**: Submits JSON payloads to `POST /profile` via `fetch()` and checks server health via `GET /health`.
- **Strict Server-Side Validation**: Rejects empty or whitespace-only fields, bios exceeding 300 characters, invalid themes, and non-`https://` image URLs with HTTP `400` JSON responses.
- **XSS-Safe Card Rendering**: Uses `textContent` and `document.createElement()` exclusively—never `innerHTML`—so HTML payloads such as `<b>hello</b>` render strictly as plain text.
- **Resilient Media Handling**: Automatically displays a clean default profile placeholder if an external image URL fails to load.
- **Production-Ready Separation**: Independently deployable frontend (Netlify) and backend (Render).

---

## 3. Technologies Used

- **Frontend**: HTML5, CSS3 (Glassmorphism, Light/Dark CSS Variables, Flexbox & Grid), Vanilla JavaScript (ES6+), Fetch API, `html-to-image`, Web Share API
- **Backend**: Python 3.11+, Flask, Flask-CORS, Gunicorn
- **Deployment & Tooling**: GitHub, Netlify (Frontend), Render (Backend)

---

## 4. Project Folder Structure

```text
PROFILEX/
│
├── frontend/
│   ├── index.html
│   ├── style.css
│   ├── script.js
│   ├── netlify.toml
│   └── assets/
│       ├── card-cover.jpg
│       ├── default-avatar.svg
│       └── sample-nithya.jpg
│
├── backend/
│   ├── app.py
│   └── requirements.txt
│
├── .gitignore
└── README.md
```

---

## 5. Installation Requirements

- **Python**: 3.10 or higher (`python3 --version`)
- **pip**: Python package manager (`pip --version`)
- **Modern Web Browser**: Chrome, Firefox, Edge, or Safari
- **Optional Local Static Server**: Python `http.server` or VS Code Live Server

---

## 6. Local Backend Installation & Running the Flask Server

1. Open a terminal and navigate to the `backend` directory:
   ```bash
   cd PROFILEX/backend
   ```
2. Create and activate a virtual environment:
   ```bash
   python3 -m venv .venv
   # macOS / Linux:
   source .venv/bin/activate
   # Windows PowerShell:
   .venv\Scripts\Activate.ps1
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Start the Flask development server:
   ```bash
   python app.py
   ```
   The API will run at `http://127.0.0.1:5000`. Verify it with:
   ```bash
   curl http://127.0.0.1:5000/health
   ```

---

## 7. Local Frontend Setup

1. Open a second terminal and navigate to `PROFILEX/frontend`:
   ```bash
   cd PROFILEX/frontend
   ```
2. Serve the static frontend locally:
   ```bash
   python3 -m http.server 5500
   ```
3. Open `http://127.0.0.1:5500` in your browser.
4. By default, `script.js` automatically targets `http://127.0.0.1:5000` when running on `localhost` or `127.0.0.1`.

---

## 8. API Endpoint Documentation

### `GET /health`
Checks whether the Flask API is online.

**Response (`200 OK`):**
```json
{
  "status": "healthy",
  "service": "PROFILEX Flask API",
  "timestamp": "2026-12-14T16:45:00+00:00"
}
```

### `POST /profile`
Validates profile inputs and returns a formatted profile payload.

**Validation Rules:**
- `name`: Required string, cannot be empty or whitespace-only (max 120 characters).
- `bio`: Required string, cannot be empty or whitespace-only, maximum **300 characters**.
- `image_url`: Required string, must start with `https://` and have a valid domain.
- `theme`: Optional string (`blue`, `purple`, `dark`, or `minimal`; defaults to `blue`).

---

## 9. Example POST Request and Response

**Request (`POST /profile`):**
```json
{
  "name": "Nithyasri",
  "bio": "Engineering Student",
  "image_url": "https://example.com/profile.jpg",
  "theme": "blue"
}
```

**Success Response (`200 OK`):**
```json
{
  "status": "success",
  "message": "Profile card generated successfully.",
  "profile": {
    "id": "8e3b2f61-5c4b-4b67-9a4a-8d7c58a9e2b1",
    "name": "Nithyasri",
    "bio": "Engineering Student",
    "image_url": "https://example.com/profile.jpg",
    "theme": "blue",
    "bio_length": 19,
    "created_at": "2026-12-14T16:45:12.123456+00:00"
  }
}
```

**Validation Error Response (`400 Bad Request`):**
```json
{
  "status": "error",
  "error": "Profile image URL must start with https://",
  "field": "image_url"
}
```

---

## 10. Backend Deployment Steps on Render

1. Push the `PROFILEX` repository to GitHub.
2. Log in to [Render](https://render.com) and click **New + -> Web Service**.
3. Connect your GitHub repository.
4. Configure the service settings:
   - **Root Directory**: `backend`
   - **Runtime**: `Python 3`
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `gunicorn app:app --bind 0.0.0.0:$PORT`
5. Add Environment Variable (once Netlify URL is known, update it):
   - **Key**: `ALLOWED_ORIGINS`
   - **Value**: `https://your-netlify-site.netlify.app`
6. Click **Create Web Service**. Once deployed, copy your Render service URL (for example, `https://profilex-api.onrender.com`).

---

## 11. Frontend Deployment Steps on Netlify

1. Log in to [Netlify](https://app.netlify.com) and click **Add new site -> Import an existing project**.
2. Connect your GitHub repository.
3. Configure build settings (pre-configured via `frontend/netlify.toml`):
   - **Base directory**: `frontend`
   - **Publish directory**: `.`
   - **Build command**: *(leave blank — static HTML/CSS/JS)*
4. Click **Deploy site** and note your live Netlify URL (for example, `https://profilex-studio.netlify.app`).

---

## 12. Connecting Frontend and Backend

1. Open `PROFILEX/frontend/script.js` and update `PRODUCTION_API_URL` at the top of the file with your deployed Render URL:
   ```javascript
   const LOCAL_API_URL = "http://127.0.0.1:5000";
   const PRODUCTION_API_URL = "https://profilex-api.onrender.com";
   ```
2. In your Render dashboard under **Environment -> Environment Variables**, set `ALLOWED_ORIGINS` to your exact Netlify domain (`https://profilex-studio.netlify.app`) and save to trigger a quick redeploy.
3. Commit and push the updated `script.js` to GitHub—Netlify will automatically redeploy.

---

## 13. Screenshots

After running locally or deploying, capture and save screenshots in `docs/` and link them here:
- `Desktop Studio View` — Form & generated glassmorphic profile card side-by-side
- `Validation Error State` — Server-returned HTTP 400 validation feedback
- `Mobile Responsive View` — Stacked mobile form and card layout

---

## 14. Testing Instructions

Run through all verification scenarios against the running Flask backend:

1. **TEST 1 – Valid Submission**: Enter `"Nithyasri"`, `"Engineering Student"`, and a valid `https://` image URL. Submit and verify the profile card is rendered from the `200 OK` JSON response.
2. **TEST 2 – Empty Fields**: Submit the form with blank or whitespace-only fields. Verify the backend returns HTTP `400` and the UI displays clear field validation errors.
3. **TEST 3 – Invalid Image URL**: Enter `http://example.com/photo.jpg` or `ftp://example.com/photo.jpg`. Verify the backend returns HTTP `400` with `"Profile image URL must start with https://"`.
4. **TEST 4 – Long Bio (>300 Characters)**: Paste 301+ characters into the Bio field and submit. Verify the backend returns HTTP `400` and displays the length validation error.
5. **TEST 5 – HTML / XSS Security**: Enter `<b>hello</b>` or `<img src=x onerror=alert(1)>` in the Bio or Name field and submit. Verify it appears literally as plain text (`<b>hello</b>`) in both Live Draft and Verified Card views with zero HTML execution.
6. **TEST 6 – Backend Connection Failure**: Stop the Flask server and submit the form. Verify the UI displays a clear backend connection error message and toast notification without crashing.
7. **TEST 7 – Live Preview vs Verified Card Separation**: Type in the form to verify Live Draft updates immediately while Download PNG and Share remain locked until `POST /profile` succeeds.
8. **TEST 8 – Card Themes, Light/Dark Mode, PNG Export & Web Share**: Switch between **Blue**, **Purple**, **Dark**, and **Minimal** card themes, toggle Light/Dark mode, download the verified card as a PNG, and test Share Profile (Web Share API or clipboard fallback).
