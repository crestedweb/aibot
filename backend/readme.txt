// -------------------------------------------------------
// Elements
// -------------------------------------------------------
const chatButton = document.getElementById("chatButton");
const chatPanel = document.getElementById("chatPanel");
const closeChat = document.getElementById("closeChat");
const chatTeaser = document.getElementById("chatTeaser");
const chatBody = document.getElementById("chatBody");
const messageInput = document.getElementById("messageInput");
const sendMessageButton = document.getElementById("send-message");

// -------------------------------------------------------
// Session State
// -------------------------------------------------------
let userEmail = null;
let userPhone = null;
let sessionStarted = false;

// -------------------------------------------------------
// Show Welcome Message
// -------------------------------------------------------
const showWelcomeMessage = () => {
  const msg = createMessageElement(
    `<div class="message-text">
        Please provide your email and phone number to continue 
        (e.g., example@mail.com, +234123456789).
     </div>`,
    ["bot-message"]
  );
  chatBody.appendChild(msg);
};
showWelcomeMessage();

// -------------------------------------------------------
// Create Chat Bubbles
// -------------------------------------------------------
function createMessageElement(content, classes = []) {
  const div = document.createElement("div");
  div.classList.add("chat-message", ...classes);
  div.innerHTML = content;
  return div;
}

// -------------------------------------------------------
// Teaser
// -------------------------------------------------------
setTimeout(() => chatTeaser.classList.add("show"), 2000);
chatTeaser.addEventListener("click", () => {
  chatPanel.classList.add("show");
  chatTeaser.style.display = "none";
});

// -------------------------------------------------------
// Open/Close Chat
// -------------------------------------------------------
chatButton.addEventListener("click", () => chatPanel.classList.toggle("show"));
closeChat.addEventListener("click", () => chatPanel.classList.remove("show"));

// -------------------------------------------------------
// Parse Email + Phone
// -------------------------------------------------------
function extractContactInfo(message) {
  let email = null;
  let phone = null;

  const parts = message.split(/[\s,]+/);

  for (let part of parts) {
    part = part.trim().replace(/[.)]+$/g, ""); // clean punctuation

    if (!email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(part)) {
      email = part;
    }

    if (!phone && /^[+]?[\d]{6,15}$/.test(part)) {
      phone = part;
    }
  }

  return { email, phone };
}

// -------------------------------------------------------
// Send Message Handler
// -------------------------------------------------------
const handleOutgoingMessage = async (e) => {
  e?.preventDefault();

  const userMessage = messageInput.value.trim();
  if (!userMessage) return;
  messageInput.value = "";

  // Show user bubble
  const outgoing = createMessageElement(
    `<div class="message-text">${userMessage}</div>`,
    ["user-message"]
  );
  chatBody.appendChild(outgoing);

  // Show thinking bubble
  const incoming = createMessageElement(
    `<div class="message-text">
        <div class="thinking-indicator">
            <div class="dot"></div>
            <div class="dot"></div>
            <div class="dot"></div>
        </div>
     </div>`,
    ["bot-message", "thinking"]
  );
  chatBody.appendChild(incoming);
  chatBody.scrollTop = chatBody.scrollHeight;

  // -------------------------------------------------------
  // Contact not yet collected → parse it
  // -------------------------------------------------------
  if (!sessionStarted) {
    const { email, phone } = extractContactInfo(userMessage);

    if (email) userEmail = email;
    if (phone) userPhone = phone;

    if (!userEmail || !userPhone) {
      incoming.querySelector(
        ".message-text"
      ).innerHTML = `Please provide your email and phone number to continue 
         (e.g., example@mail.com, +234123456789).`;
      incoming.classList.remove("thinking");
      return;
    }

    // Contact collected
    sessionStarted = true;

    incoming.querySelector(
      ".message-text"
    ).innerHTML = `Hello! Thank you! How can I help you at Ezrillee today?`;
    incoming.classList.remove("thinking");
    return;
  }

  // -------------------------------------------------------
  // After session start → send message to backend
  // -------------------------------------------------------
  try {
    const response = await fetch("http://localhost:5000/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: userEmail,
        phone: userPhone,
        question: userMessage,
        sessionStarted: true,
      }),
    });

    const data = await response.json();

    incoming.querySelector(".message-text").innerHTML = `${
      data.answer || "Sorry, I could not find an answer to your question."
    }
       <br><small style="opacity:0.6">${data.source || ""}</small>`;
  } catch (error) {
    incoming.querySelector(".message-text").innerHTML =
      "Error connecting to server.";
  }

  incoming.classList.remove("thinking");
  chatBody.scrollTop = chatBody.scrollHeight;
};

// -------------------------------------------------------
// Event Listeners
// -------------------------------------------------------
sendMessageButton.addEventListener("click", handleOutgoingMessage);
messageInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) handleOutgoingMessage(e);
});
------------------------------------------------
server-----
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import OpenAI from "openai";
import axios from "axios";
import * as cheerio from "cheerio";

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

// --- Website URLs to scrape ---
const WEBSITE_URLS = [
  "https://www.ezrillee.com",
  "https://www.ezrillee.com/about",
  "https://www.ezrillee.com/careers",
  "https://www.ezrillee.com/company-overview",
  "https://www.ezrillee.com/mission-vision",
  "https://www.ezrillee.com/services",
  "https://www.ezrillee.com/resources",
  "https://www.ezrillee.com/industries",
  "https://www.ezrillee.com/enterprises-solutions",
  "https://www.ezrillee.com/retail",
  "https://www.ezrillee.com/small-business-solutions",
  "https://www.ezrillee.com/tech-startups",
  "https://www.ezrillee.com/products",
  "https://www.ezrillee.com/blogs",
  "https://www.ezrillee.com/contact",
];

// --- Scrape website ---
async function scrapeWebsite(urls) {
  let allText = "";
  for (const url of urls) {
    try {
      const { data: html } = await axios.get(url);
      const $ = cheerio.load(html);
      $("h1, h2, h3, p, li").each((i, el) => {
        const text = $(el).text().trim();
        if (text.length > 0) allText += text + "\n";
      });
    } catch (err) {
      console.error(`Error scraping ${url}:`, err.message);
    }
  }
  return allText;
}

// --- Ask route ---
app.post("/ask", async (req, res) => {
  const { email, phone, question, sessionStarted } = req.body;

  try {
    // --- Step 1: Ask for email/phone if missing ---
    if (!email || !phone) {
      return res.json({
        answer:
          "Please provide your email and phone number to continue (e.g., example@mail.com, +234123456789).",
        source: "Welcome",
      });
    }

    // --- Step 2: Save email/phone for new users (ONLY ONCE) ---
    const { data: existingUser, error: findErr } = await supabase
      .from("user_requests")
      .select("*")
      .eq("email", email)
      .eq("phone", phone)
      .limit(1)
      .maybeSingle();

    if (!existingUser) {
      // Save new user record
      await supabase.from("user_requests").insert({
        email,
        phone,
        question: "SESSION STARTED",
      });
    }

    // --- Step 3: First time after contact provided ---
    if (!sessionStarted) {
      return res.json({
        answer: "Hello! Thank you! How can I help you at Ezrillee today?",
        source: "Welcome",
      });
    }

    // --- Step 4: Save every user question to DB ---
    await supabase.from("user_requests").insert({
      email,
      phone,
      question,
    });

    // --- Step 5: Search ezrille table first ---
    const { data: ezrilleResults, error: ezErr } = await supabase
      .from("ezrille")
      .select("*")
      .ilike("question", `%${question}%`);

    if (ezrilleResults && ezrilleResults.length > 0) {
      return res.json({
        answer: ezrilleResults[0].answer,
        source: "Ezrille DB",
      });
    }

    // --- Step 6: Fallback to RAG documents ---
    const embeddingResponse = await openai.embeddings.create({
      model: "text-embedding-3-small",
      input: question,
    });

    const questionEmbedding = embeddingResponse.data[0].embedding;

    const { data: documents } = await supabase.rpc("match_documents", {
      query_embedding: questionEmbedding,
      match_count: 5,
    });

    if (!documents || documents.length === 0) {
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
          content: `You are an Ezrillee support assistant. Use the context to answer:\n${contextText}`,
        },
        { role: "user", content: question },
      ],
    });

    const answer = responseGPT.choices[0].message.content;

    return res.json({
      answer,
      source: "Documents RAG",
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      answer: "Server error.",
      source: "Error",
    });
  }
});

app.listen(5000, () =>
  console.log("Chatbot backend running on http://localhost:5000")
);
