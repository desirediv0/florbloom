"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import PhotoCropper, { RATIOS } from "@/components/personalise/PhotoCropper";
import { fetchApi } from "@/lib/utils";

/** Adds photos one by one: choose, adjust, upload. `onChange(update)` works like a state setter. */
export default function PhotoPicker({ settings, photos, onChange }) {
    const input = useRef(null);
    const [queue, setQueue] = useState([]); // chosen files still to adjust
    const [uploading, setUploading] = useState(0);
    const [error, setError] = useState("");
    const room = settings.max - photos.length - uploading;

    const choose = (e) => {
        const files = [...e.target.files];
        e.target.value = ""; // so the same photo can be chosen again
        setError(files.length > room ? `You can add ${room} more ${room === 1 ? "photo" : "photos"}. The rest were left out.` : "");
        setQueue(files.slice(0, room));
    };
    const next = () => setQueue((files) => files.slice(1));

    const upload = async (blob) => {
        next();
        setUploading((n) => n + 1);
        try {
            const body = new FormData();
            body.append("photo", blob, "photo.jpg");
            const res = await fetchApi("/public/personalisation/photo", { method: "POST", body });
            onChange((list) => [...list, res.data]);
        } catch (err) {
            setError(err.message || "The photo did not upload. Please try again.");
        } finally {
            setUploading((n) => n - 1);
        }
    };

    const tile = "relative w-24 overflow-hidden rounded-xl";
    const style = { aspectRatio: RATIOS[settings.shape] };
    return (
        <>
            <div className="flex flex-wrap gap-3">
                {photos.map((photo, i) => (
                    <div key={photo.key} className={`${tile} border border-line`} style={style}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={photo.url} alt={`Your photo ${i + 1}`} className="h-full w-full object-cover" />
                        <button type="button" onClick={() => onChange((list) => list.filter((p) => p.key !== photo.key))} aria-label={`Remove photo ${i + 1}`} className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-white text-black shadow">
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                ))}
                {Array.from({ length: uploading }, (_, i) => (
                    <div key={i} role="status" aria-label="Uploading photo" className={`${tile} flex items-center justify-center bg-bloom-mist`} style={style}>
                        <Loader2 className="h-5 w-5 animate-spin text-bloom-dark" />
                    </div>
                ))}
                {room > 0 && (
                    <button type="button" onClick={() => input.current.click()} className={`${tile} flex flex-col items-center justify-center gap-1.5 border border-dashed border-bloom-dark text-[13px] font-medium text-bloom-dark hover:bg-bloom-mist`} style={style}>
                        <ImagePlus className="h-5 w-5" strokeWidth={1.5} />
                        Add photo
                    </button>
                )}
            </div>
            <input ref={input} type="file" accept="image/*" multiple={settings.max > 1} onChange={choose} className="hidden" tabIndex={-1} aria-hidden="true" />
            {error && <p role="alert" className="mt-2 text-[13px] text-red-700">{error}</p>}
            {queue[0] && <PhotoCropper key={`${queue[0].name}-${queue.length}`} file={queue[0]} shape={settings.shape} onDone={upload} onCancel={next} />}
        </>
    );
}
