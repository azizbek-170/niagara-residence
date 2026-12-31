import { askBackend, questionSchema } from "@/features/chat/ask-backend";
import { visitorAllowed } from "@/features/chat/visitor-limit";

const HEADERS = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  const contentType = request.headers
    .get("content-type")
    ?.split(";")[0]
    ?.trim()
    .toLowerCase();
  if (contentType !== "application/json") {
    return Response.json(
      { error: "invalid_content_type" },
      { status: 415, headers: HEADERS },
    );
  }

  const data: unknown = await request.json().catch(() => null);
  const question = questionSchema.safeParse(data);
  if (!question.success) {
    return Response.json(
      { error: "invalid_question" },
      { status: 422, headers: HEADERS },
    );
  }

  const visitor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!visitorAllowed(visitor)) {
    return Response.json(
      { error: "too_many_requests" },
      { status: 429, headers: { ...HEADERS, "Retry-After": "60" } },
    );
  }

  const result = await askBackend(question.data.question, question.data.history, request.signal);
  if (!result.ok) {
    return Response.json(
      { error: "answer_unavailable" },
      { status: result.status, headers: HEADERS },
    );
  }

  return Response.json(result.answer, { headers: HEADERS });
}
