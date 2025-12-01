import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import OpenAI from "openai";

dotenv.config();

// --- Setup ---
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_KEY
);
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

async function generateEmbeddings() {
  try {
    console.log("Fetching ezrille data...");

    // 1. Fetch all records
    const { data: rows, error } = await supabase.from("ezrille").select("*");

    if (error) {
      console.error("DB fetch error:", error);
      return;
    }

    for (const row of rows) {
      const text = `${row.question} | ${row.answer}`;

      console.log("Embedding:", text);

      // 2. Generate embedding
      const res = await openai.embeddings.create({
        model: "text-embedding-3-large",
        input: text,
      });

      const embedding = res.data[0].embedding;

      // 3. Save embedding back to table
      const { error: updateError } = await supabase
        .from("ezrille")
        .update({ embedding })
        .eq("id", row.id);

      if (updateError) {
        console.error("Failed to update row:", updateError);
      } else {
        console.log(`Updated row ID ${row.id}`);
      }

      // Small delay to avoid rate limits
      await new Promise((r) => setTimeout(r, 300));
    }

    console.log("Embedding generation completed!");
  } catch (err) {
    console.error("Fatal error:", err);
  }
}

generateEmbeddings();
