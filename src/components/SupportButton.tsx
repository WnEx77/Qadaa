import { SUPPORT_URL } from "@/lib/games";

export function SupportButton({ className = "" }: { className?: string }) {
  return (
    <a
      href={SUPPORT_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-2 rounded-full bg-saffron px-5 py-2.5 font-medium text-coffee hover:brightness-95 ${className}`}
    >
      ☕ قهووا دلّول
    </a>
  );
}
