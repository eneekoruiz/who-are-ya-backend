# Who Are Ya? Backend

REST API and administrative management interface for the football player guessing game *Who Are Ya?*.

## Tech Stack

- **Runtime & Framework:** Node.js 18+, Express
- **Database & ODM:** MongoDB, Mongoose
- **Authentication & Views:** bcryptjs, express-session, EJS
- **HTTP & Utilities:** cors, dotenv, node-fetch
- **Testing:** Node.js built-in test runner (`node --test`)

## Architecture & Key Decisions

- **RESTful Endpoints:** Serves public player data, daily player IDs, and validation endpoints for guess comparison.
- **Admin Portal (`/admin`):** Session-authenticated views rendered via EJS for manual player curation, data verification, and league management.
- **Database Seeding (`npm run seed`):** Automated import script parsing JSON datasets (`public/json/fullplayers25.json`) into indexed MongoDB collections.

## Local Setup

### Prerequisites

- Node.js 18+
- MongoDB instance (local or MongoDB Atlas)

### Installation

```bash
git clone https://github.com/eneekoruiz/who-are-ya-backend.git
cd who-are-ya-backend
npm install
```

### Environment Configuration

Create a `.env` file from `.env.example`:

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27017/who-are-ya
SESSION_SECRET=your-random-session-secret
PORT=3000
```

### Database Seeding & Execution

```bash
# Seed initial player and team data into MongoDB
npm run seed

# Start server
npm start
```

### Verification

```bash
# Run tests
npm test

# Check health endpoint
curl http://localhost:3000/health
```
