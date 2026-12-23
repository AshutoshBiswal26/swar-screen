import { connection } from "next/server";
import { feeds } from "../../sources";
export async function GET() {
  await connection();
  const result = await feeds();
  return Response.json(result, {
    headers: {
      "Cache-Control":
        "public, max-age=60, s-maxage=600, stale-while-revalidate=120",
    },
  });
}
