/** The customer's choices under an item in the bag, at checkout and in My Orders */
export default function PersonalisationRows({ rows, className = "" }) {
    if (!rows?.length) return null;
    const photos = rows.filter((r) => r.type === "photo");
    return (
        <div className={`space-y-0.5 text-[13px] leading-snug text-black/70 ${className}`}>
            {rows.filter((r) => r.type !== "photo").map((r) => (
                <p key={r.label} className="break-words">
                    {r.label}: <span className="text-black">{r.value}</span>
                    {r.hex && <span aria-hidden="true" className="ml-1.5 inline-block h-3 w-3 rounded-full border border-black/15 align-[-1px]" style={{ backgroundColor: r.hex }} />}
                </p>
            ))}
            {photos.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {photos.map((p) => <img key={p.value} src={p.value} alt={p.label} className="h-11 w-11 rounded-md border border-black/10 object-cover" />)}
                </div>
            )}
        </div>
    );
}
