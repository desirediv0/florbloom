"use client";

import { Columns3, Rows3, Table2, Trash2 } from "lucide-react";
import { useToolbar } from "@/components/toolbars/toolbar-provider";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/**
 * Table controls, same look as the other toolbar buttons.
 * "Insert table" adds a 3x3 table with a header row; the other buttons only work while the cursor is inside a table.
 */
export const TableToolbar = () => {
	const { editor } = useToolbar();
	const inTable = !!editor?.isActive("table");

	const Item = ({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) => (
		<Tooltip>
			<TooltipTrigger asChild>
				<Button type="button" variant="ghost" size="icon" className={cn("h-8 w-8")} disabled={disabled} onClick={onClick}>
					{children}
				</Button>
			</TooltipTrigger>
			<TooltipContent>
				<span>{label}</span>
			</TooltipContent>
		</Tooltip>
	);

	return (
		<>
			<Item label="Insert table (3 × 3)" onClick={() => editor?.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}>
				<Table2 className={cn("h-4 w-4", inTable && "text-[#2E7D32]")} />
			</Item>
			{inTable && (
				<>
					<Item label="Add row below" onClick={() => editor?.chain().focus().addRowAfter().run()}>
						<Rows3 className="h-4 w-4" />
					</Item>
					<Item label="Add column after" onClick={() => editor?.chain().focus().addColumnAfter().run()}>
						<Columns3 className="h-4 w-4" />
					</Item>
					<Item label="Delete this row" onClick={() => editor?.chain().focus().deleteRow().run()}>
						<span className="relative">
							<Rows3 className="h-4 w-4 text-red-500" />
						</span>
					</Item>
					<Item label="Delete this column" onClick={() => editor?.chain().focus().deleteColumn().run()}>
						<Columns3 className="h-4 w-4 text-red-500" />
					</Item>
					<Item label="Delete table" onClick={() => editor?.chain().focus().deleteTable().run()}>
						<Trash2 className="h-4 w-4 text-red-500" />
					</Item>
				</>
			)}
		</>
	);
};
