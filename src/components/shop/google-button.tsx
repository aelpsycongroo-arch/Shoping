import { signInWithGoogle } from "@/app/actions/auth";
import { ActionForm, Submit } from "@/components/forms/action-form";

/** Shown only once Google is set up in Supabase Auth. */
export const GoogleButton = ({ next, label }: { next?: string; label: string }) => process.env.NEXT_PUBLIC_GOOGLE_AUTH !== "true" ? null : (
  <ActionForm action={signInWithGoogle} className="border-t pt-5"><input type="hidden" name="next" value={next ?? ""} /><Submit variant="outline" className="w-full">{label}</Submit></ActionForm>
);
