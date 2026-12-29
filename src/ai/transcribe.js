// Speech-to-text with provider routing (the AI gateway).
//   Provider 1 (edge/cloud): Gemini API - available from Ethiopia, free tier documented.
//   Provider 2 (device edge, offline): fixtures / manual entry - deterministic, zero network.
// This is degradation-ladder steps 1-3 of the SDLC blueprint (Section 11.6): the demo must
// survive a data outage, so the offline path is a first-class citizen, not an afterthought.

const GEMINI_MODEL = "gemini-2.0-flash";

export async function transcribe({ env, fileId = null, fixture = null, mimeType = "audio/ogg" }) {
  if (env.GEMINI_API_KEY && fileId && env.TELEGRAM_BOT_TOKEN) {
    try {
      const text = await geminiTranscribe({ env, fileId, mimeType });
      return { text, source: "gemini", lang: null };
    } catch (err) {
      console.error("gemini transcribe failed, falling back:", err);
    }
  }
  if (fixture) {
    return { text: fixture.transcript, source: "fixture", lang: fixture.lang };
  }
  const err = new Error("no transcription source available");
  err.code = "NO_SOURCE";
  throw err;
}

async function telegramFilePath(env, fileId) {
  const res = await fetch(
    `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/getFile?file_id=${encodeURIComponent(fileId)}`
  );
  const data = await res.json();
  if (!data.ok) throw new Error("telegram getFile failed: " + JSON.stringify(data.description || data));
  return data.result.file_path;
}

async function geminiTranscribe({ env, fileId, mimeType }) {
  const filePath = await telegramFilePath(env, fileId);
  const audio = await fetch(
    `https://api.telegram.org/file/bot${env.TELEGRAM_BOT_TOKEN}/${filePath}`
  );
  const bytes = Buffer.from(await audio.arrayBuffer());
  const prompt =
    "Transcribe this voice note verbatim in the language it is spoken (Afaan Oromo, " +
    "Amharic, or Somali are expected). Reply with ONLY the transcript text, nothing else.";
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${env.GEMINI_API_KEY}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        contents: [
          { role: "user", parts: [{ text: prompt }, { inlineData: { mimeType, data: bytes.toString("base64") } }] },
        ],
      }),
    }
  );
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("gemini returned no transcript: " + JSON.stringify(data).slice(0, 300));
  return text.trim();
}
