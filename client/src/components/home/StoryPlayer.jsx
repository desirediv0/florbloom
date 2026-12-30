"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { IconCheck, IconChevronLeft, IconChevronRight, IconLoader2, IconPlayerPlayFilled, IconVolume, IconVolumeOff, IconX } from "@tabler/icons-react";
import Price from "@/components/products/Price";
import { useAuth } from "@/lib/auth-context";
import { useCart } from "@/lib/cart-context";
import { useDelivery } from "@/lib/delivery-context";
import { usePriceVisibility } from "@/lib/price-visibility";

const ROUND = "flex h-11 w-11 items-center justify-center rounded-full bg-bloom-ink/60 text-white transition-colors hover:bg-bloom-ink";
const SMALL_BUTTON = "flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg px-3 text-[14px] font-medium";

/** The address of the video file, or null when the story is a link to another site */
export const fileOf = (story) => (story.embed ? (story.embed.type === "video" ? story.embed.embedUrl : null) : story.videoUrl);

function ProductCard({ product, wide }) {
  const { addToCart } = useCart();
  const { isAuthenticated } = useAuth();
  const { unserviceable } = useDelivery();
  const { hidePricesForGuests } = usePriceVisibility();
  const [state, setState] = useState("idle"); // idle, adding, added
  const [error, setError] = useState("");
  // Sizes, personal text and photos are chosen on the product page, so those only get "View"
  const canAdd = product.variant && !product.soldOut && !unserviceable && !(hidePricesForGuests && !isAuthenticated);

  const add = async () => {
    setState("adding");
    setError("");
    try {
      const { variant } = product;
      await addToCart(variant.id, 1, {
        ...variant, stock: variant.quantity, isActive: true,
        productName: product.name, productSlug: product.slug, productId: product.id, flashSale: product.flashSale, image: product.image,
      });
      setState("added");
    } catch (err) {
      setError(err.message || "Could not add it. Please try again.");
      setState("idle");
    }
  };

  return (
    <li className={`shrink-0 snap-start rounded-xl border border-line p-3 ${wide ? "w-full" : "w-[86%]"}`}>
      <div className="flex gap-3">
        <span className="relative h-[60px] w-12 shrink-0 overflow-hidden rounded-lg bg-bloom-mist"><Image src={product.image || "/placeholder.jpg"} alt="" fill sizes="48px" className="object-cover" /></span>
        <div className="min-w-0 pt-1">
          <p className="truncate text-[15px] text-bloom-ink">{product.name}</p>
          {product.soldOut ? <p className="text-[14px] text-stone">Sold out</p> : <Price product={product} className="text-[14px] text-stone" />}
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <Link href={`/products/${product.slug}`} className={`${SMALL_BUTTON} ${canAdd ? "border border-bloom-ink/25 text-bloom-ink hover:border-bloom-ink" : "bg-bloom-dark text-white hover:bg-bloom-ink"}`}>View</Link>
        {canAdd && (state === "added" ? (
          <Link href="/cart" className={`${SMALL_BUTTON} bg-bloom-ink text-white`}><IconCheck className="h-4 w-4" /> View bag</Link>
        ) : (
          <button type="button" disabled={state === "adding"} onClick={add} aria-label={`Add ${product.name} to bag`} className={`${SMALL_BUTTON} bg-bloom-dark text-white hover:bg-bloom-ink`}>
            {state === "adding" ? <IconLoader2 className="h-4 w-4 animate-spin" /> : "Add to bag"}
          </button>
        ))}
      </div>
      <p role="status" className="sr-only">{state === "added" ? `${product.name} is in your bag` : ""}</p>
      {error && <p role="alert" className="mt-2 text-[13px] text-red-700">{error}</p>}
    </li>
  );
}

function VideoFile({ src, muted, onMuted, onEnded }) {
  const video = useRef(null);
  const [paused, setPaused] = useState(false);
  const [failed, setFailed] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    // Browsers may refuse to start a video with sound
    video.current?.play().catch(() => onMuted(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Muted by the browser's rule above: try once more without sound
  useEffect(() => {
    if (muted) video.current?.play().catch(() => {});
  }, [muted]);

  const toggle = () => (video.current.paused ? video.current.play().catch(() => {}) : video.current.pause());
  if (failed) return <p className="flex h-full items-center justify-center px-8 text-center text-[15px] text-white">This video can&apos;t be played here. The products are below.</p>;
  return (
    <>
      <video
        ref={video} src={src} muted={muted} playsInline className="h-full w-full object-cover"
        onPlay={() => setPaused(false)} onPause={() => setPaused(true)} onEnded={onEnded} onError={() => setFailed(true)}
        onTimeUpdate={(e) => setProgress(e.target.currentTime / e.target.duration || 0)}
      />
      <button type="button" onClick={toggle} aria-label={paused ? "Play" : "Pause"} className="absolute inset-0 flex items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white">
        {paused && <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white/90 text-bloom-dark"><IconPlayerPlayFilled className="ml-1 h-7 w-7" /></span>}
      </button>
      <button type="button" onClick={() => onMuted(!muted)} className="absolute bottom-4 left-3 flex h-10 items-center gap-2 rounded-full bg-bloom-ink/60 px-3.5 text-[14px] text-white hover:bg-bloom-ink">
        {muted ? <IconVolumeOff className="h-5 w-5" stroke={1.6} /> : <IconVolume className="h-5 w-5" stroke={1.6} />}
        {muted ? "Sound off" : "Sound on"}
      </button>
      <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1 bg-white/30"><span className="block h-full origin-left bg-white" style={{ transform: `scaleX(${progress})` }} /></span>
    </>
  );
}

/** Starts the players that accept it. The others show their own play button. */
const embedUrl = ({ embedUrl: url, provider }) => (["youtube", "vimeo"].includes(provider) ? `${url}&autoplay=1` : url);

/** The full-screen player, with the tagged products under the video */
export default function StoryPlayer({ stories, index, onMove, onClose }) {
  const [muted, setMuted] = useState(false); // kept while moving between videos
  const [opener] = useState(() => document.activeElement); // gets the focus back on closing
  const touch = useRef(null);
  const story = stories[index];
  const file = fileOf(story);
  const go = (step) => stories[index + step] && onMove(index + step);

  const onKeyDown = (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (step) go(step);
  };
  const onTouchEnd = (e) => {
    const [x, y] = touch.current || [];
    const [dx, dy] = [e.changedTouches[0].clientX - x, e.changedTouches[0].clientY - y];
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
  };

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] bg-bloom-ink/90" />
        <Dialog.Content onKeyDown={onKeyDown} onCloseAutoFocus={() => opener?.focus()} aria-describedby={undefined} className="fixed left-1/2 top-1/2 z-[70] flex h-[100dvh] w-full -translate-x-1/2 -translate-y-1/2 flex-col bg-bloom-ink focus:outline-none sm:h-[min(860px,94dvh)] sm:w-[400px] sm:rounded-[24px]">
          <div
            className="relative min-h-0 flex-1 overflow-hidden bg-black sm:rounded-t-[24px]"
            onTouchStart={(e) => (touch.current = [e.touches[0].clientX, e.touches[0].clientY])}
            onTouchEnd={onTouchEnd}
          >
            {file ? (
              <VideoFile key={story.id} src={file} muted={muted} onMuted={setMuted} onEnded={() => (stories[index + 1] ? go(1) : onClose())} />
            ) : (
              <iframe key={story.id} src={embedUrl(story.embed)} title={story.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" className="absolute inset-0 h-full w-full border-0" />
            )}
          </div>
          <div className="flex items-center gap-2 bg-white px-4 pt-3">
            <Dialog.Title className="min-w-0 flex-1 truncate text-[16px] font-medium text-bloom-ink">{story.title}</Dialog.Title>
            <span className="text-[14px] text-stone"><span className="sr-only">Video </span>{index + 1} of {stories.length}</span>
          </div>
          <div className="bg-white pb-4 pt-3 sm:rounded-b-[24px]">
            {story.products.length > 0 && (
              <ul key={story.id} className="no-scrollbar flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4">
                {story.products.map((p) => <ProductCard key={p.id} product={p} wide={story.products.length === 1} />)}
              </ul>
            )}
          </div>
          <Dialog.Close aria-label="Close" className={`${ROUND} absolute right-3 top-3`}><IconX className="h-5 w-5" /></Dialog.Close>
          {index > 0 && <button type="button" onClick={() => go(-1)} aria-label="Previous video" className={`${ROUND} absolute left-3 top-3 sm:-left-16 sm:top-1/2`}><IconChevronLeft className="h-5 w-5" /></button>}
          {index < stories.length - 1 && <button type="button" onClick={() => go(1)} aria-label="Next video" className={`${ROUND} absolute left-16 top-3 sm:-right-16 sm:left-auto sm:top-1/2`}><IconChevronRight className="h-5 w-5" /></button>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
