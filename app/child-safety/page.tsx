import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "معايير سلامة الأطفال | نبرة",
  description:
    "سياسة نبرة لمكافحة الاعتداء الجنسي على الأطفال واستغلالهم (CSAM/CSAE) وآليات الإبلاغ والتواصل.",
};

export default function ChildSafetyPage() {
  const contactEmail = "fowadtaha@gmail.com";

  return (
    <main dir="rtl" className="mx-auto max-w-3xl px-5 py-10 text-slate-900">
      <header className="border-b border-slate-200 pb-6">
        <p className="text-sm font-medium text-slate-500">تطبيق نبرة (Nabrah)</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">
          معايير سلامة الأطفال ومكافحة الاستغلال (CSAE)
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          آخر تحديث: ديسمبر 2026
        </p>
      </header>

      <section className="mt-8 space-y-6 leading-7 text-slate-800">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            1. سياسة عدم التسامح المطلق
          </h2>
          <p className="mt-2">
            تعتمد منصة <strong>نبرة</strong> سياسة عدم التسامح المطلق تجاه أي
            محتوى أو سلوك يتعلق بمواد الاعتداء الجنسي على الأطفال (CSAM) أو
            استغلال الأطفال وإيذائهم جنسياً (CSAE). يُحظر تماماً نشر أو مشاركة
            أو طلب أو ترويج أي مواد أو روابط أو محادثات تسيء للأطفال.
          </p>
        </div>

        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            2. الإبلاغ عن المخالفات داخل التطبيق
          </h2>
          <p className="mt-2">
            يتيح تطبيق نبرة للمستخدمين الإبلاغ المباشر داخل التطبيق عن أي رسالة
            أو حساب أو محتوى مخالف يتعلق بسلامة الأطفال[span_1](start_span)[span_1](end_span). عند استلام
            بلاغ، تتخذ الإدارة إجراءات فورية تشمل حظر المحتوى، وتعليق أو إزالة
            الحسابات المخالفة، وحفظ السجلات اللازمة وفق الأطر القانونية.
          </p>
        </div>

        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            3. التعاون مع الجهات المختصة والامتثال القانوني
          </h2>
          <p className="mt-2">
            تلتزم نبرة بجميع قوانين سلامة الأطفال ذات الصلة، وتقدم البلاغات
            والتقارير اللازمة بشأن أي مخالفات مؤكدة إلى السلطات الإقليمية
            والوطنية والجهات الدولية المختصة بمكافحة استغلال الأطفال[span_2](start_span)[span_2](end_span).
          </p>
        </div>

        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            4. جهة الاتصال الرسمية لسلامة الأطفال
          </h2>
          <p className="mt-2">
            للتواصل الفوري بخصوص معايير السلامة أو الإبلاغ عن مواد CSAM/CSAE أو
            التنسيق القانوني، يُرجى مراسلة نقطة الاتصال المخصصة:
          </p>
          <p className="mt-2 rounded-lg bg-slate-100 px-4 py-3 font-mono text-sm">
            <a
              href={`mailto:${contactEmail}`}
              className="text-blue-700 underline"
            >
              {contactEmail}
            </a>
          </p>
        </div>
      </section>
    </main>
  );
}
