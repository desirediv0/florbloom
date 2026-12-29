import { ApiError } from "./ApiError.js";

/**
 * Turns a pasted reel / video link into something the storefront can show.
 *
 * Only a short list of trusted providers is turned into an <iframe> (Instagram, YouTube,
 * Facebook, Vimeo). Anything else must be a direct video file (.mp4 / .webm / .mov / .m3u8),
 * which is played with a normal <video> tag. Unknown websites are rejected, so an admin can
 * never embed an arbitrary page into the storefront.
 *
 * Returns { provider, type: "iframe" | "video", embedUrl, canonicalUrl, aspect }.
 */

const UNSUPPORTED =
  "Unsupported link. Paste an Instagram, YouTube, Facebook or Vimeo reel/video link, or a direct video file link (.mp4).";

const host = (u) => u.hostname.replace(/^(www\.|m\.|web\.|mobile\.)/, "").toLowerCase();

export function parseReelUrl(input) {
  const raw = String(input || "").trim();
  if (!raw) throw new ApiError(400, "Please paste a reel link");

  let url;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    throw new ApiError(400, "That doesn't look like a valid link");
  }
  if (!["http:", "https:"].includes(url.protocol)) throw new ApiError(400, UNSUPPORTED);

  const h = host(url);
  const parts = url.pathname.split("/").filter(Boolean);

  // ---- Instagram: /reel/<code>, /reels/<code>, /p/<code>, /tv/<code> (optionally /<user>/reel/<code>)
  if (h === "instagram.com" || h === "instagr.am") {
    const i = parts.findIndex((p) => ["reel", "reels", "p", "tv"].includes(p));
    const code = i >= 0 ? parts[i + 1] : null;
    if (!code || !/^[A-Za-z0-9_-]{5,}$/.test(code)) {
      throw new ApiError(400, "That Instagram link doesn't point to a reel or post. Copy the link from the reel's Share menu.");
    }
    const kind = parts[i] === "p" ? "p" : "reel";
    return {
      provider: "instagram",
      type: "iframe",
      embedUrl: `https://www.instagram.com/${kind}/${code}/embed/`,
      canonicalUrl: `https://www.instagram.com/${kind}/${code}/`,
      aspect: "9/16",
    };
  }

  // ---- YouTube: watch?v=, /shorts/, /embed/, /live/, youtu.be/
  if (h === "youtube.com" || h === "youtu.be" || h === "youtube-nocookie.com") {
    let id = null;
    if (h === "youtu.be") id = parts[0];
    else if (parts[0] === "watch") id = url.searchParams.get("v");
    else if (["shorts", "embed", "live", "v"].includes(parts[0])) id = parts[1];
    if (!id || !/^[A-Za-z0-9_-]{6,15}$/.test(id)) throw new ApiError(400, "That YouTube link doesn't point to a video.");
    return {
      provider: "youtube",
      type: "iframe",
      embedUrl: `https://www.youtube.com/embed/${id}?rel=0&playsinline=1&modestbranding=1`,
      canonicalUrl: `https://www.youtube.com/watch?v=${id}`,
      aspect: parts[0] === "shorts" ? "9/16" : "16/9",
    };
  }

  // ---- Facebook: reels / videos (the official plugin takes the page URL)
  if (h === "facebook.com" || h === "fb.watch" || h === "fb.com") {
    const looksLikeVideo =
      h === "fb.watch" ||
      parts.includes("reel") ||
      parts.includes("videos") ||
      parts.includes("watch") ||
      parts.includes("share");
    if (!looksLikeVideo) throw new ApiError(400, "That Facebook link doesn't point to a reel or video.");
    const clean = `${url.origin}${url.pathname}${parts.includes("watch") && url.searchParams.get("v") ? `?v=${url.searchParams.get("v")}` : ""}`;
    return {
      provider: "facebook",
      type: "iframe",
      embedUrl: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(clean)}&show_text=false&t=0`,
      canonicalUrl: clean,
      aspect: parts.includes("reel") ? "9/16" : "16/9",
    };
  }

  // ---- Vimeo
  if (h === "vimeo.com" || h === "player.vimeo.com") {
    const id = parts.find((p) => /^\d{5,}$/.test(p));
    if (!id) throw new ApiError(400, "That Vimeo link doesn't point to a video.");
    return {
      provider: "vimeo",
      type: "iframe",
      embedUrl: `https://player.vimeo.com/video/${id}?playsinline=1`,
      canonicalUrl: `https://vimeo.com/${id}`,
      aspect: "16/9",
    };
  }

  // ---- Direct video file
  if (/\.(mp4|webm|mov|m3u8)$/i.test(url.pathname)) {
    if (url.protocol !== "https:") throw new ApiError(400, "Direct video links must start with https://");
    return { provider: "file", type: "video", embedUrl: url.toString(), canonicalUrl: url.toString(), aspect: "9/16" };
  }

  throw new ApiError(400, UNSUPPORTED);
}

/** Safe version for reading data back: never throws, returns null if the stored link is no longer valid. */
export function embedForReel(reel) {
  if (reel?.sourceType !== "LINK" || !reel.reelUrl) return null;
  try {
    return parseReelUrl(reel.reelUrl);
  } catch {
    return null;
  }
}
