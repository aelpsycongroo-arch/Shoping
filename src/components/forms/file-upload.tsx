"use client";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { useT } from "@/lib/i18n/client";
import { supabaseBrowser } from "@/lib/supabase/client";

/** Uploads straight to Supabase Storage (policies decide who may) and submits only the resulting path. */
export function FileUpload({ bucket, folder, name, accept, required, publicUrl, initial }: { bucket: string; folder: string; name: string; accept: string; required?: boolean; publicUrl?: boolean; initial?: string | null }) {
  const t = useT();
  const [value, setValue] = useState(initial ?? "");
  const [state, setState] = useState<"idle" | "busy" | "done" | "failed">("idle");
  return (
    <span className="block space-y-1.5">
      <Input type="file" accept={accept} required={required && !value} disabled={state === "busy"} className="py-2 file:mr-3 file:font-medium"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          setState("busy");
          const ext = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" }[file.type] ?? "bin";
          const path = `${folder}/${crypto.randomUUID()}.${ext}`;
          const storage = supabaseBrowser().storage.from(bucket);
          const { error } = await storage.upload(path, file, { contentType: file.type });
          setState(error ? "failed" : "done");
          setValue(error ? "" : publicUrl ? storage.getPublicUrl(path).data.publicUrl : path);
        }} />
      <input type="hidden" name={name} value={value} />
      <span role="status" className={`block text-sm ${state === "failed" ? "text-destructive" : "text-muted-foreground"}`}>
        {state === "busy" && t("upload.busy")}{state === "done" && t("upload.done")}{state === "failed" && t("upload.failed")}
      </span>
    </span>
  );
}
