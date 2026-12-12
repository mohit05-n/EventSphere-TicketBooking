# AI Conversation Exports (`prompts/`)

This directory stores the genuine, unedited AI conversation logs and prompt exports used during the development of **EventSphere** for the Incubyte Software Development Internship TDD Assessment.

## How to Export and Add Genuine Chat Histories

1. **ChatGPT Conversations (Architecture & Master Prompt)**
   - Open your ChatGPT conversation in the browser.
   - Use **Settings → Data controls → Export data** (or the official share/export feature) to obtain the raw conversation export (`conversations.json` or `.md` / `.html` export for the relevant thread).
   - Place the exported file directly in `prompts/` (e.g., `prompts/chatgpt-architecture-session.md` or `.json`).
   - Do not summarize, paraphrase, or fabricate any messages. Redact only personal emails, API keys, or local machine identifiers if present.

2. **Google Antigravity Sessions**
   - Export the active Antigravity conversation transcript from the Antigravity IDE / session panel when completed.
   - Save the unedited export in `prompts/` (e.g., `prompts/antigravity-implementation-session.md` or `.jsonl`).
   - Note: An active session cannot export itself mid-flight; export and commit the final transcript manually after completing the review.

3. **Verification Guidelines**
   - Keep timestamps and prompt sequences intact.
   - Never fabricate or retroactively edit prompt outputs.
