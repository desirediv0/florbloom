import { API_URL } from "@/lib/utils";

/** Reads public store data on the server. Admin changes show within a minute. */
export async function loadPublic(path) {
  try {
    const res = await fetch(`${API_URL}${path}`, { next: { revalidate: 60 } });
    return res.ok ? (await res.json()).data : null;
  } catch {
    return null;
  }
}

/** The gift finder only works once its quiz has been set up in the admin. */
export const hasGiftFinder = async () => Boolean((await loadPublic("/product-quiz"))?.questions?.length);
