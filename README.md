# 🇩🇿 AHMEDTECH DZ IPTV - User Management System

[![Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-black?style=for-the-badge&logo=vercel)](https://vercel.com)
[![Firebase](https://img.shields.io/badge/Database-Firestore-orange?style=for-the-badge&logo=firebase)](https://firebase.google.com)
[![License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)](LICENSE)

نظام إدارة المستخدمين المتكامل لخدمات IPTV مع مزامنة سحابية فورية عبر Firebase Firestore.

## ✨ المميزات الرئيسية

### 🔐 الأمان المتقدم
- تشفير كلمات المرور باستخدام PBKDF2
- مصادقة JWT آمنة
- حماية CSRF
- تقييد معدل المحاولات (Rate Limiting)
- تسجيل الأحداث الأمنية المشفرة

### 👥 إدارة المستخدمين
- ثلاثة مستويات صلاحيات: Owner, Admin, User
- نظام حظر وإلغاء حظر تلقائي
- قفل الحساب بعد محاولات فاشلة
- إدارة الجلسات الآمنة

### 📊 إدارة المحتوى
- **Free MACs**: إدارة عناوين MAC مع تواريخ انتهاء الصلاحية
- **Free Xtreams**: إدارة حسابات Xtream Codes
- **IPTV Apps**: قائمة تطبيقات IPTV مع روابط التحميل
- **Telegram Links**: روابط التواصل عبر تيليجرام
- **Private Chat (E2EE)**: محادثات خاصة بين المستخدمين مشفّرة من طرف إلى طرف

### 💬 المحادثات الخاصة المشفّرة (E2EE)
- مصادقة حقيقية عبر Firebase Authentication (Email/Password) بدل الدخول المجهول
- تشفير من طرف إلى طرف: تبادل مفاتيح **ECDH P-256** واشتقاق مفتاح **AES-GCM** لكل محادثة
- المفتاح الخاص لا يغادر جهاز المستخدم أبدًا (يُحفظ في `localStorage` فقط)، ويُنشر المفتاح العام فقط
- الخادم (Firestore) لا يرى سوى النص المشفّر (`ciphertext` + `iv`) ولا يخزّن أي نص صريح
- عزل كامل عبر `firestore.rules`: لا يمكن قراءة المحادثة إلا لأطرافها (`request.auth.uid in participants`)
- إيصالات القراءة (`readBy`) وحالة "متصل الآن" عبر مجموعة `presence`

### ☁️ المزامنة السحابية
- مزامنة فورية مع Firebase Firestore
- دعم العمل Offline مع مزامنة تلقائية عند الاتصال
- queue للعمليات غير المتزامنة
- حل تلقائي للتعارضات

## 🚀 التقنيات المستخدمة

| التقنية | الاستخدام |
|---------|----------|
| **HTML5/CSS3/JavaScript** | الواجهة الأمامية |
| **Firebase Firestore** | قاعدة البيانات السحابية |
| **Firebase Auth** | مصادقة Email/Password حقيقية |
| **Web Crypto API** | ECDH P-256 + AES-GCM للتشفير من طرف إلى طرف |
| **Vercel** | الاستضافة والنشر |
| **LocalStorage** | التخزين المحلي المؤقت |

## ⚙️ خطوات التشغيل الإلزامية (للمحادثات المشفّرة)

بعد هذا التحديث أصبح النظام يعتمد على مصادقة Firebase حقيقية وقواعد أمان صارمة. يجب تنفيذ الخطوات التالية وإلا لن يعمل تسجيل الدخول ولا المحادثات:

### 1) تفعيل Email/Password في Firebase Authentication
1. افتح [Firebase Console](https://console.firebase.google.com) → مشروعك.
2. `Authentication` → `Sign-in method`.
3. فعّل مزوّد **Email/Password**.

> ملاحظة: لم يعد يُستخدم الدخول المجهول (Anonymous). كل مستخدم يجب أن يسجّل ببريد إلكتروني وكلمة مرور، والهوية المعتمدة في المحادثات هي `firebase.auth().currentUser.uid`.

### 2) نشر قواعد الأمان `firestore.rules`
باستخدام Firebase CLI:

```bash
npm install -g firebase-tools
firebase login
# firebase.json موجود في جذر المشروع ويشير إلى firestore.rules
firebase deploy --only firestore:rules
```

أو انسخ محتوى `firestore.rules` يدويًا إلى:
`Firebase Console → Firestore Database → Rules → Publish`.

### 3) اختبار العزل الأمني
- سجّل حسابين مختلفين (بريدين مختلفين).
- أنشئ محادثة بينهما وتبادل الرسائل.
- سجّل الدخول بحساب ثالث وتأكد أنه **لا** يرى المحادثة:
  - لا في الواجهة (الفلترة عبر `participants`).
  - ولا عند محاولة القراءة المباشرة من Firestore (قواعد الأمان ترفض `request.auth.uid` غير الطرف).
- تأكد من أن مستند الرسالة في Firestore يحتوي فقط على `ciphertext` و`iv` ولا يحتوي على أي نص صريح.

### ملاحظات مهمة
- الحساب الافتراضي (Owner) لا يملك بريدًا إلكترونيًا؛ أنشئ حسابًا حقيقيًا ببريد لاستخدام المزامنة السحابية والمحادثات.
- المفتاح الخاص لكل مستخدم يُخزَّن محليًا على الجهاز فقط؛ إذا مسح المستخدم بيانات المتصفح فلن يستطيع فك تشفير الرسائل القديمة (سلوك متوقّع في E2EE).

📄 الرخصة

هذا النظام مقدم للاستخدام الشخصي. يمنع:

· التوزيع التجاري بدون إذن
· التعديل وإعادة النشر بدون نسب المصدر
· الاستخدام في أنشطة غير قانونية

🌟 الاعتمادات
هذا المشروع مرخص بموجب MIT License © 2026 AHMEDTECH DZ
👨‍💻 المطور
AHMEDTECH DZ - 🇩🇿 الجزائر
 
Telegram: @THE_PHANTOM_DZ