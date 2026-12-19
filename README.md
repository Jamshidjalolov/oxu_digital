# OXU Digital

Osiyo Xalqaro Universiteti uchun dars jadvali, davomat va bildirishnomalar tizimi.

| Qism | Texnologiya | Manzil |
| --- | --- | --- |
| Web | React + Vite | http://localhost:5173 |
| API | Express + MongoDB | http://localhost:5000/api/health |
| Mobil | React Native + Expo | http://localhost:8081 (web ko‘rinish) |
| Telegram | Telegraf | `.env` dagi bot |

## Tez boshlash

Node.js 20.19 yoki yangirog‘i kerak. Buyruqlarni shu asosiy papkada bajaring:

```sh
npm run setup
npm run demo
```

Paketlar o‘rnatilgan bo‘lsa, faqat `npm run demo` yetarli. Demo alohida MongoDB jarayonini ochadi, bo‘sh bazaga namunaviy ma’lumotlarni kiritadi, so‘ng API, web, mobil web va token sozlangan Telegram botni ishga tushiradi. MongoDB binari birinchi ishga tushishda yuklanishi mumkin. Ma’lumotlar `.local-data/mongo` ichida saqlanadi va qayta ishga tushirishda tiklanadi. Mavjud asosiy bazaga tegilmaydi. To‘xtatish: `Ctrl+C`.

| Demo rol | Telefon | Parol |
| --- | --- | --- |
| Administrator | 900000000 | 123456 |
| O‘qituvchi | 901000001 | 123456 |
| Talaba | 931000001 | 123456 |

Bu hisoblar yangi demo bazasida yaratiladi. Demo darslari 2026-yil 9–14-noyabr haftasiga kiritilgan; boshqa haftada jadval navigatsiyasidan shu haftani tanlang. Telegram bot sozlangan bo‘lsa, u demo API bilan ishlaydi. Bildirishnomalar yoqilgan: botga kirgan va hisobini bog‘lagan foydalanuvchilarga Telegram xabarlari yuboriladi. Web va native push foydalanuvchi ruxsati va ro‘yxatdan o‘tgan qurilma obunasini talab qiladi. Lokal VAPID kalitlari `.local-data/notification-secrets.json` da saqlanadi; faylni Git’ga yuklamang.

## O‘z bazangiz bilan ishlash

`oxu-server/.env.example` asosida `oxu-server/.env` yarating va `MONGO_URI`, `JWT_SECRET` ni belgilang. Lokal uchun random JWT secret yarating: `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`. Production’da API startup kamida 32 baytli JWT secret, TLS MongoDB URI va aniq HTTPS `ALLOWED_ORIGINS` talab qiladi.

```sh
npm run dev
```

API va web ochiladi. Mobil web va botni ham qo‘shish uchun:

```sh
npm run dev:all
```

Bot uchun `oxu-bot/.env` da `BOT_TOKEN` kerak. `BOT_LINK_SECRET` backend va botda bir xil bo‘lsin. Token bo‘lmasa, ishga tushiruvchi botni o‘tkazib yuboradi va qolgan xizmatlar ishlaydi. Tokenlar konsolga chiqarilmaydi.

Web `/api` so‘rovlarini Vite orqali 5000-portga uzatadi. Alohida joylashtirishda `VITE_API_URL` ni belgilang. Production uchun `npm run build` natijasi `oxu-web/dist` ichida; serverda `/api` reverse proxy yoki alohida API URL kerak.

## Vercel deploy (web frontend)

Vercel bu repozitoriyada faqat React/Vite web frontend uchun sozlangan. Express API, MongoDB, WebSocket va bildirishnoma worker’ini doimiy ishlaydigan backend hostga joylashtiring; Vercel frontend projectiga backendni qo‘shmang.

### Render backend

`render.yaml` Render Blueprint orqali `oxu-server` API’ni deploy qiladi. Avval MongoDB Atlas’da production database yarating. Render’da GitHub repozitoriyasidan Blueprint deploy boshlaganda `MONGO_URI` va `ALLOWED_ORIGINS` qiymatlarini kiriting; `JWT_SECRET` avtomatik generatsiya qilinadi. Atlas SRV (`mongodb+srv://`) ulanish URI’si TLS’dan foydalanadi. Atlas Network Access’da Render’dan ulanishga ruxsat bering, database user uchun kuchli alohida parol ishlating.

Free Render instance uxlab qolishi va keyingi so‘rovda sovuq start bo‘lishi mumkin. Shu sababli real-time ulanish va bildirishnoma navbati uzluksiz ishlashi kafolatlanmaydi; production’da doimiy ishlaydigan tarifga o‘ting. Telegram bot alohida doimiy worker talab qiladi va bu Blueprint’ga kiritilmagan.

### Vercel frontend

GitHub’dan `Jamshidjalolov/oxu_digital` repozitoriyasini Vercel’da import qiling. Root Directory repo root (`.`) bo‘lib qolsa, root’dagi `vercel.json` `oxu-web` dependency’larini o‘rnatib, build va SPA fallback’ni sozlaydi. Yoki Root Directory’ni `oxu-web` qilib tanlang — uning ichidagi `vercel.json` build/output/fallback’ni sozlaydi.

Vercel Project Settings → Environment Variables’da `VITE_API_URL` ni production va zarur bo‘lsa preview muhitlari uchun backend manzilingizga o‘rnating. Qiymat `/api` bilan tugashi kerak, masalan `https://api.example.com/api`. Backendda `NODE_ENV=production`, `MONGO_URI`, tasodifiy kuchli `JWT_SECRET` va `ALLOWED_ORIGINS=https://<vercel-domain>` ni belgilang. Telegram yoki push ishlatilsa, ularga tegishli secret/VAPID qiymatlarini ham backend environment’iga kiriting. `VITE_API_URL` build vaqtida o‘qiladi, shuning uchun uni o‘zgartirgandan so‘ng qayta deploy qiling.

## Telefon va native mobil ilova

8081-portdagi versiya — brauzerda tekshirish uchun. Telefon yoki emulatorda alohida `oxu-mobile` papkasidan `npm start` ishlating. Haqiqiy telefonda `.env.example` asosida `EXPO_PUBLIC_API_URL=http://KOMPYUTER_IP:5000/api` qo‘ying; Android emulator uchun standart manzil `10.0.2.2`. Bitta 8081-portni ikki Expo jarayoni bilan band qilmang. Native push bildirishnomalari development build/APK, qurilma ruxsatlari va Expo loyiha sozlamalarini talab qiladi; web preview ularni tekshirmaydi.

## Tekshirish

```sh
npm test
npm run build
npm run smoke
```

`npm test` to‘rtta qismdagi testlarni ketma-ket bajaradi. Backend testlari alohida vaqtinchalik MongoDB bazasidan foydalanadi. `npm run smoke` ishlab turgan demo servislarining uchala rol bilan kirishini, jadval, statistika va web proxy ulanishini tekshiradi.

API hujjati: [docs/API.md](docs/API.md).

## Realtime va xavfsizlik

Web va mobil ilova `/api/realtime` WebSocket kanaliga token bilan ulanadi. Token URL orqali yuborilmaydi. Kanal faqat tegishli foydalanuvchiga ma’lumotni qayta yuklash signalini beradi; shaxsiy ma’lumotlar odatiy avtorizatsiyalangan API orqali olinadi. Uzilishdan so‘ng qayta ulanish ma’lumotni yangilaydi. Jadval va bildirishnomalar real vaqtda yangilanadi; davomat statistikasi web’da ham yangilanadi.

Production’da `ALLOWED_ORIGINS=https://SIZNING_DOMEN` ni belgilang, HTTPS/WSS va reverse proxy’da `/api/realtime` uchun WebSocket Upgrade uzatishni sozlang. Login uchun muvaffaqiyatsiz urinishlar cheklovi, API tezlik cheklovi, Helmet, HS256 token tekshiruvi, socket hajmi va ulanish soni cheklovi qo‘shilgan. Hisob holati socketda har 30 soniyada qayta tekshiriladi. Amaldagi limitlar va realtime tarqatish bitta server jarayoni doirasida; bir nechta server uchun umumiy rate-limit saqlagichi va pub/sub kerak. Bu choralar to‘liq xavfsizlik auditi yoki 100% kafolat o‘rnini bosmaydi.

Brauzer tekshiruvi (ixtiyoriy, o‘rnatilgan Chrome bilan):

```sh
npm install --prefix .local-data/qa --no-save playwright
node scripts/browser-qa.cjs
```

Bu tekshiruv web va Expo web sahifalarini uchala rol bilan ochadi, telefon/planshet o‘lchamlarini va gorizontal siljishni tekshiradi. Skrinshotlar `artifacts/` papkasida saqlanadi. Haqiqiy Android/iOS qurilmada native push tekshiruvi alohida bajariladi.
