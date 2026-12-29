"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { Check, X } from "lucide-react";
import AddOnTiles from "@/components/addons/AddOnTiles";
import GreetingCard from "@/components/addons/GreetingCard";
import { useAddOns, useBagAddOns } from "@/lib/add-ons";

const PopupContext = createContext(null);

/** `openPopup({ productId, name, buyNow })` after a product went into the bag */
export const useAddedToBagPopup = () => useContext(PopupContext);

function PopupBody({ added, onClose }) {
    const router = useRouter();
    const addOns = useAddOns([added.productId]);
    const { busyId, quantityOf, setQuantity } = useBagAddOns();
    const [error, setError] = useState("");

    const change = async (addOn, quantity) => {
        setError("");
        try {
            await setQuantity(addOn, quantity);
        } catch (err) {
            setError(err.message || "Could not update your bag. Please try again.");
        }
    };
    const go = (path) => {
        onClose();
        router.push(path);
    };

    return (
        <>
            <div className="flex items-start gap-3 border-b border-line px-5 py-4">
                <span className="mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-bloom-dark text-white"><Check className="h-3.5 w-3.5" /></span>
                <div className="min-w-0 flex-1">
                    <Dialog.Title className="font-display text-xl leading-tight text-black">Added to your bag</Dialog.Title>
                    <Dialog.Description className="truncate text-sm text-black/70">{added.name}</Dialog.Description>
                </div>
                <Dialog.Close aria-label="Close" className="-m-2 p-2 text-black/60 hover:text-black"><X className="h-5 w-5" /></Dialog.Close>
            </div>
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
                {addOns === null && <div className="h-[230px] animate-pulse rounded-xl bg-bloom-mist" />}
                {addOns?.length > 0 && (
                    <section>
                        <h3 className="mb-3 text-[15px] font-medium text-black">Make it extra special</h3>
                        <AddOnTiles addOns={addOns} quantityOf={quantityOf} onChange={change} busyId={busyId} />
                        {error && <p role="alert" className="mt-1 text-[13px] text-red-700">{error}</p>}
                    </section>
                )}
                <GreetingCard />
            </div>
            <div className="grid grid-cols-2 gap-3 border-t border-line px-5 py-4">
                <button type="button" onClick={() => (added.buyNow ? go("/cart") : onClose())} className="h-12 rounded-lg border border-black/25 text-sm font-medium text-black hover:border-black">
                    {added.buyNow ? "View bag" : "Keep shopping"}
                </button>
                <button type="button" disabled={!!busyId} onClick={() => go(added.buyNow ? "/checkout" : "/cart")} className="h-12 rounded-lg bg-bloom-dark text-sm font-medium text-white hover:bg-bloom-ink disabled:opacity-60">
                    {added.buyNow ? "Continue to checkout" : "View bag"}
                </button>
            </div>
        </>
    );
}

/** Opens after Add to Bag or Buy Now, with the product's add-ons and the free greeting card */
export function AddedToBagProvider({ children }) {
    const [added, setAdded] = useState(null);
    const pathname = usePathname();
    const [openedOn, setOpenedOn] = useState(pathname);
    const openPopup = useCallback((details) => {
        setOpenedOn(window.location.pathname);
        setAdded(details);
    }, []);
    const close = () => setAdded(null);

    return (
        <PopupContext.Provider value={openPopup}>
            {children}
            <Dialog.Root open={!!added && openedOn === pathname} onOpenChange={(open) => !open && close()}>
                <Dialog.Portal>
                    <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/50" />
                    <Dialog.Content className="fixed inset-x-0 bottom-0 z-[60] flex max-h-[88vh] flex-col rounded-t-2xl bg-white shadow-2xl focus:outline-none sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[560px] sm:max-w-[94vw] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl">
                        {added && <PopupBody added={added} onClose={close} />}
                    </Dialog.Content>
                </Dialog.Portal>
            </Dialog.Root>
        </PopupContext.Provider>
    );
}
