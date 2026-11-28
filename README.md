# AI Flower Classifier & Universal Vision AI (Vercel Ready)

A clean, Streamlit-styled **AI Flower Classifier** (`Iris Setosa`, `Iris Versicolor`, `Iris Virginica`) and universal multimodal **Vision AI** web application ready for instant deployment on **Vercel** or local Node.js environments.

---

## Features

- **Direct Flower Image Upload & Classification**:
  - Upload any flower image (`JPG`, `JPEG`, `PNG`, `WEBP` up to 10MB) from your phone or computer.
  - Identifies **Iris Setosa**, **Iris Versicolor**, **Iris Virginica**, or any other flower species.
  - Displays predicted class (`Prediction: Iris Setosa`), model confidence percentage (`Model Confidence: 96.4%`), 3-class probability bars, and bilingual (English & Arabic) morphological analysis.
- **Export & Sharing**:
  - Download formatted **PDF Reports** (with embedded uploaded image and bilingual support), **Copy** results to clipboard, **Share** results, and view recent upload history.
- **MLPClassifier vs. Image AI Comparison**:
  - Interactive numeric `MLPClassifier` simulator comparing traditional 4-number sepal/petal measurements against visual image classification.
- **Universal Multimodal Vision & Comparison**:
  - Upload 1–4 images for general-purpose visual understanding, OCR text extraction, or side-by-side two-image comparison.

---

## Deploying to Vercel

This project includes `/vercel.json` and `/api/index.ts` configured for **Vercel**:

1. Push the project to a GitHub repository or import it directly into **Vercel**.
2. In your Vercel project **Settings → Environment Variables**, add:
   - `GEMINI_API_KEY` = your Gemini API key (or `AI_PROVIDER=openai` and `OPENAI_API_KEY` if using OpenAI).
3. Click **Deploy**. Vercel automatically builds the Vite frontend (`dist/`) and deploys `/api/*` as Serverless Functions.

---

## Local Development

```bash
npm install
npm run dev
```

Runs on `http://localhost:3000`.
