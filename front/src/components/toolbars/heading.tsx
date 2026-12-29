"use client";

import { Heading1, Heading2, Heading3 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useToolbar } from "@/components/toolbars/toolbar-provider";

const LEVELS = [
	{ level: 1 as const, Icon: Heading1, label: "Heading 1" },
	{ level: 2 as const, Icon: Heading2, label: "Heading 2" },
	{ level: 3 as const, Icon: Heading3, label: "Heading 3" },
];

/** H1–H3 buttons, same look as the other toolbar buttons. */
export const HeadingToolbar = () => {
	const { editor } = useToolbar();
	return (
		<>
			{LEVELS.map(({ level, Icon, label }) => (
				<Tooltip key={level}>
					<TooltipTrigger asChild>
						<Button
							type="button"
							variant="ghost"
							size="icon"
							className={cn("h-8 w-8", editor?.isActive("heading", { level }) && "bg-accent")}
							onClick={() => editor?.chain().focus().toggleHeading({ level }).run()}
						>
							<Icon className="h-4 w-4" />
						</Button>
					</TooltipTrigger>
					<TooltipContent>
						<span>{label}</span>
					</TooltipContent>
				</Tooltip>
			))}
		</>
	);
};
