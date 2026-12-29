<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/2981e29f-5644-43ff-93f9-73a72594bf6b

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Copy `.env.example` to `.env` and configure `GEMINI_API_KEY`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, and `CLERK_SECRET_KEY`. Keep the Clerk secret key server-side; never use a `NEXT_PUBLIC_` or `VITE_` prefix for it.
3. Run the app:
   `npm run dev`

Customer sign-in and registration use Clerk. The Express API verifies Clerk sessions and links a customer's existing profile and orders to their verified Clerk email. Existing customer passwords are not migrated; customers must create or reset their password through Clerk. The separate admin login remains unchanged.
