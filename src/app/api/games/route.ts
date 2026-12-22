import { hiddenGames } from "@/lib/hidden-games";

/** الألعاب المخفية: الشاشة تستخدمها عشان ما تعرضها */
export async function GET() {
  return Response.json({ hidden: await hiddenGames() });
}
