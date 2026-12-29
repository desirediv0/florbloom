"use client";

import { Link2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useToolbar } from "@/components/toolbars/toolbar-provider";

export const LinkToolbar = () => {
	const { editor } = useToolbar();
	const setLink = () => {
		const previous = editor.getAttributes("link").href as string | undefined;
		const url = window.prompt("Link address (leave empty to remove the link)", previous || "https://");
		if (url === null) return;
		if (url.trim() === "" || url.trim() === "https://") {
			editor.chain().focus().extendMarkRange("link").unsetLink().run();
			return;
		}
		if (!/^(https?:\/\/|mailto:|tel:|\/)/i.test(url.trim())) {
			toast.error("Links must start with https://, mailto: or tel:");
			return;
		}
		editor.chain().focus().extendMarkRange("link").setLink({ href: url.trim() }).run();
	};
	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<Button type="button" variant="ghost" size="icon" className={cn("h-8 w-8", editor?.isActive("link") && "bg-accent")} onClick={setLink}>
					<Link2 className="h-4 w-4" />
				</Button>
			</TooltipTrigger>
			<TooltipContent>
				<span>Link</span>
			</TooltipContent>
		</Tooltip>
	);
};
