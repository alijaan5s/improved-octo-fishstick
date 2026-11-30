# AJ AI STUDIO — Gemini Backend (Render)

Ye backend tumhare Blogger AJ AI STUDIO theme ke saath connect hone ke liye banaya gaya hai.

## Is package mein kya kaam karega?
- Gemini se Text-to-Image generation
- Gemini se Prompt Enhancement
- Health / connection test endpoint
- API key server-side environment variable mein
- CORS allow-list, basic per-IP rate limit, prompt length limit
- Admin status endpoint (token protected)

**Abhi is starter mein image-to-image, background remover, upscaler, logo/thumbnail tools implement nahi hain.** Backend un requests ko 501 error dega; fake image return nahi karega. User login, billing, credit ledger aur multi-provider admin panel bhi is package ka hissa nahi hain.

## A. Render par deploy

1. ZIP extract karo.
2. Folder ke andar tamam files GitHub repository mein upload karo. `.env` ya asli API key kabhi upload mat karna.
3. Render.com par login karo.
4. Dashboard → New → Blueprint select karo.
5. Apni GitHub repository connect karo; Render `render.yaml` read karega.
6. Blueprint deploy ke waqt environment variables set karo:
   - `GEMINI_API_KEY`: Google AI Studio wali tumhari key
   - `ALLOWED_ORIGINS`: tumhare Blogger ka exact origin, misal `https://toolkethub.blogspot.com` (apne blog ka asal URL use karna)
   - `ADMIN_TOKEN`: lamba random secret; isay private rakho
7. Deploy complete hone ke baad Render tumhein URL dega, misal `https://aj-ai-studio-gemini.onrender.com`.

Agar Blueprint form kisi variable ko set na karne de to Render service → Environment mein ja kar usay add karo, phir redeploy karo.

## B. Backend test

Browser mein ye kholo:
`https://YOUR-RENDER-SERVICE.onrender.com/health`

Expected:
`{"status":"healthy","service":"AJ AI STUDIO Gemini backend"}`

Ye sirf backend health check hai; is se Gemini key validate nahi hoti. Gemini key ko validate karne ke liye Blogger se ek real image generation request bhejo.

## C. Blogger theme connect

1. Blogger dashboard → Theme → Edit HTML (pehle backup zaroor lo).
2. Website open karo → AJ AI STUDIO → API Settings.
3. Backend HTTPS endpoint mein Render ka base URL paste karo, `/health` ya trailing slash ke baghair.
   Example: `https://aj-ai-studio-gemini.onrender.com`
4. Save endpoint dabao.
5. Test connection dabao. Connected status aana chahiye.
6. AI Image Generator mein prompt likho aur Generate image dabao.

**Note:** Theme mein API Settings ka optional token field short-lived admin token ke liye hai. Is starter mein Blogger ke normal image generation ke liye token ki zaroorat nahi. Admin token ko sirf private admin status endpoint par use karo; public blog mein permanent admin token mat rakho.

## D. Gemini model setting

Default image model `gemini-3.1-flash-image` aur text model `gemini-3.8-flash` rakha gaya hai. Agar tumhare Google AI Studio account mein image model access available na ho, Render → Environment mein `GEMINI_IMAGE_MODEL` ko us model ID se replace karo jo tumhare account aur current Gemini image-generation documentation mein available ho, phir redeploy karo.

## E. Agar error aaye

- `403 Origin is not allowed`: `ALLOWED_ORIGINS` mein exact Blogger origin set karo, jaise `https://toolkethub.blogspot.com`; trailing slash na lagao.
- `503 GEMINI_API_KEY is not configured`: Render Environment mein key set karo.
- `401` admin status: `ADMIN_TOKEN` aur Authorization Bearer token match nahi kar rahe. Public generator ke liye is endpoint ki zaroorat nahi.
- `429`: request limit hit hui; thori dair baad retry karo.
- `502 Gemini returned no image`: model access, billing/quota, safety block, ya provider response check karo. Render logs aur Google AI Studio usage dekho.
- `404`: Render URL aur route spelling check karo.
- Render free service sleep/cold start kar sakti hai; pehli request slow ho sakti hai.

## F. API key safety
- Gemini API key sirf Render Environment Variables mein.
- GitHub, Blogger XML, browser JavaScript, screenshots ya chat mein key paste mat karna.
- Key leak ho jaye to Google AI Studio mein revoke/rotate karo.
- Usage limits aur billing Google AI Studio / Cloud account mein monitor karo.

## Endpoints
- `GET /health`
- `GET /v1/config/public`
- `POST /v1/images/generations`
- `POST /v1/prompts/enhance`
- `GET /v1/admin/status` (Bearer admin token required)
- `POST /v1/tools/:tool` (501 until implemented)
