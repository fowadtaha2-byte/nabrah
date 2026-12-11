import ChatBox from "@/components/ChatBox";

export default function HomePage() {
  return (
    <main dir="rtl" className="min-h-screen bg-gray-100 p-4 space-y-6">
      <div className="max-w-xl mx-auto flex items-center justify-between bg-white p-4 rounded-xl border">
        <h1 className="text-xl font-bold">نبرة</h1>
      </div>
      <ChatBox />
    </main>
  );
}
