# Watch IG SEO Generator

Upload or paste a watch photo and get an identified model, an Instagram caption,
SEO keywords, 20 hashtags, and accessibility alt text. Built with React (Vite),
Express, Google Gemini, and MongoDB.

## Run locally

```bash
npm install
cp .env.example .env        # then add your keys
npm run dev                 # API on :5000, Vite on :5173
```

## Deploy to Vercel via GitHub

1. Create a new GitHub repository and push this folder:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: grocery-themed watch SEO generator"
   git branch -M main
   git remote add origin https://github.com/<your-user>/<your-repo>.git
   git push -u origin main
   ```
2. In Vercel, click **Add New > Project** and import the repository.
3. Vercel detects the settings from `vercel.json`. Leave the defaults:
   - Build command: `npm run build`
   - Output directory: `client/dist`
4. Under **Environment Variables**, add:
   - `GEMINI_API_KEY` (required)
   - `MONGODB_URI` (optional, enables saved posts and server-side history)
5. Click **Deploy**. Each later `git push` redeploys automatically.

## Changing the grocery theme colors

All brand colors and fonts live at the top of `client/src/index.css` in the
`:root` block. Replace the hex values there with your grocery app's palette and
the whole site updates.

## Project structure

```
api/                  Express API (Vercel serverless function)
  index.js            /api/generate, /api/history, /api/health
  models/Post.js      Mongoose schema
client/               React + Vite frontend
  src/index.css       Theme tokens and styles
  src/components/Dashboard.jsx
vercel.json           Build output and API/SPA rewrites
```
