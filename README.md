# UOS Past Papers

A web application built with Node.js, Express, EJS, and MongoDB to allow students to browse, upload and manage past exam papers for University of swat (UOS). The project provides user authentication, subject and teacher listings, image handling via Cloudinary, and a clean Bootstrap-based front end.

## 🚀 Features

- User registration/login with Passport.js
- Admin role for approving content
- Searchable subjects, teachers, and paper images
- File uploads and Cloudinary integration
- Responsive design using Bootstrap 5

## 🛠️ Setup & Installation

1. Clone the repository:
2. Install dependencies:

   ```bash
   npm install
   ```

3. Create a `.env` file with the following environment variables:

   ```env
   MY_SECRET=yourSessionSecret
   CLOUD_NAME=cloudinaryName
   API_KEY=cloudinaryApiKey
   API_SECRET=cloudinaryApiSecret
   MONGODB_ATLAS_URL=<optional MongoDB connection string>
   ```

4. Run the development server:

   ```bash
   npm start
   ```

5. Open `http://localhost:3000` in your browser.
