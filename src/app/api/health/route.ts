import { connection } from "next/server";
import { checkDatabaseHealth } from "@/lib/db/prisma";

export async function GET() {
  await connection();

  try {
    await checkDatabaseHealth();
    return Response.json(
      {
        status: "ok",
        db: "up",
        timestamp: new Date().toISOString(),
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Database connectivity check failed";
    console.error("[GET /api/health] Health check failed:", message);
    return Response.json(
      {
        status: "error",
        db: "down",
        timestamp: new Date().toISOString(),
      },
      {
        status: 503,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  }
}
