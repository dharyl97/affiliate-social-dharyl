import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { refreshFacebookAccount } from "@/lib/facebook/accounts";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { userId } = await requireUser();
  const { id } = await context.params;
  try {
    await refreshFacebookAccount(userId, id);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to refresh token" },
      { status: 400 },
    );
  }
}
