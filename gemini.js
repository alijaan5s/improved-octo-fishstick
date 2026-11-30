import { GoogleGenAI } from "@google/genai";

const imageModel = process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image";
const textModel = process.env.GEMINI_TEXT_MODEL || "gemini-3.8-flash";

function getClient() {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    const err = new Error("Server setup incomplete: GEMINI_API_KEY is not configured.");
    err.status = 503;
    throw err;
  }
  return new GoogleGenAI({ apiKey: key });
}

function safeText(response) {
  return (response?.candidates || [])
    .flatMap((candidate) => candidate?.content?.parts || [])
    .filter((part) => typeof part.text === "string")
    .map((part) => part.text)
    .join("\n")
    .trim();
}

function extractImages(response) {
  const parts = (response?.candidates || [])
    .flatMap((candidate) => candidate?.content?.parts || []);
  return parts
    .filter((part) => part.inlineData?.data)
    .map((part) => {
      const mimeType = part.inlineData.mimeType || "image/png";
      return {
        url: `data:${mimeType};base64,${part.inlineData.data}`,
        mime_type: mimeType
      };
    });
}

export async function generateImages({ prompt, negative_prompt, style, aspect_ratio, resolution, n }) {
  const ai = getClient();
  const stylePrompt = style && style !== "None" ? `Visual style: ${style}.` : "";
  const ratioPrompt = aspect_ratio ? `Compose the image in an aspect ratio of ${aspect_ratio}.` : "";
  const resolutionPrompt = resolution === "ultra"
    ? "Create a highly detailed, high-quality image."
    : resolution === "high"
      ? "Create a detailed, high-quality image."
      : "";
  const negativePrompt = negative_prompt ? `Avoid these elements: ${negative_prompt}.` : "";
  const fullPrompt = [prompt, stylePrompt, ratioPrompt, resolutionPrompt, negativePrompt]
    .filter(Boolean).join("\n");

  const count = Math.max(1, Math.min(Number(n) || 1, 4));
  const images = [];
  // Gemini image generation commonly returns one image per generation request.
  // Repeat bounded requests when the frontend asks for more than one.
  for (let i = 0; i < count; i += 1) {
    const response = await ai.models.generateContent({
      model: imageModel,
      contents: [{ role: "user", parts: [{ text: fullPrompt }] }],
      config: { responseModalities: ["TEXT", "IMAGE"] }
    });
    images.push(...extractImages(response));
    if (images.length >= count) break;
  }

  if (!images.length) {
    const explanation = "Gemini returned no image. Confirm the selected model supports image generation and that your Google AI Studio project has access.";
    const err = new Error(explanation);
    err.status = 502;
    throw err;
  }
  return { images: images.slice(0, count), model: imageModel };
}

export async function enhancePrompt(prompt) {
  const ai = getClient();
  const response = await ai.models.generateContent({
    model: textModel,
    contents: [{
      role: "user",
      parts: [{
        text: `Improve this image-generation prompt. Preserve the user's original intent. Return only the improved prompt, with no explanation:\n\n${prompt}`
      }]
    }]
  });
  const enhanced = safeText(response);
  if (!enhanced) {
    const err = new Error("Gemini returned an empty prompt enhancement.");
    err.status = 502;
    throw err;
  }
  return { enhanced_prompt: enhanced, model: textModel };
}
