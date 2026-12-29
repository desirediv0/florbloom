/**
 * Personalised products. The admin switches parts on or off for each product
 * (Product.personalisation) and the customer's choices are checked against that.
 *
 *   { texts:   { on, items: [{ label, max, required }] },
 *     choices: { on, items: [{ label, options: [] }] },      e.g. a theme, or egg/eggless
 *     fonts:   { on, items: [font id] },
 *     colors:  { on, items: [{ name, hex }] },
 *     photos:  { on, min, max, shape },
 *     link:    { on, label, required },
 *     preview: { on, x, y, size } }                          text on the product photo, in percent
 *
 * Weight and other options that change the price are product variants, not part of this.
 */
import { ApiError } from "./ApiError.js";
import { getFileUrl } from "./deleteFromS3.js";

// Same ids as client/src/lib/personalisation-fonts.js
export const FONTS = {
  elegant: "Elegant script",
  handwritten: "Handwritten",
  classic: "Classic serif",
  modern: "Modern",
  playful: "Playful",
  typewriter: "Typewriter",
};
const SHAPES = ["square", "portrait", "landscape"];
export const MAX_PHOTOS = 10;

const PHOTO_FOLDER = `${process.env.UPLOAD_FOLDER || "store"}/personalised/`;
export const newPhotoKey = (id) => `${PHOTO_FOLDER}${id}.jpg`;
const isPhotoKey = (key) =>
  typeof key === "string" && key.startsWith(PHOTO_FOLDER) && /^[0-9a-f-]{36}\.jpg$/.test(key.slice(PHOTO_FOLDER.length));

const clean = (value) => String(value ?? "").trim();
const number = (value, min, max, fallback) => {
  const n = Math.round(Number(value));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
const name = (value, what, max = 40) => {
  const text = clean(value);
  if (!text) throw new ApiError(400, `${what} needs a name`);
  if (text.length > max) throw new ApiError(400, `"${text.slice(0, 20)}..." is too long. Use up to ${max} characters.`);
  return text;
};
const list = (part, max, what) => {
  const items = Array.isArray(part?.items) ? part.items : [];
  if (items.length > max) throw new ApiError(400, `Add up to ${max} ${what}`);
  if (part?.on && !items.length) throw new ApiError(400, `Add at least one of these or switch it off: ${what}`);
  return items;
};

/** Checks the settings the admin sent. Null when every part is off. */
export function cleanSettings(input) {
  if (!input || typeof input !== "object") return null;
  const on = (key) => input[key]?.on === true;
  // A part that is off keeps its setup for later, but unfinished setup there does not stop the save
  const items = (key, max, what, read) => {
    try {
      return list(input[key], max, what).map(read);
    } catch (error) {
      if (on(key)) throw error;
      return [];
    }
  };
  const maxPhotos = number(input.photos?.max, 1, MAX_PHOTOS, 1);
  const settings = {
    texts: {
      on: on("texts"),
      items: items("texts", 4, "text boxes", (t) => ({
        label: name(t?.label, "Every text box"),
        max: number(t.max, 1, 300, 30),
        required: t.required === true,
      })),
    },
    choices: {
      on: on("choices"),
      items: items("choices", 5, "choices", (c) => {
        const options = [...new Set((Array.isArray(c?.options) ? c.options : []).map(clean).filter(Boolean))].map((o) => name(o, "Every option"));
        if (options.length < 2 || options.length > 20) throw new ApiError(400, `"${clean(c?.label) || "A choice"}" needs 2 to 20 options`);
        return { label: name(c.label, "Every choice"), options };
      }),
    },
    fonts: { on: on("fonts"), items: items("fonts", 6, "fonts", (id) => id).filter((id) => FONTS[id]) },
    colors: {
      on: on("colors"),
      items: items("colors", 12, "colours", (c) => {
        if (!/^#[0-9a-f]{6}$/i.test(c?.hex)) throw new ApiError(400, "Pick a colour for every colour name");
        return { name: name(c.name, "Every colour"), hex: c.hex };
      }),
    },
    photos: {
      on: on("photos"),
      max: maxPhotos,
      min: number(input.photos?.min, 0, maxPhotos, 1),
      shape: SHAPES.includes(input.photos?.shape) ? input.photos.shape : "square",
    },
    link: { on: on("link"), label: clean(input.link?.label).slice(0, 60) || "Song or video link", required: input.link?.required === true },
    preview: {
      on: on("preview"),
      x: number(input.preview?.x, 0, 100, 50),
      y: number(input.preview?.y, 0, 100, 50),
      size: number(input.preview?.size, 2, 20, 7),
    },
  };
  if ((settings.fonts.on || settings.colors.on) && !settings.texts.on) {
    throw new ApiError(400, "Fonts and colours are for the text. Switch on text boxes too.");
  }
  return ["texts", "choices", "photos", "link"].some((key) => settings[key].on) ? settings : null;
}

const webLink = (value) => {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
};

/**
 * Checks the customer's choices for a product.
 * `input`: { texts: [], choices: [], font, color, photos: [upload key], link }
 * Returns rows for the cart line: [{ type, label, value, hex? }], or null when there are none.
 */
export function readPersonalisation(product, input) {
  const settings = product.personalisation;
  if (!settings) return null;
  const rows = [];
  const fail = (message) => {
    throw new ApiError(400, `${product.name}: ${message}`);
  };

  let hasText = false;
  if (settings.texts.on) {
    settings.texts.items.forEach((box, i) => {
      const value = clean(input?.texts?.[i]);
      if (!value && box.required) fail(`please fill in "${box.label}"`);
      if (value.length > box.max) fail(`"${box.label}" can be up to ${box.max} characters`);
      if (value) rows.push({ type: "text", label: box.label, value });
      hasText ||= !!value;
    });
  }
  if (hasText && settings.fonts.on) {
    const font = input?.font ?? settings.fonts.items[0];
    if (!settings.fonts.items.includes(font)) fail("please choose a font");
    rows.push({ type: "font", label: "Font", value: FONTS[font] });
  }
  if (hasText && settings.colors.on) {
    const color = settings.colors.items.find((c) => c.name === (input?.color ?? settings.colors.items[0].name));
    if (!color) fail("please choose a colour");
    rows.push({ type: "color", label: "Text colour", value: color.name, hex: color.hex });
  }
  if (settings.choices.on) {
    settings.choices.items.forEach((choice, i) => {
      const value = input?.choices?.[i];
      if (!choice.options.includes(value)) fail(`please choose "${choice.label}"`);
      rows.push({ type: "choice", label: choice.label, value });
    });
  }
  if (settings.photos.on) {
    const photos = Array.isArray(input?.photos) ? input.photos : [];
    const { min, max } = settings.photos;
    if (photos.length < min) fail(min === 1 ? "please add your photo" : `please add at least ${min} photos`);
    if (photos.length > max) fail(`you can add up to ${max} ${max === 1 ? "photo" : "photos"}`);
    if (!photos.every(isPhotoKey)) fail("a photo did not upload. Please add it again.");
    photos.forEach((key, i) => rows.push({ type: "photo", label: photos.length > 1 ? `Photo ${i + 1}` : "Photo", value: getFileUrl(key) }));
  }
  if (settings.link.on) {
    const value = clean(input?.link);
    if (!value && settings.link.required) fail(`please fill in "${settings.link.label}"`);
    if (value) {
      const href = value.length <= 500 && webLink(value);
      if (!href) fail(`"${settings.link.label}" must be a full link that starts with https://`);
      rows.push({ type: "link", label: settings.link.label, value: href });
    }
  }
  return rows.length ? rows : null;
}

// The database may return the keys of a row in another order
const fingerprint = (rows) => JSON.stringify((rows || []).map((r) => [r.type, r.label, r.value]));
export const samePersonalisation = (a, b) => fingerprint(a) === fingerprint(b);

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** The choices under an item in order emails. Photos are counted, not linked. */
export function personalisationHtml(orderItem) {
  const rows = orderItem.productSnapshot?.personalisation || [];
  const photos = rows.filter((r) => r.type === "photo").length;
  return [
    ...rows.filter((r) => r.type !== "photo").map((r) => `<br>${escapeHtml(r.label)}: ${escapeHtml(r.value)}`),
    ...(photos ? [`<br>Photos: ${photos}`] : []),
  ].join("");
}
