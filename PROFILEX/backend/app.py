"""
PROFILEX Backend — Flask REST API
Validates user profile submissions and returns structured JSON responses.
Production-ready for Render deployment with Gunicorn.
"""

from datetime import datetime, timezone
import logging
import os
import re
from typing import Optional, Tuple
from urllib.parse import urlparse
import uuid

from flask import Flask, jsonify, request
from flask_cors import CORS
from werkzeug.exceptions import HTTPException

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("profilex")

app = Flask(__name__)

# Configure CORS for Netlify frontend & local development.
# In Render, set ALLOWED_ORIGINS="https://your-site.netlify.app"
raw_origins = os.environ.get(
    "ALLOWED_ORIGINS",
    "http://localhost:3000,http://127.0.0.1:3000,http://localhost:5500,http://127.0.0.1:5500,http://localhost:8080",
)
allowed_origins = [origin.strip() for origin in raw_origins.split(",") if origin.strip()]

CORS(
    app,
    resources={
        r"/*": {
            "origins": allowed_origins,
            "methods": ["GET", "POST", "OPTIONS"],
            "allow_headers": ["Content-Type", "Accept"],
        }
    },
)

MAX_NAME_LENGTH = 120
MAX_BIO_LENGTH = 300
MAX_URL_LENGTH = 2048
ALLOWED_THEMES = {"blue", "purple", "dark", "minimal"}
WHITESPACE_IN_URL_RE = re.compile(r"\s")


def error_response(message: str, field: Optional[str] = None, status_code: int = 400):
    payload = {
        "status": "error",
        "error": message,
    }
    if field:
        payload["field"] = field
    return jsonify(payload), status_code


def validate_https_url(url: str) -> Tuple[bool, Optional[str]]:
    if not url.startswith("https://"):
        return False, "Profile image URL must start with https://"
    if len(url) > MAX_URL_LENGTH:
        return False, "Profile image URL is too long (maximum 2048 characters)."
    if WHITESPACE_IN_URL_RE.search(url):
        return False, "Profile image URL must not contain spaces."

    try:
        parsed = urlparse(url)
    except ValueError:
        return False, "Profile image URL is malformed."

    if parsed.scheme != "https" or not parsed.netloc:
        return False, "Profile image URL must be a valid https:// address."

    hostname = parsed.hostname or ""
    if not hostname or ("." not in hostname and hostname != "localhost"):
        return False, "Profile image URL must include a valid domain name."

    return True, None


@app.get("/health")
def health_check():
    return (
        jsonify(
            {
                "status": "healthy",
                "service": "PROFILEX Flask API",
                "timestamp": datetime.now(timezone.utc).isoformat(),
            }
        ),
        200,
    )


@app.post("/profile")
def create_profile():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return error_response(
            "Request body must be a valid JSON object.",
            field="body",
            status_code=400,
        )

    raw_name = data.get("name")
    raw_bio = data.get("bio")
    raw_image_url = data.get("image_url")
    raw_theme = data.get("theme")

    # Validate Full Name
    if not isinstance(raw_name, str) or not raw_name.strip():
        return error_response(
            "Full Name is required and cannot be empty or whitespace.",
            field="name",
            status_code=400,
        )
    name = raw_name.strip()
    if len(name) > MAX_NAME_LENGTH:
        return error_response(
            f"Full Name must not exceed {MAX_NAME_LENGTH} characters.",
            field="name",
            status_code=400,
        )

    # Validate Bio
    if not isinstance(raw_bio, str) or not raw_bio.strip():
        return error_response(
            "Bio is required and cannot be empty or whitespace.",
            field="bio",
            status_code=400,
        )
    bio = raw_bio.strip()
    if len(bio) > MAX_BIO_LENGTH:
        return error_response(
            f"Bio must not exceed {MAX_BIO_LENGTH} characters (received {len(bio)}).",
            field="bio",
            status_code=400,
        )

    # Validate Image URL
    if not isinstance(raw_image_url, str) or not raw_image_url.strip():
        return error_response(
            "Profile Image URL is required and cannot be empty or whitespace.",
            field="image_url",
            status_code=400,
        )
    image_url = raw_image_url.strip()
    is_valid_url, url_error = validate_https_url(image_url)
    if not is_valid_url:
        return error_response(
            url_error or "Invalid Profile Image URL.",
            field="image_url",
            status_code=400,
        )

    # Optional Card Theme (defaults to 'blue' when omitted)
    theme = "blue"
    if raw_theme is not None:
        if not isinstance(raw_theme, str) or raw_theme.strip().lower() not in ALLOWED_THEMES:
            return error_response(
                "Card theme must be one of: blue, purple, dark, minimal.",
                field="theme",
                status_code=400,
            )
        theme = raw_theme.strip().lower()

    profile = {
        "id": str(uuid.uuid4()),
        "name": name,
        "bio": bio,
        "image_url": image_url,
        "theme": theme,
        "bio_length": len(bio),
        "created_at": datetime.now(timezone.utc).isoformat(),
    }

    return (
        jsonify(
            {
                "status": "success",
                "message": "Profile card generated successfully.",
                "profile": profile,
            }
        ),
        200,
    )


@app.errorhandler(404)
def handle_not_found(_err):
    return error_response("Endpoint not found.", status_code=404)


@app.errorhandler(405)
def handle_method_not_allowed(_err):
    return error_response("HTTP method not allowed for this endpoint.", status_code=405)


@app.errorhandler(Exception)
def handle_unexpected_error(err):
    if isinstance(err, HTTPException):
        return error_response(err.description or "HTTP error.", status_code=err.code or 400)
    logger.exception("Unhandled server error: %s", err)
    return error_response("An unexpected server error occurred.", status_code=500)


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    debug_mode = os.environ.get("FLASK_DEBUG", "false").lower() == "true"
    app.run(host="0.0.0.0", port=port, debug=debug_mode)
