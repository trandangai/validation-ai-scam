Google AI Studio + Firebase Web App

A modern web application built with Vite and Google AI Studio, connected to Firebase for authentication, cloud database storage, and file hosting.

✨ Features

Frontend: Built with Vite for fast development and optimized production builds.

Database: Cloud Firestore integration for real-time data storage and retrieval.

Authentication: Firebase Auth support (Email/Password, Google Sign-In, etc.).

AI-Powered: Prototyped and generated using Google AI Studio.

🛠️ Prerequisites

Before running this project locally, make sure you have:

Node.js (v18 or higher recommended)

A Firebase project with a registered Web App

🚀 Getting Started

1. Clone the repository

git clone https://github.com/trandangai/validation-ai-scam.git
cd validation-ai-scam


2. Install dependencies

npm install


3. Configure Environment Variables

Create a .env file in the root directory of the project (or configure these variables in your Google AI Studio Environment Variables / Secrets panel) and add your Firebase credentials:

VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project_id.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project_id.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
VITE_FIREBASE_APP_ID=your_app_id
VITE_FIREBASE_DATABASE_ID=(default)


Where to find these values:

Go to the Firebase Console → Project Settings (Gear icon) → General → Your apps → select your Web App (</>) to view your firebaseConfig.

4. Run the development server

npm run dev


Open your browser and navigate to the local URL shown in your terminal (typically http://localhost:5173).

🔒 Firebase Setup Checklist

[ ] Firestore Database: Enabled in the Firebase Console (Build > Firestore Database).

[ ] Authentication: Desired sign-in providers enabled (Build > Authentication).

[ ] Authorized Domains: Add your deployment domain (and localhost for testing) under Authentication > Settings > Authorized domains.

[ ] Security Rules: Configure production Firestore rules before launching publicly.

📦 Build for Production

To create a production-ready bundle:

npm run build


📄 License

This project is licensed under the MIT License.
