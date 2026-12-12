import { NextResponse } from "next/server";
import { siteConfig } from "@/config/site";
import { getDb } from "@/lib/db";
import { settleFromProvider } from "@/lib/payments/settle";

/**
 * Customer returns from the PayNow page. The query string is NOT trusted: the
 * payment status is fetched from the provider, then the customer is sent to the
 * confirmation page, which shows whatever the verified status is.
 */
export async function GET(request) {
  const url = new URL(request.url);
  const orderNumber = (url.searchParams.get("order") ?? "").toUpperCase().slice(0, 32);
  const order = orderNumber ? await getDb().order.findUnique({ where: { orderNumber }, select: { id: true } }) : null;
  if (order) await settleFromProvider(order.id);
  const path = order ? `/checkout/confirmation/${orderNumber}` : "/account/orders";
  return NextResponse.redirect(new URL(path, siteConfig.url), 303);
}
