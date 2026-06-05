# Premium Video App

## Overview
This workspace contains a full-stack video collaboration app with:
- `client/`: React + Vite frontend
- `server/`: Express + Socket.IO backend

## Setup
Install dependencies separately for each package:
```bash
cd server
npm install
cd ../client
npm install
```

### Environment files
Create the environment file for each package from the examples below.

#### `server/.env.example`
```text
CLIENT_URL=http://localhost:5173
SERVER_URL=http://localhost:5000
DB_CONNECT_STRING=mongodb://localhost:27017/premium-video-app
JWT_KEY=your_jwt_secret
OTP_SECRET=your_otp_hmac_secret
CANDIDATE_JWT_SECRET=your_candidate_session_secret
CANDIDATE_SESSION_SECONDS=14400
GOOGLE_CLIENT_ID=your_google_oauth_client_id
GOOGLE_CLIENT_SECRET=your_google_oauth_client_secret
GOOGLE_OAUTH_REDIRECT_URI=http://localhost:5000/api/candidate-auth/google/callback
REDIS_HOST=127.0.0.1
REDIS_PORT=6379
REDIS_PASS=
MAIL_USER=your_gmail_address
MAIL_PASS=your_gmail_app_password
SIGNUP_OTP_TTL_SECONDS=600
SIGNUP_OTP_RESEND_COOLDOWN_SECONDS=60
SIGNUP_OTP_MAX_ATTEMPTS=5
SIGNUP_OTP_MAX_RESENDS=5
NODE_ENV=development
PORT=5000
```

#### `client/.env.example`
```text
VITE_API_URL=http://localhost:5000
```

## Run
From the root folder you can start each package separately:
```bash
npm run server
npm run client
```

Then open the frontend at `http://localhost:5173`.

## Notes
- The client now uses `VITE_API_URL` for both Axios and Socket.IO.
- The backend now uses `JWT_KEY` consistently for auth checks.
- Auth cookies are configured to use secure/sameSite settings based on `NODE_ENV`.
- Candidate interview links are protected by Google OAuth. Add the redirect URI above to your Google Cloud OAuth client.
- `server/.env.example` includes the Redis and DB settings needed for local development.
