"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { parseForm, run, type ActionState } from "@/lib/action";
import { actionUser } from "@/lib/auth";
import { unwrap } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { supabaseServer } from "@/lib/supabase/server";
import { safeNext } from "@/lib/utils";

/** Mongolian numbers are 8 digits; people also type +976 and spaces. */
const phone = z.string().transform((s) => s.replace(/[\s-]/g, "").replace(/^(\+?976)(?=\d{8}$)/, "")).pipe(z.string().regex(/^[5-9]\d{7}$/));
const text = (max: number) => z.string().trim().min(1).max(max);

export async function saveProfile(_: ActionState, fd: FormData) {
  return run("saveProfile", async () => {
    const user = await actionUser();
    const v = parseForm(z.object({ full_name: text(120), phone: z.union([z.literal("").transform(() => null), phone]), preferred_cargo_rate_id: z.union([z.literal("").transform(() => null), z.uuid()]) }), fd);
    unwrap(await (await supabaseServer()).from("profiles").update(v).eq("id", user.id));
    revalidatePath("/account", "layout");
    return "common.saved";
  });
}

export async function saveAddress(_: ActionState, fd: FormData) {
  return run("saveAddress", async () => {
    const user = await actionUser();
    const v = parseForm(z.object({ id: z.union([z.literal(""), z.uuid()]).optional(), recipient: text(120), phone, city: text(80), district: text(80), detail: text(400), is_default: z.literal("on").optional(), next: z.string().optional() }), fd);
    const table = (await supabaseServer()).from("user_addresses");
    const { count } = await table.select("id", { count: "exact", head: true }).eq("user_id", user.id);
    const is_default = v.is_default === "on" || !count;
    if (is_default) unwrap(await table.update({ is_default: false }).eq("user_id", user.id));
    const row = { recipient: v.recipient, phone: v.phone, city: v.city, district: v.district, detail: v.detail, is_default };
    unwrap(v.id ? await table.update(row).eq("id", v.id) : await table.insert({ ...row, user_id: user.id }));
    revalidatePath("/account/addresses");
    if (v.next) redirect(safeNext(v.next));
    return "common.saved";
  });
}

export async function deleteAddress(_: ActionState, fd: FormData) {
  return run("deleteAddress", async () => {
    await actionUser();
    const { id } = parseForm(z.object({ id: z.uuid() }), fd);
    unwrap(await (await supabaseServer()).from("user_addresses").delete().eq("id", id));
    revalidatePath("/account/addresses");
    return "common.deleted";
  });
}

export async function openTicket(_: ActionState, fd: FormData) {
  return run("openTicket", async () => {
    const user = await actionUser();
    const v = parseForm(z.object({ subject: z.string().trim().min(2).max(200), body: text(4000), order_id: z.union([z.literal("").transform(() => undefined), z.uuid()]) }), fd);
    await rateLimit("ticket", user.id, 10, 86_400);
    const id = unwrap(await (await supabaseServer()).rpc("open_ticket", { p_subject: v.subject, p_body: v.body, p_order_id: v.order_id }));
    redirect(`/account/support/${id}`);
  });
}

export async function replyTicket(_: ActionState, fd: FormData) {
  return run("replyTicket", async () => {
    const user = await actionUser();
    const v = parseForm(z.object({ ticket_id: z.uuid(), body: text(4000), close: z.literal("on").optional() }), fd);
    await rateLimit("ticket_reply", user.id, 200, 86_400);
    unwrap(await (await supabaseServer()).rpc("reply_ticket", { p_ticket_id: v.ticket_id, p_body: v.body, p_close: v.close === "on" }));
    revalidatePath(`/account/support/${v.ticket_id}`);
    revalidatePath(`/admin/support/${v.ticket_id}`);
    return "support.sent";
  });
}

export async function markAllRead(): Promise<void> {
  const user = await actionUser();
  unwrap(await (await supabaseServer()).from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", user.id).is("read_at", null));
  revalidatePath("/", "layout");
}
