/** رابط الموقع الأساسي (qaada.app)، ويتغير من NEXT_PUBLIC_SITE_URL لو احتجنا */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://qaada.app").replace(/\/$/, "");
export const SITE_NAME = "قعدة";
export const SITE_DESCRIPTION = "ألعاب أسئلة وتحديات للجمعات على شاشة التلفزيون، وجوالاتكم هي الجرس. مجانية، بدون تحميل، وتبدأون في دقيقة.";
