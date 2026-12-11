import { toast } from "sonner";

// Runs a server call, shows its error (returned or thrown) as a toast, and returns null on failure.
export async function call(fn, okMessage) {
  try {
    const res = await fn();
    if (res?.error) {
      toast.error(res.error);
      return null;
    }
    if (okMessage) toast.success(okMessage);
    return res ?? {};
  } catch (e) {
    toast.error(e.message || "Something went wrong.");
    return null;
  }
}