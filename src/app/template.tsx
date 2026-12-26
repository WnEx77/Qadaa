/** ينعاد مع كل تنقّل بين الصفحات، فيعطي حركة دخول خفيفة */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="anim-in flex flex-1 flex-col">{children}</div>;
}
