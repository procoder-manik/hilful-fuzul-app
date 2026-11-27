# Hostinger (hPanel Business) এ ওয়েবসাইট লাইভ করার গাইড

এই সাইটের তিনটা অংশ:

| অংশ | কোথায় চলে |
|---|---|
| ফ্রন্টএন্ড + ব্যাকএন্ড (Next.js) | Hostinger এর **Node.js Web App** এ। একই অ্যাপ দুটোই চালায়। |
| ডাটাবেস, লগইন, ফাইল স্টোরেজ | **Supabase** এ (ক্লাউড)। Hostinger এ আলাদা ডাটাবেস (MySQL) লাগবে না। |
| দুটোর সংযোগ | hPanel এর **Environment Variables** এ বসানো Supabase কী দিয়ে। |

> জিপ বা GitHub এ কোনো গোপন কী নেই। সব কী শুধু hPanel এ বসাবেন।

---

## ধাপ ১: ডাটাবেস (Supabase)

**আগের Supabase প্রজেক্টই ব্যবহার করলে** (যেটা এখন `.env.local` এ আছে) এই ধাপ বাদ দিন। ডেটা আগে থেকেই আছে।

**নতুন Supabase প্রজেক্ট হলে:**
1. supabase.com এ New project, Region: South Asia (Mumbai)।
2. Database > Extensions থেকে `pg_cron` চালু করুন।
3. SQL Editor এ `supabase/full-setup.sql` পুরোটা পেস্ট করে **Run**।
4. নিজের কম্পিউটারে `.env.local` এ নতুন প্রজেক্টের কী বসিয়ে প্রথম অ্যাডমিন বানান:
   ```bash
   npm install
   npm run seed
   ```
   ডেমো সদস্য ও ডেমো তথ্য লাইভের আগে অ্যাডমিন প্যানেল থেকে মুছে দিন।

---

## ধাপ ২: Hostinger এ Node.js অ্যাপ বানানো

1. hPanel > **Websites** > **Add website** > **Node.js Apps** (বা Web App)।
2. দুইটা উপায়ের একটা বাছুন:
   - **Upload (জিপ):** `hilful-fuzul-hostinger.zip` আপলোড করুন। জিপের ভেতরে সরাসরি `package.json` আছে, আলাদা ফোল্ডার নেই।
   - **GitHub:** রিপো `https://github.com/procoder-manik/hilful-fuzul-app` কানেক্ট করুন, branch `main`। পরে GitHub এ push করলে আবার deploy করা সহজ।
3. বিল্ড সেটিংস:

   | ঘর | মান |
   |---|---|
   | Framework | Next.js |
   | Node.js version | 20 বা 22 |
   | Root directory | `/` (ফাঁকা) |
   | Install command | `npm install` |
   | Build command | `npm run build` |
   | Start command | `npm start` |
   | Output directory | `.next` (Hostinger নিজে বসালে যেমন আছে রাখুন) |

4. **Environment Variables** এ নিচের ধাপ ৩ এর সব মান বসান, তারপর **Deploy**।

---

## ধাপ ৩: Environment Variables (hPanel এ বসাবেন)

মানগুলো আপনার কম্পিউটারের `.env.local` থেকে কপি করুন। শুধু `NEXT_PUBLIC_SITE_URL` বদলাবেন।

| নাম | কী বসাবেন |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `.env.local` থেকে |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `.env.local` থেকে |
| `SUPABASE_SERVICE_ROLE_KEY` | `.env.local` থেকে (গোপন) |
| `MEMBER_EMAIL_DOMAIN` | `.env.local` থেকে |
| `NEXT_PUBLIC_SITE_URL` | **সাবডোমেইনের পুরো ঠিকানা**, যেমন `https://app.yourdomain.com` (শেষে `/` নয়) |
| `DATA_ENCRYPTION_KEY` | **বাধ্যতামূলক ধরে নিন।** `npm run gen-key` দিয়ে বানান। `.env.local` আর hPanel এ **একই** কী দিন, আর আলাদা নিরাপদ জায়গায় রাখুন। হারালে এনক্রিপ্ট করা তথ্য আর পড়া যাবে না। |
| `RESEND_API_KEY`, `RESEND_FROM` | `.env.local` থেকে (ইমেইল পাঠানোর জন্য) |
| `GEMINI_API_KEY` / `OPENROUTER_API_KEY` | `.env.local` থেকে (চ্যাট ও অনুবাদ) |
| `CRON_SECRET` | যেকোনো লম্বা random লেখা (`npm run gen-key` দিয়েও বানানো যায়) |
| `SMTP_*`, `SMS_URL`, `SMS_FAIL_TEXT` | ঐচ্ছিক, লাগলে |

`ADMIN_EMAIL`, `ADMIN_PHONE`, `ADMIN_PASSWORD` শুধু `npm run seed` এর জন্য, Hostinger এ লাগে না।

> `NEXT_PUBLIC_` দিয়ে শুরু মানগুলো **বিল্ডের সময়** সাইটে বসে যায়। এগুলো বদলালে অবশ্যই আবার **Redeploy / Rebuild** করবেন, শুধু Restart এ হবে না।

---

## ধাপ ৪: সাবডোমেইন ও Supabase সেটিং

1. hPanel > Domains এ সাবডোমেইন বানিয়ে Node.js অ্যাপের সাথে যুক্ত করুন, SSL (HTTPS) চালু করুন।
2. Supabase > **Authentication > URL Configuration**:
   - Site URL: সাবডোমেইনের ঠিকানা
   - Redirect URLs এ যোগ করুন: `https://<সাবডোমেইন>/**`
3. Resend এ নিজের ডোমেইন যাচাই করা থাকলে `RESEND_FROM` সেই ডোমেইনের ইমেইল দিন।

---

## ধাপ ৫: দৈনিক বিজ্ঞপ্তি (ক্রন)

সার্ভার সারাদিন চালু থাকলে বিজ্ঞপ্তি নিজে চলে। তবু নিশ্চিত হতে hPanel > **Advanced > Cron Jobs** এ দিনে একবার এই কমান্ড দিন:

```bash
curl -s "https://<সাবডোমেইন>/api/cron/notify?secret=<CRON_SECRET>"
```

---

## ধাপ ৬: লাইভের পর যাচাই

- [ ] হোম পেজ খোলে, সদস্য পাতায় তথ্য আসে (মানে ডাটাবেস কানেক্ট হয়েছে)
- [ ] `/login` থেকে অ্যাডমিন লগইন ও OTP কাজ করে
- [ ] অ্যাডমিন > **সিস্টেম** পাতায় সব সবুজ (Site URL https, এনক্রিপশন কী, ইমেইল)
- [ ] অ্যাডমিন > সেটিংস > নিরাপত্তা থেকে **"আগের জমা তথ্য এখনই এনক্রিপ্ট করুন"** একবার চাপুন
- [ ] `/sitemap.xml` এ সাবডোমেইনের ঠিকানা দেখায়, localhost নয়

---

## পরে আসল ডোমেইনে সরানো

1. hPanel এ অ্যাপের সাথে আসল ডোমেইন যুক্ত করুন, SSL চালু করুন।
2. `NEXT_PUBLIC_SITE_URL` আসল ডোমেইনে বদলে **Redeploy** করুন।
3. Supabase > Authentication > URL Configuration এ নতুন ডোমেইন যোগ করুন।
4. ক্রন জবের লিংকও নতুন ডোমেইনে বদলান।

কোড বা ডাটাবেসে কিছু বদলাতে হবে না।

---

## সমস্যা হলে

| সমস্যা | কারণ ও সমাধান |
|---|---|
| বিল্ড বা সাইটে Supabase / env সম্পর্কিত error | Environment Variables বসানো হয়নি বা নামে বানান ভুল, ঠিক করে Redeploy |
| সাইট খোলে কিন্তু তথ্য নেই | Supabase কী ভুল, বা নতুন প্রজেক্টে `full-setup.sql` চালানো হয়নি |
| লগইনের পর আবার লগইন পেজে ফেরে | Supabase URL Configuration এ সাবডোমেইন যোগ হয়নি, বা HTTPS চালু নেই |
| ইমেইল যায় না | `RESEND_API_KEY` / `RESEND_FROM` ঠিক নেই |
| বিল্ডে ফন্ট নামাতে ব্যর্থ | সাময়িক নেটওয়ার্ক সমস্যা, আবার Deploy |
