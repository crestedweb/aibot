import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import OpenAI from "openai";

dotenv.config();
const app = express();
app.use(cors());
app.use(express.json());

// --- Supabase setup ---
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

// --- OpenAI setup ---
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// --- Synonyms map for semantic expansion ---
const SYNONYMS = {
  location: [
    "where are you",
    "office",
    "address",
    "head office",
    "your location",
  ],
  price: ["cost", "how much", "fee", "charges", "pricing"],
  services: [
    "what do you offer",
    "what can you do",
    "your services",
    "solutions",
  ],
};

// --- Utility to expand keywords ---
function expandKeywords(question) {
  const expanded = [question.toLowerCase()];
  for (const group of Object.values(SYNONYMS)) {
    if (group.some((s) => question.toLowerCase().includes(s))) {
      expanded.push(group[0]); // push canonical keyword
    }
  }
  return expanded;
}

// --- Compute cosine similarity ---
function cosineSim(a, b) {
  let dot = 0.0,
    normA = 0.0,
    normB = 0.0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

// --- Ask route ---
app.post("/ask", async (req, res) => {
  const { email, phone, question, sessionStarted } = req.body;

  try {
    // Step 1: Ask for email/phone if missing
    if (!email || !phone) {
      return res.json({
        answer:
          "Please provide your email and phone number to continue (e.g., example@mail.com, +234123456789).",
        source: "Welcome",
      });
    }

    // Step 2: First-time session greeting
    if (!sessionStarted) {
      // Save initial session in DB (upsert prevents duplicates)
      await supabase
        .from("user_requests")
        .upsert(
          { email, phone, question: "Session Started" },
          { onConflict: ["email", "phone"] }
        );

      return res.json({
        answer: "Hello! Thank you! How can I help you at Ezrillee today?",
        source: "Welcome",
      });
    }

    // Step 3: Check Ezrille embeddings first
    const { data: ezRows } = await supabase.from("ezrille").select("*");
    const questionEmbeddingRes = await openai.embeddings.create({
      model: "text-embedding-3-small",
      input: question,
    });
    const questionEmbedding = questionEmbeddingRes.data[0].embedding;

    let bestMatch = null;
    let bestScore = 0.0;
    const threshold = 0.75;

    for (const row of ezRows) {
      if (!row.embedding) continue; // skip if no embedding
      const score = cosineSim(questionEmbedding, row.embedding);
      if (score > bestScore) {
        bestScore = score;
        bestMatch = row;
      }
    }

    if (bestScore >= threshold && bestMatch) {
      // Save question to DB
      await supabase.from("user_requests").insert([{ email, phone, question }]);

      return res.json({
        answer: `Oh, I see! ${bestMatch.answer} 😊`,
        source: "Ezrille DB",
      });
    }

    // Step 4: Fallback to document RAG
    const { data: documents } = await supabase.rpc("match_documents", {
      query_embedding: questionEmbedding,
      match_count: 5,
    });

    if (!documents || documents.length === 0) {
      // Save question anyway
      await supabase.from("user_requests").insert([{ email, phone, question }]);

      return res.json({
        answer: "Sorry, I could not find an answer to your question.",
        source: "No Data Found",
      });
    }

    const contextText = documents.map((d) => d.content).join("\n---\n");
    const responseGPT = await openai.chat.completions.create({
      model: "gpt-4.1-mini",
      messages: [
        {
          role: "system",
          content: `You are a helpful assistant for Ezrillee. Use the following context to answer the user's question:\n${contextText}`,
        },
        { role: "user", content: question },
      ],
    });

    const answer = responseGPT.choices[0].message.content;

    // Save question + answer to DB
    await supabase.from("user_requests").insert([{ email, phone, question }]);

    res.json({ answer, source: "Supabase RAG" });
  } catch (err) {
    console.error(err);
    res
      .status(500)
      .json({ answer: "Error processing request.", source: "Server Error" });
  }
});

app.listen(5000, () =>
  console.log("Chatbot backend running on http://localhost:5000")
);
