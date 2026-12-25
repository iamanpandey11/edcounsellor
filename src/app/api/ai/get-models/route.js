import { NextResponse } from "next/server";
import { listModels } from "@/providers/openai";

export async function GET() {
  try {
    return NextResponse.json({ models: await listModels() });
  } catch (error) {
    console.error("Error fetching OpenAI models:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch OpenAI models" },
      { status: 500 }
    );
  }
}
