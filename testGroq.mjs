import { config } from "dotenv";
import Groq from "groq-sdk";

config({ path: ".env.local" });

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY
});

async function main() {
  const chatCompletion = await groq.chat.completions.create({
    messages: [
      {
        role: "user",
        content: "Explain the importance of fast language models"
      }
    ],
    model: "llama-3.1-8b-instant"
  });

  console.log(chatCompletion.choices[0]?.message?.content || "");
}

main().catch((error) => {
  console.error(error);
});