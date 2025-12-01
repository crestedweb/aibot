import dotenv from "dotenv";
dotenv.config();

import { createClient } from "@supabase/supabase-js";

// Create Supabase client
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function testFetchPages() {
  const { data, error } = await supabase
    .from("website_pages")
    .select("*")
    .limit(5); // just fetch first 5 rows for testing

  if (error) {
    console.error("Supabase error:", error);
    return;
  }

  console.log("Fetched pages:", data);
}

testFetchPages();
