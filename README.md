# UOS Past Papers

A concise full-stack Express.js app to browse, upload, and manage University past exam papers.

Key features:

- Teachers → Subjects → Papers browsing flow.
- Image viewer with zoom, download, and multi-page navigation.
- Paper downloads include a dynamically applied UOS watermark; images viewed on
  the site remain original.
- Search across papers, subjects, and images.
- Full CRUD for authorized users (add/edit/delete teachers, subjects, papers, users).
- Users can edit or delete their content within 30 hours; afterwards admin approval is required.
- Admin role: manage users, teachers, subjects, and papers.
- Public pages: Home, Course, Donations, About, Participants (click a participant to view their profile and uploads).
- Responsive UI with mobile/tablet support and dark/light modes.
- Authentication: login and registration with role-based access control (required to add or modify content).

Quick start:

1. Install dependencies: `npm install`
2. Add environment variables (session secret, Cloudinary keys, MongoDB URI).
3. Start the app: `npm start`
4. Open port 3000 on localhost

Tech: Express.js, EJS, MongoDB, Cloudinary, Passport.js (auth)

## live link

[watch video demo](https://www.linkedin.com/posts/naeemullah-%7E-081059352_ous-past-papers-my-second-major-project-ugcPost-7441709504129449984-rNK-/?utm_source=share&utm_medium=member_desktop&rcm=ACoAAFftsiEB4tZusIFGExXzwDNsmOyFmnG3S1s)