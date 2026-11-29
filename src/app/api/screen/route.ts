import { NextRequest, NextResponse } from "next/server";

interface TurnInput {
  role: string;
  location: string;
  language: string;
  step: number;
  transcript: string;
  noisy?: boolean;
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as TurnInput;
  const text = (body.transcript || "").trim();

  if (body.noisy || text.length < 2) {
    return NextResponse.json({
      status: "retry",
      reply:
        body.language === "Hindi / Hinglish"
          ? "Line par thoda noise aaya ya awaaz clear nahi thi. Kya aap thoda clear ya quiet jagah se bol sakte hain?"
          : "There was some background noise or the audio wasn't clear. Could you repeat that briefly from a quieter spot?",
      extracted: null,
    });
  }

  const lower = text.toLowerCase();
  const hasExperience =
    /\b(\d+\s*(year|yr|saal|month)|experience|delivery|retail|sales|work|kaam)\b/i.test(
      lower
    );
  const hasAssetOrSkill =
    /\b(bike|scooter|two-wheeler|license|driving|computer|excel|fluent|hindi|telugu|tamil|english)\b/i.test(
      lower
    );
  const canJoinSoon =
    /\b(immediate|immediately|today|tomorrow|kal|aaj|week|hafte|days|din|ready)\b/i.test(
      lower
    );

  // Optional live LLM enhancement when GEMINI_API_KEY is configured
  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey && body.step >= 3) {
    try {
      const prompt = `You are SwarScreen, an AI voice hiring assistant for Indian frontline/SMB roles (${body.role} in ${body.location}).
Candidate language mode: ${body.language}.
Candidate latest spoken response: "${text}".
Return ONLY valid JSON with keys: "summary" (1 concise sentence), "score" (number 1-10), "recommendation" ("FAST-TRACK" or "HOLD").`;

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
          }),
        }
      );

      if (res.ok) {
        const data = await res.json();
        const raw =
          data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
        const cleaned = raw.replace(/```json|```/g, "").trim();
        const parsed = JSON.parse(cleaned);

        return NextResponse.json({
          status: "completed",
          reply:
            "Dhanyavaad! Your voice screening is complete and your structured scorecard is ready on the right.",
          scorecard: {
            score: Number(parsed.score) || 8,
            recommendation:
              parsed.recommendation === "HOLD" ? "HOLD" : "FAST-TRACK",
            summary:
              parsed.summary ||
              `Screened candidate for ${body.role} in ${body.location}.`,
            checks: {
              experience: hasExperience || text.length > 10,
              readinessOrAsset: hasAssetOrSkill || text.length > 12,
              availability: canJoinSoon || text.length > 8,
            },
          },
        });
      }
    } catch {
      // Fall through to zero-key deterministic evaluation so app never fails
    }
  }

  const nextQuestions: Record<number, string> = {
    1: `Great, noted. For the ${body.role} role in ${body.location}, do you have a two-wheeler, license, or key skills needed for the shift?`,
    2: "Got it. How soon can you start working if selected—immediately, within a few days, or next week?",
  };

  if (body.step < 3) {
    return NextResponse.json({
      status: "next",
      reply:
        nextQuestions[body.step] ||
        "Thanks for sharing that. Can you confirm your joining availability?",
    });
  }

  const points =
    5 +
    (hasExperience ? 2 : 1) +
    (hasAssetOrSkill ? 2 : 0) +
    (canJoinSoon ? 1 : 0);
  const score = Math.min(10, Math.max(4, points));

  return NextResponse.json({
    status: "completed",
    reply:
      "Thank you for completing the quick voice screen. Your summary and scorecard are now ready for the recruiter.",
    scorecard: {
      score,
      recommendation: score >= 7 ? "FAST-TRACK" : "HOLD",
      summary: `Candidate responded to ${body.role} screening in ${body.location} (${body.language}). Latest answer: "${text}".`,
      checks: {
        experience: hasExperience || text.length > 8,
        readinessOrAsset: hasAssetOrSkill || text.length > 8,
        availability: canJoinSoon || text.length > 6,
      },
    },
  });
}
