import { z } from "zod";
import { enforceRateLimit, handle, parseJson, requireApiViewer, ApiError } from "@/lib/api";
import { isAiConfigured } from "@/lib/server-env";
import { AIRequestError, AIUnavailableError } from "@/lib/ai/gemini";
import { streamTutorReply } from "@/features/tutor/service";

export const maxDuration = 120;

const schema = z.object({
  conversationId: z.string().uuid().optional(),
  message: z.string().trim().min(1, "Type a message first.").max(4000, "Messages can be up to 4,000 characters."),
  language: z.enum(["en", "uz", "ru"]),
});

/** Stream a reply from Atlas as plain text. The conversation id is returned in a header. */
export const POST = handle(async (request: Request) => {
  const viewer = await requireApiViewer();
  if (!isAiConfigured()) throw new ApiError(503, "Atlas isn't available because AI is not configured on this server.", "ai_unavailable");
  await enforceRateLimit(`tutor:${viewer.user.id}`, 12, 60);
  const body = await parseJson(request, schema);
  try {
    const { conversationId, stream } = await streamTutorReply(viewer, body);
    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Conversation-Id": conversationId,
      },
    });
  } catch (err) {
    if (err instanceof AIUnavailableError || err instanceof AIRequestError) throw new ApiError(503, err.message, "ai_unavailable");
    throw err;
  }
});
