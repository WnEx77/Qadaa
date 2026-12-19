/** رابط الموقع: يتغير من NEXT_PUBLIC_SITE_URL لما يصير عندكم دومين خاص */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://qadaa-virid.vercel.app").replace(/\/$/, "");
export const SITE_NAME = "قعدة";
export const SITE_DESCRIPTION = "ألعاب أسئلة وتحديات للجمعات على شاشة التلفزيون، وجوالاتكم هي الجرس. مجانية، بدون تحميل، وتبدأون في دقيقة.";
