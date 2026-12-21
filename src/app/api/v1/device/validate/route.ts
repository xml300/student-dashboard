import { createCanvas, loadImage } from "canvas";
import {
  apiRoute,
  validateFormData,
  apiSuccess,
  BadRequestError,
} from "@/lib/api/handler";

export const POST = apiRoute()
  .use(
    validateFormData((formData) => {
      const file = formData.get("image");
      if (!(file instanceof File)) {
        throw new BadRequestError("Missing image file", { valid: false });
      }
      return { file };
    })
  )
  .handle(async (_req, { formData }) => {
    const arrayBuffer = await formData.file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const img = await loadImage(buffer);
    const canvas = createCanvas(img.width, img.height);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);
    const imgData = ctx.getImageData(0, 0, img.width, img.height);

    let hex = "";
    for (let i = 0; i < 16; i++) {
      hex += imgData.data[i * 4].toString(16).padStart(2, "0");
    }
    const uuid = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
    const uuidRegex =
      /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
    const valid = uuidRegex.test(uuid);

    return apiSuccess({ valid, uuid: valid ? uuid : null });
  });
