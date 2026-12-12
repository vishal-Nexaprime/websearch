import { NextResponse } from "next/server";
import { z } from "zod";
import { discoverResources } from "../../lib/search";
import { evaluateResources } from "../../lib/evaluation";
import { rankResults } from "../../lib/scoring";
import { demoResults } from "../../lib/demo";

export const maxDuration = 60;


const Body = z.object({
  keyword: z.string().trim().min(2, "Enter at least 2 characters.").max(100, "Keyword is too long."),
  demo: z.boolean().optional(),
});

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail(body.error.issues[0]?.message ?? "Invalid request.", 400);
  const { keyword, demo } = body.data;

  // Demo mode never touches Groq
  if (demo) {
    await new Promise((r) => setTimeout(r, 1200));
    return NextResponse.json({ keyword, demo: true, results: demoResults(keyword) });
  }

  if (!process.env.GROQ_API_KEY) return fail("The server is missing GROQ_API_KEY.", 500);

  try {
    const evidence = await discoverResources(keyword);
    if (evidence.length === 0) return NextResponse.json({ keyword, results: [] });

    const scored = await evaluateResources(keyword, evidence);
    return NextResponse.json({ keyword, results: rankResults(scored) });
  } catch (e: any) {
    if (e?.message === "INVALID_AI_RESPONSE") return fail("The AI returned an unreadable response. Please retry.", 502);
    if (e?.status === 401) return fail("The Groq API key was rejected. Check GROQ_API_KEY.", 502);
    if (e?.status === 429) {
      const wait = e?.headers?.["retry-after"];
      return fail(`Rate limit reached.${wait ? ` Try again in ${wait} seconds.` : " Try again shortly."}`, 429);
    }
    if (e?.name?.includes("Timeout") || e?.code === "ETIMEDOUT") return fail("The search timed out. Please retry.", 504);
    console.error("search failed:", e?.status, e?.message); // never log the key
    return fail("Search failed. Please retry.", 502);
  }
}