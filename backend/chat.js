import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import OpenAI from "openai";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// Connect to Supabase
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_KEY // your service role key works best
);

// Connect to OpenAI
const openai = new OpenAI({ apiKey: process.env.OPENAI_KEY });

function cosineSim(a, b) {
  let dot = 0.0, normA = 0.0, normB = 0.0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

app.post("/ask", async (req, res) => {
  const { question } = req.body;
  if (!question) return res.status(400).json({ answer: "Question is required." });

  try {
    // Step 1: Generate embedding for the question
    const embeddingRes = await openai.embeddings.create({
      model: "text-embedding-3-small",
      input: question,
    });
    const questionEmbedding = embeddingRes.data[0].embedding;

    // Step 2: Fetch pages from Supabase
    const { data: pages, error } = await supabase
      .from("website_pages")
      .select("id, title, content, embedding")
      .limit(10); // fetch 10 pages

    if (error) throw error;
    if (!pages || pages.length === 0)
      return res.json({ answer: "No pages found in database." });

    // Step 3: Find the best match
    let bestPage = null;
    let bestScore = -1;

    for (const page of pages) {
      if (!page.embedding) continue;

      // Convert embedding from string to array if needed
      const pageEmbedding = Array.isArray(page.embedding)
        ? page.embedding
        : JSON.parse(page.embedding);

      const score = cosineSim(questionEmbedding, pageEmbedding);

      console.log(page.title, score); // <-- check similarity scores

      if (score > bestScore) {
        bestScore = score;
        bestPage = page;
      }
    }

    if (!bestPage) return res.json({ answer: "Sorry, no relevant page found." });

    // Step 4: Generate answer using GPT
    const responseGPT = await openai.chat.completions.create({
      model: "gpt-4.1-mini",
      messages: [
        {
          role: "system",
          content: `You are a helpful assistant. Use the following page content to answer the question:\n${bestPage.content}`,
        },
        { role: "user", content: question },
      ],
    });

    const answer = responseGPT.choices[0].message.content;

    res.json({ answer, source: bestPage.title });

  } catch (err) {
    console.error(err);
    res.status(500).json({ answer: "Error processing request.", source: "Server Error" });
  }
});

app.listen(5000, () => console.log("Backend running on http://localhost:5000"));
