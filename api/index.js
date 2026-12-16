import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import Post from './models/Post.js';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json({ limit: '4.5mb' }));

let isConnected = false;
const connectDB = async () => {
  if (!process.env.MONGODB_URI) return false;
  if (isConnected) return true;
  await mongoose.connect(process.env.MONGODB_URI);
  isConnected = true;
  return true;
};

let ai = null;
const getAI = () => {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error(
      'GEMINI_API_KEY is not set. Add it under Vercel > Project > Settings > Environment Variables, then redeploy.'
    );
  }
  if (!ai) ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return ai;
};

const RETRYABLE_PATTERN = /\b(503|429|500)\b|UNAVAILABLE|high demand|overloaded|RESOURCE_EXHAUSTED/i;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Retries temporary Gemini failures (503 overload, 429 rate limit) with backoff,
// then tries an optional fallback model set via GEMINI_FALLBACK_MODEL.
const generateWithRetry = async (params) => {
  const models = [...new Set([params.model, process.env.GEMINI_FALLBACK_MODEL].filter(Boolean))];
  const MAX_ATTEMPTS = 3;
  let lastErr;

  for (const model of models) {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        return await getAI().models.generateContent({ ...params, model });
      } catch (err) {
        lastErr = err;
        if (!RETRYABLE_PATTERN.test(err.message || '')) throw err;
        console.warn(`Gemini ${model} busy (attempt ${attempt}/${MAX_ATTEMPTS})`);
        if (attempt < MAX_ATTEMPTS) await sleep(1500 * 2 ** (attempt - 1));
      }
    }
  }
  throw lastErr;
};

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'watch-seo-generator' });
});

app.post('/api/generate', async (req, res) => {
  try {
    const { imageBase64, mimeType, notes } = req.body;

    if (!imageBase64) {
      return res.status(400).json({ error: 'No watch image provided.' });
    }

    const prompt = `
      You are an expert horologist, luxury watch curator, and Instagram SEO specialist.
      Examine the watch photograph carefully—look at dial layout, markers/indices, hands, bezel, crown/pushers, case material and finish, bracelet or strap, and any visible branding or reference clues.
      ${notes ? `Additional seller context/notes: "${notes}"` : ''}

      Identify the watch as accurately as possible and produce a high-engagement, SEO-optimized Instagram post tailored for watch collectors and buyers.
      Return ONLY valid JSON with this exact schema (no markdown code fences):
      {
        "brandModel": "Identified Brand and Model Name",
        "referenceNumber": "Estimated Reference Number (or 'Verify Caseback' if not clearly identifiable)",
        "watchSpecs": "Concise 1-line summary of key visual & horological features (case size/material, dial, bezel, movement/strap clues)",
        "caption": "Strong opening hook on line 1, followed by horological highlights, collector appeal, naturally woven SEO keywords, and a clear Call-To-Action (DM / link in bio).",
        "seoKeywords": ["8 to 12 high-intent watch and model search keywords/phrases"],
        "hashtags": ["20 tiered hashtags mixing broad watch tags, collector/style tags, and brand/model-specific tags without leading # symbols"],
        "altText": "Descriptive, keyword-rich Instagram Accessibility Alt Text for visual search and screen readers."
      }
    `;

    let response;
    try {
      response = await generateWithRetry({
        model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
        contents: [
          { role: 'user', parts: [
            { text: prompt },
            { inlineData: { data: imageBase64, mimeType: mimeType || 'image/jpeg' } },
          ] },
        ],
      });
    } catch (aiErr) {
      console.error('Gemini request failed:', aiErr);
      if (RETRYABLE_PATTERN.test(aiErr.message || '')) {
        throw new Error('Gemini is busy right now. Wait a minute and try again.');
      }
      throw new Error(`Gemini request failed: ${aiErr.message}`);
    }

    const rawText = (response.text || '').replace(/```json|```/g, '').trim();
    let parsedData;
    try {
      parsedData = JSON.parse(rawText);
    } catch {
      console.error('Gemini returned non-JSON:', rawText.slice(0, 500));
      throw new Error('Gemini returned a response that was not valid JSON. Try a clearer photo.');
    }

    try {
      const dbReady = await connectDB();
      if (dbReady) {
        const savedPost = await Post.create(parsedData);
        return res.json(savedPost);
      }
    } catch (dbErr) {
      console.warn('MongoDB save skipped:', dbErr.message);
    }

    return res.json({
      _id: Date.now().toString(),
      ...parsedData,
      createdAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Generation Error:', error);
    return res.status(500).json({
      error: `Failed to analyze the watch image. ${error.message}`,
    });
  }
});

app.get('/api/history', async (req, res) => {
  try {
    const dbReady = await connectDB();
    if (!dbReady) {
      return res.json([]);
    }
    const posts = await Post.find().sort({ createdAt: -1 }).limit(15);
    return res.json(posts);
  } catch (error) {
    console.warn('History fetch skipped:', error.message);
    return res.json([]);
  }
});

if (process.env.NODE_ENV !== 'production') {
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
}

export default app;
