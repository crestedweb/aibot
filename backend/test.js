console.log("SUPABASE_URL:", process.env.SUPABASE_URL);
console.log("SUPABASE_KEY:", process.env.SUPABASE_SERVICE_ROLE_KEY ? "✅ Loaded" : "❌ Missing");

import { askBot } from "./chat.js";
import dotenv from "dotenv";
dotenv.config();

async function test() {
  const res = await askBot("What services do you offer?");
  console.log(res);
}

test();
