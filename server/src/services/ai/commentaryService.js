
import { GoogleGenAI } from "@google/genai";

const COMMENTARY_PROMPT = `
You are a professional live cricket commentator.

Generate one short, natural cricket commentary sentence for every supplied delivery.

STRICT RULES:
1. Use ONLY the supplied ball data.
2. Never invent player names, player statistics, match statistics, or events.
3. Preserve the exact sequence number (seq) of every delivery.
4. Describe wickets, boundaries, runs, and extras accurately.
5. For a dot ball, provide a natural short observation.
6. Return exactly one commentary for every supplied ball.
7. Keep each commentary concise and suitable for a live cricket application.
8. Return valid JSON only, in this format:

{
  "commentaries": [
    {
      "seq": 1,
      "commentary": "A short commentary sentence."
    }
  ]
}
`;

const prepareBallData = (balls) =>
    balls.map((ball) => ({
        seq: ball.seq,
        innings: ball.innings,
        over: ball.over,
        ballInOver: ball.ballInOver,
        batsmanRuns: ball.batsmanRuns,
        extras: ball.extras,
        totalRuns: ball.totalRuns,
        extraType: ball.extraType,
        isLegalDelivery: ball.isLegalDelivery,
        isWicket: ball.isWicket,
        wicketType: ball.wicketType,
        playerOut: ball.playerOut,
    }));

const validateCommentaries = (result, balls) => {
    if (!result || !Array.isArray(result.commentaries)) {
        throw new Error("Invalid AI commentary response.");
    }

    const expectedSeqs = new Set(balls.map((ball) => ball.seq));
    const receivedSeqs = new Set();

    for (const item of result.commentaries) {
        if (
            !Number.isInteger(item.seq) ||
            !expectedSeqs.has(item.seq) ||
            receivedSeqs.has(item.seq) ||
            typeof item.commentary !== "string" ||
            !item.commentary.trim()
        ) {
            throw new Error("AI returned invalid or duplicate commentary.");
        }

        receivedSeqs.add(item.seq);
    }

    if (receivedSeqs.size !== expectedSeqs.size) {
        throw new Error("AI did not return commentary for every ball.");
    }

    return result.commentaries;
};

const parseJsonResponse = (text) => {
    if (!text) {
        throw new Error("AI returned an empty response.");
    }

    // Handle occasional Markdown JSON fences.
    const cleaned = text
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/\s*```$/, "")
        .trim();

    return JSON.parse(cleaned);
};

// -------------------- GROQ --------------------

export const generateGroqCommentaries = async (balls) => {
    if (!process.env.GROQ_API_KEY) {
        throw new Error("GROQ_API_KEY is not configured.");
    }

    const ballData = prepareBallData(balls);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    try {
        const response = await fetch(
            "https://api.groq.com/openai/v1/chat/completions",
            {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    model:
                        process.env.GROQ_COMMENTARY_MODEL ||
                        "openai/gpt-oss-120b",
                    messages: [
                        {
                            role: "system",
                            content: COMMENTARY_PROMPT,
                        },
                        {
                            role: "user",
                            content: JSON.stringify(ballData),
                        },
                    ],
                    temperature: 0.5,
                    max_completion_tokens: 2048,
                    response_format: {
                        type: "json_object",
                    },
                }),
                signal: controller.signal,
            }
        );

        const data = await response.json();

        if (!response.ok) {
            const error = new Error(
                data?.error?.message || `Groq API error: ${response.status}`
            );

            error.status = response.status;
            error.provider = "groq";

            throw error;
        }

        const content = data?.choices?.[0]?.message?.content;
        const parsed = parseJsonResponse(content);

        return validateCommentaries(parsed, balls);
    } finally {
        clearTimeout(timeout);
    }
};

// -------------------- GEMINI --------------------

export const generateGeminiCommentaries = async (balls) => {
    if (!process.env.GEMINI_API_KEY) {
        throw new Error("GEMINI_API_KEY is not configured.");
    }

    const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
    });

    const ballData = prepareBallData(balls);

    const response = await ai.models.generateContent({
        model:
            process.env.GEMINI_COMMENTARY_MODEL ||
            "gemini-3.5-flash-lite",
        contents: JSON.stringify(ballData),
        config: {
            systemInstruction: COMMENTARY_PROMPT,
            temperature: 0.5,
            responseMimeType: "application/json",
            maxOutputTokens: 2048,
        },
    });

    const parsed = parseJsonResponse(response.text);

    return validateCommentaries(parsed, balls);
};

// Keep this export for compatibility with any existing imports.
export const generateCommentaries = generateGeminiCommentaries;
