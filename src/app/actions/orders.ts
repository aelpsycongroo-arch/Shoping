"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { parseForm, run, type ActionState } from "@/lib/action";
import { actionUser } from "@/lib/auth";
import { AppError, unwrap } from "@/lib/errors";
import { startPayment, verifyQPay } from "@/lib/payments/service";
import { rateLimit } from "@/lib/rate-limit";
import { supabaseServer } from "@/lib/supabase/server";

const orderId = z.object({ order_id: z.uuid() });

export async function placeOrder(_: ActionState, fd: FormData) {
  return run("placeOrder", async () => {
    await actionUser();
    const v = parseForm(z.object({
      "item[]": z.array(z.uuid()).min(1).max(100), cargo_rate_id: z.uuid(), address_id: z.uuid(), payable: z.coerce.number().positive(),
      key: z.uuid(), note: z.string().max(1000).optional(), confirm: z.literal("on"),
    }), fd);
    // The database recomputes everything and refuses if the total differs from what the customer saw.
    const id = unwrap(await (await supabaseServer()).rpc("place_order", {
      p_item_ids: v["item[]"], p_cargo_rate_id: v.cargo_rate_id, p_address_id: v.address_id, p_expected_payable: v.payable, p_idempotency_key: v.key, p_note: v.note,
    }));
    revalidatePath("/", "layout");
    redirect(`/account/orders/${id}`);
  });
}

export async function cancelOrder(_: ActionState, fd: FormData) {
  return run("cancelOrder", async () => {
    await actionUser();
    const v = parseForm(orderId, fd);
    const db = await supabaseServer();
    // An already-paid invoice must settle first, so nobody cancels an order QPay has just been paid for.
    const { data: open } = await db.from("payments").select("id").eq("order_id", v.order_id).eq("provider", "qpay").eq("status", "pending").not("provider_invoice_id", "is", null);
    for (const p of open ?? []) if ((await verifyQPay(p.id)) === "paid") { revalidatePath(`/account/orders/${v.order_id}`); throw new AppError("cannot_cancel"); }
    unwrap(await db.rpc("cancel_order", { p_order_id: v.order_id }));
    revalidatePath(`/account/orders/${v.order_id}`);
    return "order.cancelled";
  });
}

export async function pay(_: ActionState, fd: FormData) {
  return run("pay", async () => {
    const user = await actionUser();
    const v = parseForm(orderId.extend({ provider: z.enum(["qpay", "bank_transfer"]) }), fd);
    await rateLimit("pay", user.id, 20, 3600);
    await startPayment(v.order_id, v.provider);
    revalidatePath(`/account/orders/${v.order_id}`);
  });
}

/** Asks QPay from the server. The browser never decides that something is paid. */
export async function checkPayment(_: ActionState, fd: FormData) {
  return run("checkPayment", async () => {
    const user = await actionUser();
    const v = parseForm(orderId.extend({ payment_id: z.uuid() }), fd);
    const { data: own } = await (await supabaseServer()).from("payments").select("id").eq("id", v.payment_id).eq("user_id", user.id).maybeSingle();
    if (!own) throw new AppError("not_found");
    await rateLimit("check_payment", user.id, 60, 3600);
    const r = await verifyQPay(own.id);
    revalidatePath(`/account/orders/${v.order_id}`);
    return `pay.result_${r}`;
  });
}
