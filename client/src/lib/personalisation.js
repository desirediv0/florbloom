import { FONTS } from "@/lib/personalisation-fonts";

/** What the customer starts with. `photos` holds { key, url } of uploaded photos. */
export const startChoices = (settings) => ({
    texts: settings.texts.items.map(() => ""),
    choices: settings.choices.items.map(() => null),
    font: settings.fonts.items[0] || null,
    color: settings.colors.items[0]?.name || null,
    photos: [],
    link: "",
});

/** The first thing still missing or wrong: { part, message }, or null. The server checks again. */
export function firstProblem(settings, value) {
    if (settings.texts.on) {
        const i = settings.texts.items.findIndex((t, n) => t.required && !value.texts[n].trim());
        if (i >= 0) return { part: `text-${i}`, message: `Please fill in "${settings.texts.items[i].label}"` };
    }
    if (settings.choices.on) {
        const i = value.choices.findIndex((c) => !c);
        if (i >= 0) return { part: `choice-${i}`, message: `Please choose "${settings.choices.items[i].label}"` };
    }
    if (settings.photos.on && value.photos.length < settings.photos.min) {
        const { min } = settings.photos;
        return { part: "photos", message: min === 1 ? "Please add your photo" : `Please add at least ${min} photos` };
    }
    if (settings.link.on) {
        const link = value.link.trim();
        if (!link && settings.link.required) return { part: "link", message: `Please fill in "${settings.link.label}"` };
        if (link && !/^https?:\/\/[^\s.]+\.\S+$/i.test(link)) return { part: "link", message: "Please paste the full link, starting with https://" };
    }
    return null;
}

/**
 * `choices` is what the server gets. `rows` is what a guest's bag shows until they sign in;
 * the server builds the same rows itself (readPersonalisation in server/utils/personalisation.js).
 */
export function forBag(settings, value) {
    const choices = { ...value, photos: value.photos.map((p) => p.key) };
    const rows = [];
    const texts = settings.texts.on ? settings.texts.items.map((t, i) => ({ type: "text", label: t.label, value: value.texts[i].trim() })).filter((t) => t.value) : [];
    rows.push(...texts);
    if (texts.length && settings.fonts.on) rows.push({ type: "font", label: "Font", value: FONTS[value.font].label });
    if (texts.length && settings.colors.on) rows.push({ type: "color", label: "Text colour", value: value.color, hex: settings.colors.items.find((c) => c.name === value.color)?.hex });
    if (settings.choices.on) settings.choices.items.forEach((c, i) => rows.push({ type: "choice", label: c.label, value: value.choices[i] }));
    if (settings.photos.on) value.photos.forEach((p, i, all) => rows.push({ type: "photo", label: all.length > 1 ? `Photo ${i + 1}` : "Photo", value: p.url }));
    if (settings.link.on && value.link.trim()) rows.push({ type: "link", label: settings.link.label, value: value.link.trim() });
    return rows.length ? { choices, rows } : null;
}
