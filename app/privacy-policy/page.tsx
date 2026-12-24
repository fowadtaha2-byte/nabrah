import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "سياسة الخصوصية | نبرة",
  description:
    "سياسة الخصوصية لتطبيق نبرة (Nabrah): كيفية جمع البيانات واستخدامها وحمايتها وحذفها.",
};

export default function PrivacyPolicyPage() {
  const contactEmail = "fowadtaha@gmail.com";

  return (
    <main dir="rtl" className="mx-auto max-w-3xl px-5 py-10 text-slate-900">
      <header className="border-b border-slate-200 pb-6">
        <p className="text-sm font-medium text-slate-500">تطبيق نبرة (Nabrah)</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">سياسة الخصوصية</h1>
        <p className="mt-2 text-sm text-slate-600">آخر تحديث: ديسمبر 2026</p>
      </header>

      <section className="mt-8 space-y-6 leading-7 text-slate-800">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">1. البيانات التي نجمعها</h2>
          <p className="mt-2">
            قد يعالج تطبيق <strong>نبرة</strong> بيانات الحساب الأساسية (مثل البريد الإلكتروني أو المعرّف عند تسجيل الدخول)، والمحتوى الذي يرسله المستخدم طوعاً (الرسائل النصية أو الصوتية والاتصالات)، وبيانات تشغيلية محدودة لتحسين الأداء والإشعارات.
          </p>
        </div>

        <div>
          <h2 className="text-xl font-semibold text-slate-900">2. كيفية استخدام البيانات</h2>
          <p className="mt-2">
            نستخدم البيانات لتشغيل الخدمة، وتوثيق الحسابات، وتوصيل الرسائل والإشعارات، وحماية المنصة من إساءة الاستخدام والاحتيال، والامتثال للالتزامات النظامية.
          </p>
        </div>

        <div>
          <h2 className="text-xl font-semibold text-slate-900">3. مشاركة البيانات والبنية التحتية</h2>
          <p className="mt-2">
            لا نبيع بيانات المستخدمين. قد تُعالج البيانات عبر مزودي بنية تحتية واستضافة موثوقين (مثل خدمات المصادقة وقواعد البيانات والنشر) وفق ضوابط أمنية وتعاقدية مناسبة.
          </p>
        </div>

        <div>
          <h2 className="text-xl font-semibold text-slate-900">4. الأمان والاحتفاظ وحذف البيانات</h2>
          <p className="mt-2">
            نطبق إجراءات تقنية وتنظيمية لحماية البيانات أثناء النقل والتخزين. يمكن للمستخدم طلب تحديث بياناته أو حذف حسابه والبيانات المرتبطة به عبر التواصل معنا.
          </p>
        </div>

        <div>
          <h2 className="text-xl font-semibold text-slate-900">5. التواصل</h2>
          <p className="mt-2">لأي استفسار يتعلق بالخصوصية أو طلبات حذف البيانات:</p>
          <p className="mt-2 rounded-lg bg-slate-100 px-4 py-3 font-mono text-sm">
            <a href={`mailto:${contactEmail}`} className="text-blue-700 underline">
              {contactEmail}
            </a>
          </p>
        </div>
      </section>
    </main>
  );
}
