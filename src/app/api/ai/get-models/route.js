import { listModels } from "@/providers/openai";
import { currentUser } from "@/modules/authentication/actions";
import { apiError, privateJSON } from "@/lib/http";

export async function GET() {
  try {
    if (!await currentUser()) return privateJSON({ error: "Please sign in." }, { status: 401 });
    return privateJSON({ models: await listModels() });
  } catch (error) { return apiError(error, "Could not load the available models."); }
}
