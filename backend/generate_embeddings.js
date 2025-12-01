import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import OpenAI from "openai";

dotenv.config();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

async function generateEmbeddings() {
  // 1. Get all pages without embeddings
  const { data: pages, error } = await supabase
    .from("website_pages")
    .select("*")
    .filter("embedding", "is", null);   // <--- FIXED

  if (error) {
    console.error("Supabase error:", error);
    return;
  }

  if (!pages || pages.length === 0) {
    console.log("No pages found or all embeddings already generated.");
    return;
  }

  for (const page of pages) {
    console.log(`Generating embedding for: ${page.title}`);

    // 2. Generate embedding
    const embeddingRes = await openai.embeddings.create({
      model: "text-embedding-3-small",
      input: page.content,
    });

    const embedding = embeddingRes.data[0].embedding;

    // 3. Save back into Supabase
    await supabase
      .from("website_pages")
      .update({ embedding })
      .eq("id", page.id);

    console.log(`Saved: ${page.title}`);
  }

  console.log("✨ Done generating all embeddings!");
}

generateEmbeddings();
