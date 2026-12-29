"use client";

import PhotoPicker from "@/components/personalise/PhotoPicker";
import { FONTS } from "@/lib/personalisation-fonts";

const LABEL = "mb-2 block text-sm font-medium text-black";
const FIELD = "w-full rounded-lg border border-black/20 bg-white px-3 py-2.5 text-base text-black placeholder:text-black/50 focus:border-black focus:outline-none sm:text-sm";
const PILL = "cursor-pointer rounded-lg border px-4 py-2.5 text-sm transition-colors focus-within:ring-2 focus-within:ring-bloom";
const pillColors = (on) => (on ? "border-bloom-dark bg-bloom-mist text-black" : "border-black/20 bg-white text-black hover:border-black/50");

/** The customer's text on the product photo, where the admin placed it */
function Preview({ image, settings, value }) {
    const lines = value.texts.map((t) => t.trim()).filter(Boolean);
    const { x, y, size } = settings.preview;
    const color = settings.colors.on && settings.colors.items.find((c) => c.name === value.color)?.hex;
    return (
        <figure className="mx-auto w-full max-w-[300px]">
            <div className="relative overflow-hidden rounded-xl border border-line" style={{ containerType: "inline-size" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={image} alt="" className="block h-auto w-full" />
                <p
                    aria-hidden="true"
                    className="absolute w-max max-w-full whitespace-pre text-center leading-tight"
                    style={{
                        left: `${x}%`, top: `${y}%`, transform: "translate(-50%, -50%)", fontSize: `${size}cqw`,
                        fontFamily: settings.fonts.on ? FONTS[value.font].family : undefined, color: color || "#2A1B40",
                    }}
                >
                    {lines.length ? lines.join("\n") : "Your text"}
                </p>
            </div>
            <figcaption className="mt-1.5 text-center text-xs text-black/70">Preview. The real position and size can differ a little.</figcaption>
        </figure>
    );
}

/** Everything the admin switched on for this product. `problem` marks the part that still needs attention. */
export default function PersonalisePanel({ settings, value, onChange, image, problem }) {
    const set = (part) => onChange((now) => ({ ...now, ...part }));
    const setAt = (key, i, item) => onChange((now) => ({ ...now, [key]: now[key].map((old, n) => (n === i ? item : old)) }));
    const alert = (part) => problem?.part === part && <p role="alert" className="mt-1.5 text-[13px] text-red-700">{problem.message}</p>;
    const hasText = settings.texts.on;

    return (
        <section id="personalise" className="mb-6 space-y-5 rounded-xl border border-line p-4 sm:p-5">
            <h2 className="font-display text-xl text-black">Make it yours</h2>

            {hasText && settings.preview.on && image && <Preview image={image} settings={settings} value={value} />}

            {hasText && settings.texts.items.map((box, i) => (
                <div key={box.label} id={`personalise-text-${i}`}>
                    <label htmlFor={`own-text-${i}`} className={LABEL}>{box.label}{!box.required && <span className="font-normal text-black/70"> (optional)</span>}</label>
                    {box.max > 60 ? (
                        <textarea id={`own-text-${i}`} rows={3} maxLength={box.max} value={value.texts[i]} onChange={(e) => setAt("texts", i, e.target.value)} className={FIELD} />
                    ) : (
                        <input id={`own-text-${i}`} type="text" maxLength={box.max} value={value.texts[i]} onChange={(e) => setAt("texts", i, e.target.value)} className={FIELD} />
                    )}
                    <p className="mt-1 text-right text-xs text-black/70">{value.texts[i].length} / {box.max}</p>
                    {alert(`text-${i}`)}
                </div>
            ))}

            {hasText && settings.fonts.on && (
                <fieldset>
                    <legend className={LABEL}>Font</legend>
                    <div className="flex flex-wrap gap-2">
                        {settings.fonts.items.map((id) => (
                            <label key={id} className={`${PILL} ${pillColors(value.font === id)}`} style={{ fontFamily: FONTS[id].family }}>
                                <input type="radio" name="own-font" checked={value.font === id} onChange={() => set({ font: id })} className="sr-only" />
                                {FONTS[id].label}
                            </label>
                        ))}
                    </div>
                </fieldset>
            )}

            {hasText && settings.colors.on && (
                <fieldset>
                    <legend className={LABEL}>Text colour</legend>
                    <div className="flex flex-wrap gap-2">
                        {settings.colors.items.map((c) => (
                            <label key={c.name} className={`${PILL} flex items-center gap-2 ${pillColors(value.color === c.name)}`}>
                                <input type="radio" name="own-color" checked={value.color === c.name} onChange={() => set({ color: c.name })} className="sr-only" />
                                <span aria-hidden="true" className="h-4 w-4 rounded-full border border-black/15" style={{ backgroundColor: c.hex }} />
                                {c.name}
                            </label>
                        ))}
                    </div>
                </fieldset>
            )}

            {settings.choices.on && settings.choices.items.map((choice, i) => (
                <fieldset key={choice.label} id={`personalise-choice-${i}`}>
                    <legend className={LABEL}>{choice.label}</legend>
                    <div className="flex flex-wrap gap-2">
                        {choice.options.map((option) => (
                            <label key={option} className={`${PILL} ${pillColors(value.choices[i] === option)}`}>
                                <input type="radio" name={`own-choice-${i}`} checked={value.choices[i] === option} onChange={() => setAt("choices", i, option)} className="sr-only" />
                                {option}
                            </label>
                        ))}
                    </div>
                    {alert(`choice-${i}`)}
                </fieldset>
            ))}

            {settings.photos.on && (
                <div id="personalise-photos">
                    <p className={LABEL}>
                        {settings.photos.max === 1 ? "Your photo" : `Your photos (up to ${settings.photos.max})`}
                        {settings.photos.min === 0 && <span className="font-normal text-black/70"> (optional)</span>}
                    </p>
                    <PhotoPicker settings={settings.photos} photos={value.photos} onChange={(update) => onChange((now) => ({ ...now, photos: update(now.photos) }))} />
                    {alert("photos")}
                </div>
            )}

            {settings.link.on && (
                <div id="personalise-link">
                    <label htmlFor="own-link" className={LABEL}>{settings.link.label}{!settings.link.required && <span className="font-normal text-black/70"> (optional)</span>}</label>
                    <input id="own-link" type="url" inputMode="url" maxLength={500} value={value.link} onChange={(e) => set({ link: e.target.value })} placeholder="https://open.spotify.com/..." className={FIELD} />
                    {alert("link")}
                </div>
            )}
        </section>
    );
}
