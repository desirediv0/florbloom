"use client";

import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Loader2, ZoomIn, ZoomOut } from "lucide-react";

export const RATIOS = { square: 1, portrait: 4 / 5, landscape: 3 / 2 };
const MAX_ZOOM = 4;
const LONGEST_SIDE = 2000; // pixels of the saved photo
const SMALL = 700; // under this many pixels across, print looks soft

const clamp = (n, limit) => Math.min(limit, Math.max(-limit, n));

/** Move and zoom a photo inside a frame. `onDone(blob)` gets the cropped JPG. */
export default function PhotoCropper({ file, shape, onDone, onCancel }) {
    const ratio = RATIOS[shape];
    const frame = useRef(null);
    const image = useRef(null);
    const drag = useRef(null);
    const [url, setUrl] = useState(null);
    const [size, setSize] = useState(null); // natural size of the photo
    const [failed, setFailed] = useState(false);
    const [saving, setSaving] = useState(false);
    // x and y: how far the photo's middle is from the frame's middle, in frame widths
    const [view, setView] = useState({ zoom: 1, x: 0, y: 0 });

    useEffect(() => {
        const next = URL.createObjectURL(file);
        setUrl(next);
        return () => URL.revokeObjectURL(next);
    }, [file]);

    // Everything is in frame widths, so it holds for any screen size. The photo always covers the frame.
    const photoRatio = size ? size.width / size.height : ratio;
    const coverWidth = Math.max(1, photoRatio / ratio);
    const widthAt = (zoom) => coverWidth * zoom;
    const heightAt = (zoom) => widthAt(zoom) / photoRatio;
    const place = ({ zoom, x, y }) => ({
        zoom,
        x: clamp(x, (widthAt(zoom) - 1) / 2),
        y: clamp(y, (heightAt(zoom) - 1 / ratio) / 2),
    });
    const change = (next) => setView((now) => place({ ...now, ...next(now) }));
    const zoomTo = (zoom) => change((now) => ({ zoom, x: (now.x * zoom) / now.zoom, y: (now.y * zoom) / now.zoom }));

    const onPointerMove = (e) => {
        if (!drag.current) return;
        const width = frame.current.clientWidth;
        const [dx, dy] = [(e.clientX - drag.current.x) / width, (e.clientY - drag.current.y) / width];
        drag.current = { x: e.clientX, y: e.clientY };
        change((now) => ({ x: now.x + dx, y: now.y + dy }));
    };
    const onKeyDown = (e) => {
        const move = { ArrowLeft: [-0.03, 0], ArrowRight: [0.03, 0], ArrowUp: [0, -0.03], ArrowDown: [0, 0.03] }[e.key];
        if (!move) return;
        e.preventDefault();
        change((now) => ({ x: now.x + move[0], y: now.y + move[1] }));
    };

    const scale = size ? size.width / widthAt(view.zoom) : 0; // photo pixels per frame width
    const save = () => {
        setSaving(true);
        const outWidth = Math.round(Math.min(scale, ratio >= 1 ? LONGEST_SIDE : LONGEST_SIDE * ratio));
        const canvas = document.createElement("canvas");
        canvas.width = outWidth;
        canvas.height = Math.round(outWidth / ratio);
        const context = canvas.getContext("2d");
        context.fillStyle = "#fff"; // behind see-through PNGs
        context.fillRect(0, 0, canvas.width, canvas.height);
        const left = (widthAt(view.zoom) / 2 - view.x - 0.5) * scale;
        const top = (heightAt(view.zoom) / 2 - view.y - 0.5 / ratio) * scale;
        context.drawImage(image.current, left, top, scale, scale / ratio, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => (blob ? onDone(blob) : setFailed(true)), "image/jpeg", 0.92);
    };

    return (
        <Dialog.Root open onOpenChange={(open) => !open && onCancel()}>
            <Dialog.Portal>
                <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/60" />
                <Dialog.Content className="fixed left-1/2 top-1/2 z-[60] flex max-h-[94vh] w-[440px] max-w-[94vw] -translate-x-1/2 -translate-y-1/2 flex-col overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl focus:outline-none">
                    <Dialog.Title className="font-display text-xl text-black">Adjust your photo</Dialog.Title>
                    <Dialog.Description className="mb-4 text-sm text-black/70">Drag to move it. Use the slider to zoom.</Dialog.Description>
                    {failed ? (
                        <p role="alert" className="rounded-lg bg-bloom-mist p-4 text-sm text-black">We can&apos;t open this photo. Please try a JPG or PNG.</p>
                    ) : (
                        <>
                            <div
                                ref={frame}
                                role="group"
                                tabIndex={0}
                                aria-label="Photo position. Use the arrow keys to move it."
                                onKeyDown={onKeyDown}
                                onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); }}
                                onPointerMove={onPointerMove}
                                onPointerUp={() => (drag.current = null)}
                                onPointerCancel={() => (drag.current = null)}
                                className="relative mx-auto w-full cursor-grab touch-none overflow-hidden rounded-xl bg-bloom-mist focus:outline-none focus-visible:ring-2 focus-visible:ring-bloom active:cursor-grabbing"
                                style={{ aspectRatio: ratio, maxWidth: `calc(52vh * ${ratio})` }}
                            >
                                {url && (
                                    /* eslint-disable-next-line @next/next/no-img-element */
                                    <img
                                        ref={image}
                                        src={url}
                                        alt="Your photo"
                                        draggable={false}
                                        onLoad={(e) => setSize({ width: e.target.naturalWidth, height: e.target.naturalHeight })}
                                        onError={() => setFailed(true)}
                                        className="absolute max-w-none select-none"
                                        style={{
                                            width: `${widthAt(view.zoom) * 100}%`,
                                            left: `${(0.5 + view.x) * 100}%`,
                                            top: `${(0.5 + view.y * ratio) * 100}%`,
                                            transform: "translate(-50%, -50%)",
                                            opacity: size ? 1 : 0,
                                        }}
                                    />
                                )}
                            </div>
                            <label className="mt-4 flex items-center gap-3 text-black/70">
                                <ZoomOut className="h-4 w-4" aria-hidden="true" />
                                <span className="sr-only">Zoom</span>
                                <input type="range" min={1} max={MAX_ZOOM} step={0.01} value={view.zoom} onChange={(e) => zoomTo(Number(e.target.value))} className="h-6 flex-1 accent-bloom-dark" />
                                <ZoomIn className="h-4 w-4" aria-hidden="true" />
                            </label>
                            {size && scale < SMALL && <p className="mt-2 text-[13px] text-black/70">This part of the photo is small and may look blurry when printed. Zoom out or use a larger photo.</p>}
                        </>
                    )}
                    <div className="mt-5 grid grid-cols-2 gap-3">
                        <button type="button" onClick={onCancel} className="h-12 rounded-lg border border-black/25 text-sm font-medium text-black hover:border-black">Cancel</button>
                        <button type="button" disabled={!size || failed || saving} onClick={save} className="flex h-12 items-center justify-center rounded-lg bg-bloom-dark text-sm font-medium text-white hover:bg-bloom-ink disabled:opacity-50">
                            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Use photo"}
                        </button>
                    </div>
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}
