import type { Metadata } from "next";
import { Footer, Header } from "@/components/SiteChrome";
import FeedbackForm from "./FeedbackForm";
import { games } from "@/lib/games";
import { gameSettings, kindOfSlug, sortGames } from "@/lib/hidden-games";

export const metadata: Metadata = {
  title: "قعدة | قول رأيك",
  description: "جرّبتوا قعدة؟ قولوا لنا وش عجبكم ووش نحسّن.",
};

export default async function FeedbackPage() {
  // نفس قائمة الألعاب اللي بالرئيسية (بدون المخفية)
  const { hidden, order } = await gameSettings();
  const names = sortGames(
    games.filter((g) => !hidden.includes(kindOfSlug(g.slug))),
    (g) => kindOfSlug(g.slug),
    order,
  ).map((g) => g.name);
  return (
    <>
      <Header />
      <FeedbackForm games={names} />
      <Footer />
    </>
  );
}
