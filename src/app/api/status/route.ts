import { NextResponse } from "next/server";

export async function GET() {
  const firebase = Boolean(
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID &&
      process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN
  );
  const groq = Boolean(process.env.GROQ_API_KEY);
  const cloudinary = Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      (process.env.CLOUDINARY_UPLOAD_PRESET ||
        (process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET))
  );

  return NextResponse.json({
    firebase,
    groq,
    cloudinary,
    groqModel: process.env.GROQ_MODEL || "openai/gpt-oss-120b",
  });
}
