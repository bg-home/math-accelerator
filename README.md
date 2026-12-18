# Academic Accelerator (development preview)
The original Math Accelerator stays on its existing code path and uses the same `mathAcceleratorStateV3` localStorage key. The Reading module uses `readingAcceleratorStateV1` on the same origin. Preview domains have separate browser storage; production deployment to the original domain will preserve the existing data on that device/browser. No student names or actual assessments are embedded in source.

## Reading
120 original multiple-choice items across 20 grade-band 2–5 passage sets. Practice 25 questions, simulation 43 questions (feedback withheld), and targeted 12-question drills including both parts of linked evidence questions. Selection adapts between sets using correctness, estimated grade levels, skill priorities and recent passage history. Difficulty is editorial, not a normed reading measure or official MAP Growth/RIT score. The mastery labels are internal and require multiple sessions and unfamiliar passages. No official NWEA questions are used.

## Local test
Run `node tests/reading-engine.test.cjs` and `node tests/report.test.cjs` (the report test mocks Gmail; it never sends email). A browser regression script is included for environments with Python Playwright and a Chromium executable; start `python -m http.server 8765` then `python tests/browser_test.py`. Adjust the browser executable path as needed. The browser test intercepts email requests and uses synthetic history.

## Deploy
Vercel uses the existing project and existing Gmail environment variables (`GMAIL_USER`, `GMAIL_APP_PASSWORD`, `PARENT_EMAIL_1`, `PARENT_EMAIL_2`). No new variables are needed. Review the development preview before merging to main. The original endpoint accepts math payloads unchanged; reading payloads include a subject plus a math summary. No real messages were sent during automated tests.
