# EduData – Unified Education Interface (SIH)

EduData is a full-stack web application built for **Smart India Hackathon (SIH)**.  
It acts as a **Unified Education Interface** for students, teachers, institutions, and government bodies.

The platform focuses on:

- Digital student lifecycle management  
- Real-time analytics & reports  
- Institution performance based on NIRF-style parameters  
- Secure communication & notifications  

---

## 🚀 Tech Stack

**Frontend**

- React + TypeScript (Vite)
- Tailwind CSS / modern responsive UI
- Axios / Fetch for API calls

**Backend**

- Node.js + Express
- TypeScript
- MongoDB (Atlas / local)
- Twilio (for SMS / notifications)
- JWT-based authentication (planned/used if enabled)

**Other**

- Git & GitHub for version control
- Environment variables via `.env` files (not committed to Git)

---

## 📁 Project Structure

```bash
edudata-main/
│
├── edudata-backend/       # Node + Express + TypeScript API
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   └── index.ts
│   ├── dist/              # Compiled JS (build output)
│   ├── package.json
│   └── .env               # Backend environment variables (NOT committed)
│
├── edudata-frontend/      # React frontend (Vite)
│   ├── src/
│   ├── public/
│   ├── package.json
│   ├── .env               # Frontend environment variables (NOT committed)
│   └── .env.example       # Example env file (no secrets)
│
├── .gitignore
├── package.json           # Optional root scripts / workspace config
└── README.md
