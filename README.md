PROFILEX – User Profile Card Generator

Your Identity, Beautifully Presented.

PROFILEX is a full-stack web application that allows users to create professional profile cards by entering their name, bio, and profile image URL.

The application uses a Python Flask backend to validate user information and return a JSON response through a REST API. The frontend dynamically generates an attractive profile card using the backend response.

🚀 Features

- User profile creation.
- Full name input.
- Bio input with character validation.
- Profile image URL input.
- REST API integration.
- Flask backend validation.
- Dynamic profile card generation.
- JSON request and response handling.
- Error handling and user notifications.
- XSS protection using safe DOM methods.
- Responsive and modern UI design.
- Mobile and desktop compatibility.

🛠️ Technologies Used

Frontend

- HTML5
- CSS3
- JavaScript
- Fetch API

Backend

- Python
- Flask
- Flask-CORS
- REST API
- JSON

Deployment

- GitHub
- Netlify (Frontend)
- Render (Backend)

📂 Project Structure

PROFILEX/
│
├── frontend/
│   ├── index.html
│   ├── style.css
│   ├── script.js
│   ├── netlify.toml
│   └── assets/
│
├── backend/
│   ├── app.py
│   └── requirements.txt
│
├── .gitignore
└── README.md

⚙️ Installation and Setup

1. Clone Repository

git clone https://github.com/YOUR_USERNAME/profilex-user-profile-generator.git
cd profilex-user-profile-generator

2. Install Backend Dependencies

cd backend
pip install -r requirements.txt

3. Run Flask Backend

python app.py

The backend will run locally at:

"http://127.0.0.1:5000"

4. Run Frontend

Open "frontend/index.html" using a local development server.

Configure the API base URL in "script.js" to connect to the Flask backend.

🔗 API Documentation

POST /profile

Creates and validates a user profile.

Request Body:

{
  "name": "Your Name",
  "bio": "Engineering Student",
  "image_url": "https://example.com/profile.jpg"
}

Expected Functionality:

- Validate user information.
- Return JSON response.
- Generate profile card using backend response.

Response Codes:

Status Code| Description
200| Profile created successfully
400| Invalid input
500| Server error

GET /health

Checks backend server availability.

🧪 Testing

The following test cases should be verified:

1. Valid profile submission.
2. Empty field validation.
3. Invalid image URL validation.
4. Bio exceeding 300 characters.
5. XSS security testing.
6. Backend connection failure handling.

🌐 Deployment

Frontend – Netlify

1. Push the frontend source code to GitHub.
2. Connect the GitHub repository to Netlify.
3. Configure the frontend publish directory.
4. Deploy the website.
5. Copy the deployed Netlify URL.

Backend – Render

1. Connect the GitHub repository to Render.
2. Configure the backend root directory as "backend".
3. Set the build command:

pip install -r requirements.txt

4. Set the start command:

gunicorn app:app

5. Deploy the Flask backend.
6. Copy the Render backend URL.
7. Configure the frontend API base URL.
8. Update CORS to allow the deployed Netlify origin.
9. Redeploy and test the complete application.

🔐 Security

- Server-side input validation.
- Safe DOM rendering.
- XSS protection.
- Invalid input handling.
- Secure API communication using HTTPS in production.

🎯 Project Objective

The main objective of PROFILEX is to demonstrate frontend and backend integration using a REST API, server-side validation, JSON communication, and dynamic user profile card generation.

👨‍💻 Author

Project: PROFILEX – User Profile Card Generator

Repository: profilex-user-profile-generator

📜 License

This project is developed for educational and academic purposes.
