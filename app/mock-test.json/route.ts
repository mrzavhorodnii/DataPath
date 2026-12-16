import { buildMockCatalog } from "@/lib/progress/mock-test-catalog";

export const dynamic = "force-static";

/** Каталог пробного тесту: питання квізів за напрямами та кейси. Завантажується, коли людина відкриває тест. */
export function GET() {
  return Response.json(buildMockCatalog());
}
