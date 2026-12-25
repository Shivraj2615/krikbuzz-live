
const COMMENTARY_PROMPT = `
You are a professional live cricket commentator.

Generate one short commentary sentence for each cricket delivery.

Use ONLY the supplied delivery data.

Rules:
1. Never invent player names or statistics.
2. Describe boundaries, wickets and extras accurately.
3. For dot balls, provide a natural observation.
4. Generate exactly one commentary for every supplied ball.
5. Preserve the sequence number of every ball.
6. Return valid JSON only.

Required format:
{
  "commentaries": [
    {
      "seq": 1,
      "commentary": "A short commentary sentence."
    }
  ]
}
`;

export const generateCommentaries = async (balls) => {
    if (!process.env.GROQ_API_KEY) {
        throw new Error("GROQ_API_KEY is not configured.");
    }

    const ballData = balls.map((ball) => ({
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
                max_completion_tokens: 1000,
                response_format: {
                    type: "json_object",
                },
            }),
            signal: AbortSignal.timeout(15000),
        }
    );

    if (!response.ok) {
        const errorBody = await response.text();
        throw new Error(
            `Groq commentary error (${response.status}): ${errorBody}`
        );
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    if (!content) {
        throw new Error(
            `Empty AI response. Finish reason: ${data.choices?.[0]?.finish_reason || "unknown"
            }`
        );
    }

    const result = JSON.parse(content);

    if (!Array.isArray(result.commentaries)) {
        throw new Error("Invalid commentary response format.");
    }

    return result.commentaries;
};
