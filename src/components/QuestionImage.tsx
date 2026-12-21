/** صورة السؤال (لو له صورة). تاخذ المساحة المتاحة بدون ما تقص شي من الصورة */
export default function QuestionImage({ src, className = "" }: { src?: string | null; className?: string }) {
  if (!src) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt="صورة السؤال"
      className={`pop-in w-auto max-w-full rounded-[22px] border-4 border-white object-contain shadow-[0_8px_0_rgba(59,36,24,0.15)] ${className}`}
    />
  );
}
