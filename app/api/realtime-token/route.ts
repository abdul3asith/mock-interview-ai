import { NextResponse } from "next/server";
import { isRoundType, loadInterviewConfig, type RoundType } from "@/lib/interview-config";

export const runtime = "nodejs";

const OPENAI_REALTIME_MODEL = process.env.OPENAI_REALTIME_MODEL ?? "gpt-realtime-2";

type RealtimeTokenRequest = {
  company?: string;
  round?: string;
};

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return NextResponse.json(
      { error: "OPENAI_API_KEY is not configured. Add it to .env.local." },
      { status: 500 }
    );
  }

  let body: RealtimeTokenRequest = {};

  try {
    body = (await request.json()) as RealtimeTokenRequest;
  } catch {
    body = {};
  }

  const round: RoundType = body.round && isRoundType(body.round) ? body.round : "behavioral";

  try {
    const { company, question, instructions, roundInstructions } = await loadInterviewConfig({
      companySlug: body.company ?? "stripe",
      round
    });

    const response = await fetch("https://api.openai.com/v1/realtime/client_secrets", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "OpenAI-Safety-Identifier": "local-mvp-user"
      },
      body: JSON.stringify({
        expires_after: {
          anchor: "created_at",
          seconds: 600
        },
        session: {
          type: "realtime",
          model: OPENAI_REALTIME_MODEL,
          instructions,
          output_modalities: ["audio"],
          audio: {
            input: {
              transcription: {
                model: "gpt-4o-transcribe"
              },
              turn_detection: {
                type: "server_vad",
                create_response: true,
                interrupt_response: true,
                prefix_padding_ms: 300,
                silence_duration_ms: 700,
                threshold: 0.5
              },
              noise_reduction: {
                type: "near_field"
              }
            },
            output: {
              voice: "marin",
              speed: 1
            }
          },
          max_output_tokens: 1200
        }
      })
    });

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      return NextResponse.json(
        {
          error: "Failed to create OpenAI Realtime client secret.",
          details: data
        },
        { status: response.status }
      );
    }

    const token = data?.value ?? data?.client_secret?.value;

    if (!token) {
      return NextResponse.json(
        { error: "OpenAI response did not include an ephemeral token.", details: data },
        { status: 502 }
      );
    }

    return NextResponse.json({
      token,
      expires_at: data?.expires_at ?? data?.client_secret?.expires_at,
      question,
      company,
      round,
      roundInstructions,
      model: OPENAI_REALTIME_MODEL
    });
  } catch (error) {
    console.error("Realtime token generation failed", error);
    return NextResponse.json(
      { error: "Failed to prepare the realtime interview session." },
      { status: 500 }
    );
  }
}
