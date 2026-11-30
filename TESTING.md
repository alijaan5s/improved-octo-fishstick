# Local smoke test

Requirements: Node.js 20+

1. Copy `.env.example` to `.env`.
2. Fill `GEMINI_API_KEY` and `ALLOWED_ORIGINS`.
3. Run `npm install`
4. Run `npm run check`
5. Run `npm start`
6. Open `http://localhost:10000/health`

Image generation request (replace URL):
```bash
curl -X POST http://localhost:10000/v1/images/generations \
  -H "Content-Type: application/json" \
  -H "Origin: https://YOUR-BLOG.blogspot.com" \
  -d '{"prompt":"A photorealistic red apple on a clean white background","aspect_ratio":"1:1","resolution":"standard","n":1}'
```

Prompt enhancement request:
```bash
curl -X POST http://localhost:10000/v1/prompts/enhance \
  -H "Content-Type: application/json" \
  -H "Origin: https://YOUR-BLOG.blogspot.com" \
  -d '{"prompt":"A red sports car at sunset"}'
```
