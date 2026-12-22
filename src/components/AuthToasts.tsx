"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { useUser } from "@/lib/firebase";
import { toast } from "./Dialogs";

const noop = () => () => {};

/** داخل إطار (لاعبين لوحة التجربة): ما نشغّل الحساب أصلاً */
export default function AuthToasts() {
  const framed = useSyncExternalStore(noop, () => window.self !== window.top, () => true);
  return framed ? null : <Watcher />;
}

/** إشعار دلّول لما يدخل الشخص حسابه أو يطلع منه (مو عند فتح الصفحة وهو داخل أصلاً) */
function Watcher() {
  const user = useUser();
  const prev = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    if (user === undefined) return; // للحين نتحقق
    const uid = user?.uid ?? null;
    const before = prev.current;
    prev.current = uid;
    if (before === undefined || before === uid) return; // أول تحميل أو ما تغيّر شي
    if (uid) {
      const first = user?.displayName?.trim().split(/\s+/)[0];
      toast({ title: first ? `هلا ${first}! دخلت حسابك ✅` : "هلا والله! دخلت حسابك ✅", mood: "happy" });
    } else {
      toast({ title: "طلعت من حسابك. نشوفك على خير 👋", mood: "think" });
    }
  }, [user]);

  return null;
}
