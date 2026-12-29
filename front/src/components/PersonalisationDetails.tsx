export interface PersonalisationRow { type: string; label: string; value: string; hex?: string }

/** What the customer wants on a personalised item, for the people making it */
export default function PersonalisationDetails({ rows }: { rows?: PersonalisationRow[] }) {
  if (!rows?.length) return null;
  const photos = rows.filter((r) => r.type === "photo");
  return (
    <div className="mt-1 rounded-lg border border-[#C6AEEC] p-3 text-sm text-[#2A1B40]">
      <p className="mb-1 font-semibold">Personalisation</p>
      {rows.filter((r) => r.type !== "photo").map((r) => (
        <p key={r.label} className="break-words">
          {r.label}:{" "}
          {r.type === "link" ? (
            <a href={r.value} target="_blank" rel="noopener noreferrer" className="text-[#6B46A8] underline">{r.value}</a>
          ) : (
            <span className="font-medium">{r.value}</span>
          )}
          {r.hex && <span aria-hidden="true" className="ml-1.5 inline-block h-3 w-3 rounded-full border border-gray-300 align-[-1px]" style={{ backgroundColor: r.hex }} />}
        </p>
      ))}
      {photos.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {photos.map((p) => (
            <a key={p.value} href={p.value} target="_blank" rel="noopener noreferrer" title="Open the full photo">
              <img src={p.value} alt={p.label} className="h-16 w-16 rounded border border-gray-200 object-cover" />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
