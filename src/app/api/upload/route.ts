import { NextRequest, NextResponse } from "next/server";
import { v2 as cloudinary } from "cloudinary";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const folder = (formData.get("folder") as string) || "mystudy/exams";

    if (!file) {
      return NextResponse.json(
        { error: "Không tìm thấy tệp ảnh để tải lên." },
        { status: 400 }
      );
    }

    if (!file.type.startsWith("image/")) {
      return NextResponse.json(
        { error: "Vui lòng chọn tệp hình ảnh (PNG, JPG, WEBP, GIF)." },
        { status: 400 }
      );
    }

    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Ảnh vượt quá giới hạn 10MB." },
        { status: 400 }
      );
    }

    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const uploadPreset = process.env.CLOUDINARY_UPLOAD_PRESET;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;

    // 1. Ưu tiên Unsigned Upload Preset (Cloud Name + Upload Preset)
    if (cloudName && uploadPreset) {
      const uploadBody = new FormData();
      uploadBody.append("file", file);
      uploadBody.append("upload_preset", uploadPreset);
      uploadBody.append("folder", folder);

      const res = await fetch(
        `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
        {
          method: "POST",
          body: uploadBody,
        }
      );

      const data = await res.json();
      if (!res.ok || !data.secure_url) {
        console.error("Cloudinary unsigned upload error:", data);
        return NextResponse.json(
          {
            error:
              data?.error?.message ||
              "Tải ảnh lên Cloudinary thất bại. Kiểm tra lại Upload Preset (cần đặt chế độ Unsigned).",
          },
          { status: 500 }
        );
      }

      return NextResponse.json({
        url: data.secure_url,
        publicId: data.public_id,
        width: data.width,
        height: data.height,
        provider: "cloudinary-unsigned",
      });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // 2. Signed Upload nếu có API Key & Secret
    if (cloudName && apiKey && apiSecret) {
      cloudinary.config({
        cloud_name: cloudName,
        api_key: apiKey,
        api_secret: apiSecret,
        secure: true,
      });

      const uploadResult = await new Promise<{
        secure_url: string;
        public_id: string;
        width: number;
        height: number;
      }>((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            folder,
            resource_type: "image",
            transformation: [{ quality: "auto", fetch_format: "auto" }],
          },
          (error, result) => {
            if (error || !result) {
              reject(error || new Error("Upload failed"));
            } else {
              resolve({
                secure_url: result.secure_url,
                public_id: result.public_id,
                width: result.width,
                height: result.height,
              });
            }
          }
        );
        stream.end(buffer);
      });

      return NextResponse.json({
        url: uploadResult.secure_url,
        publicId: uploadResult.public_id,
        width: uploadResult.width,
        height: uploadResult.height,
        provider: "cloudinary",
      });
    }

    // 3. Fallback local nếu chưa cấu hình Cloudinary
    if (file.size > 2 * 1024 * 1024) {
      return NextResponse.json(
        {
          error:
            "Chưa cấu hình Cloudinary trong .env.local. Ở chế độ tạm, vui lòng dùng ảnh nhỏ hơn 2MB.",
        },
        { status: 400 }
      );
    }
    const dataUrl = `data:${file.type};base64,${buffer.toString("base64")}`;
    return NextResponse.json({
      url: dataUrl,
      provider: "local-fallback",
      notice:
        "Đang lưu ảnh dạng tạm (chưa có Cloudinary). Hãy cấu hình CLOUDINARY_* trong .env.local.",
    });
  } catch (error) {
    console.error("Cloudinary upload error:", error);
    return NextResponse.json(
      { error: "Tải ảnh lên thất bại. Vui lòng kiểm tra cấu hình Cloudinary." },
      { status: 500 }
    );
  }
}
