# الهمة في حفظ القرآن

تطبيق لقراءة القرآن وحفظه برواية ورش: صفحة رئيسية بالنسب، ختمة، ورد يومي، تسميع بالصوت، مراجعة متباعدة، ومتشابهات.

## التشغيل

لا يحتاج إلى بناء. الموقع كله في `public/`، و`_headers` ضروري لأن سرعة السمع تعتمد عليه (تعدد الخيوط).

- محليا: `npx wrangler dev`
- النشر: `npx wrangler deploy`، أو ربط المستودع بـ Cloudflare Workers Builds ليُنشر كل تغيير وحده.

عند تغيير ملف في `asr/` أو `pack/` أو `fonts/` أو `warsh.json`، غيّر رقم `V` في `public/sw.js` حتى تصل النسخة الجديدة إلى المستعملين.

## الملفات

- `app.js` الواجهة، `engine.js` مقارنة الكلمات، `asr/worker.js` السمع داخل الجهاز
- `warsh.json` سطر لكل آية: السورة، الآية، الصفحة، علامة الثمن، ملفات الصوت، النص، الجزء

## المصادر والحقوق

- النص والخط: مجمع الملك فهد لطباعة المصحف الشريف، رواية ورش، عن طريق `thetruetruth/quran-data-kfgqpc`
- التلاوة: ياسين الجزائري، everyayah.com
- نموذج السمع: `muhdur/tilawi-fastconformer-quran` (CC BY 4.0) المبني على `stt_ar_fastconformer_hybrid_large_pcd_v1.0` من NVIDIA (CC BY 4.0). غُيّر هنا ترميز الأوزان ليعمل في المتصفح.
- ONNX Runtime Web (MIT)، وخطا Reem Kufi وReadex Pro (OFL)
