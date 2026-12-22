import { gameSettings, siteBanner } from "@/lib/hidden-games";

/** إعدادات الألعاب (المخفية والترتيب والشارات) والإعلان: الشاشة تستخدمها في اختيار اللعبة */
export async function GET() {
  const [s, banner] = await Promise.all([gameSettings(), siteBanner()]);
  return Response.json({ ...s, banner });
}
