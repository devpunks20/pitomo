const PASSTHROUGH = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

function hasKnownImageExt(name: string): boolean {
  return /\.(jpe?g|png|webp|gif)$/i.test(name);
}

/** Convert HEIC / unknown phone photos to JPEG so upload is accepted. */
export async function preparePetPhoto(file: File): Promise<File> {
  const type = (file.type || "").toLowerCase();
  if (PASSTHROUGH.has(type) && (hasKnownImageExt(file.name) || type !== "")) {
    return file;
  }

  try {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return file;
    }
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, "image/jpeg", 0.9);
    });
    if (!blob) return file;
    const base = file.name.replace(/\.[^.]+$/, "") || "photo";
    return new File([blob], `${base}.jpg`, { type: "image/jpeg" });
  } catch {
    return file;
  }
}
