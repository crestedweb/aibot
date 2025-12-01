import dotenv from "dotenv";
dotenv.config();

console.log("SUPABASE_URL:", process.env.SUPABASE_URL);
console.log("SUPABASE_KEY:", process.env.SUPABASE_KEY ? "✅ Loaded" : "❌ Missing");
console.log("OPENAI_KEY:", process.env.OPENAI_KEY ? "✅ Loaded" : "❌ Missing");
