import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { executeRevalidateRequest } from "@/lib/cmsRevalidate.js";

export const dynamic = "force-dynamic";

export async function POST(request) {
  const result = await executeRevalidateRequest(request, {
    revalidatePathFn: revalidatePath,
    expectedSecret: process.env.REVALIDATE_SECRET,
  });

  return NextResponse.json(result.body, {
    status: result.status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
