const { z } = require("zod");

/** Tên file ảnh do hệ thống sinh: <uuid>.(jpg|png|webp) — chặn path traversal ngay tại tầng validate */
const floorplanFileNameParamsSchema = z
  .object({
    fileName: z
      .string({ required_error: "fileName là bắt buộc" })
      .regex(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:jpg|png|webp)$/,
        "fileName phải có dạng <uuid>.jpg|png|webp"
      ),
  })
  .strict();

module.exports = {
  floorplanFileNameParamsSchema,
};
