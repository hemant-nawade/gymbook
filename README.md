# FitDesk — Gym Management SaaS (Web + Android)

Ek hi code se **web app** aur **Android APK** dono banta hai.
Stack: React + Vite + TypeScript + Tailwind · Supabase · Capacitor · Razorpay

## Features
**Gym owner app**
- Gym registration (email login) → 14 din free trial (saare features ke saath)
- Dashboard: is mahine/aaj ki kamai, active/expiring/expired members, pending dues, aaj ke check-ins, 6 mahine ka revenue
- Members: auto member ID (jaise IR0001), poori profile, search + filters (Active / Expiring / Expired / Dues / No plan / Inactive)
- Custom membership plans (din ya mahine, price, admission fee)
- Membership assign/renew + payment ek hi step mein, discount, partial payment → due tracking
- Due collect karna, WhatsApp par receipt bhejna
- Expiring members ko WhatsApp reminder ek tap mein bhejna
- Check-in member ID ya mobile number se, aaj ki attendance list
- Settings: gym profile, timings, member ID prefix, member portal link
- Subscription: Gold ₹299 / Premium ₹499 / Diamond ₹799 per mahina (3/6/12 mahine lene par discount) Razorpay se

**Member portal** (`/portal`, isi app mein "I'm a gym member" se)
- Login: Gym code + Member ID + PIN (default PIN = mobile number ke last 4 digits)
- Digital member card, kitne din bache, pending amount, payment history, plan history
- Attendance calendar, streak, self check-in, PIN badalna

## v2 — naya kya hai
- 🪞 Glass ("mirror") design, animated background, count-up numbers, rings, check-in animation
- 📞 Enquiries / leads with follow-ups → "Make member"
- 🧾 Expenses → real profit on dashboard
- 📊 Reports: revenue vs expenses, plan-wise, payment modes, busy hours, top members, CSV export
- 📷 Member photos, 🪪 QR member card, ⚖️ weight/body progress (portal mein graph)
- 🎂 Birthdays today, follow-ups due on dashboard
- ✨ Settings → **Load demo data** (25 members + 6 mahine ka data) / Remove demo data

**v2 update ke liye:** Supabase → SQL Editor mein `supabase/schema_v2.sql` ek baar Run karo (schema.sql ke baad). Phir `npm install` aur `npm run dev`.

## Setup (ek baar karna hai)

### 1. Supabase
1. supabase.com par naya project banao
2. **SQL Editor → New query** kholo, `supabase/schema.sql` ka poora code paste karke **Run** dabao. Phir isi tarah `supabase/schema_v2.sql` bhi Run karo
3. **Authentication → Providers → Email** mein "Confirm email" OFF kar do (testing ke liye aasaan rahega)
4. **Settings → API** se Project URL aur anon key copy kar lo

### 2. Local run
```
npm install
copy .env.example .env      (phir .env mein URL aur key daalo)
npm run dev
```

### 3. Razorpay (subscription payments)
```
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_ID
npx supabase secrets set RAZORPAY_KEY_ID=rzp_live_xxx RAZORPAY_KEY_SECRET=xxx
npx supabase functions deploy razorpay-order
npx supabase functions deploy razorpay-verify
```

### 4. Web deploy (Vercel)
GitHub par push karo, Vercel par import karo, aur Environment Variables mein `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_PUBLIC_URL` daal do.

### 5. APK
**Option A: GitHub Actions (Android Studio ki zaroorat nahi)**
Repo → Settings → Secrets → Actions mein `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_PUBLIC_URL` add karo.
Phir Actions → "Build Android APK" → Run workflow. Build khatam hone par artifact se `app-debug.apk` download kar lo.

**Option B: Android Studio**
```
npm run build
npx cap sync android
npx cap open android
```
Phir Build → Build APK(s).

## Play Store ke liye
Ek signed release AAB banana padega (Android Studio → Build → Generate Signed Bundle).
Uske liye `capacitor.config.json` aur `android/app/build.gradle` mein `appId` ko apne naam ke hisaab se badal lo (jaise `com.yourcompany.fitdesk`).
