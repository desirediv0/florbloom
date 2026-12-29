// Rich text editor for blog posts, built with the Tiptap shadcn components from
// https://tiptap.niazmorshed.dev (toolbar-provider, starter-kit toolbars, image + image placeholder).
import { useEffect } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import { Table } from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableHeader from "@tiptap/extension-table-header";
import TableCell from "@tiptap/extension-table-cell";

import { ImageExtension } from "@/components/extensions/image";
import { ImagePlaceholder } from "@/components/extensions/image-placeholder";
import { ToolbarProvider } from "@/components/toolbars/toolbar-provider";
import { BoldToolbar } from "@/components/toolbars/bold";
import { ItalicToolbar } from "@/components/toolbars/italic";
import { StrikeThroughToolbar } from "@/components/toolbars/strikethrough";
import { CodeToolbar } from "@/components/toolbars/code";
import { HeadingToolbar } from "@/components/toolbars/heading";
import { BulletListToolbar } from "@/components/toolbars/bullet-list";
import { OrderedListToolbar } from "@/components/toolbars/ordered-list";
import { BlockquoteToolbar } from "@/components/toolbars/blockquote";
import { CodeBlockToolbar } from "@/components/toolbars/code-block";
import { HorizontalRuleToolbar } from "@/components/toolbars/horizontal-rule";
import { HardBreakToolbar } from "@/components/toolbars/hard-break";
import { LinkToolbar } from "@/components/toolbars/link";
import { TableToolbar } from "@/components/toolbars/table";
import { ImagePlaceholderToolbar } from "@/components/toolbars/image-placeholder-toolbar";
import { UndoToolbar } from "@/components/toolbars/undo";
import { RedoToolbar } from "@/components/toolbars/redo";
import { Separator } from "@/components/ui/separator";
import { TooltipProvider } from "@/components/ui/tooltip";

interface TiptapEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  disabled?: boolean;
}

const Sep = () => <Separator orientation="vertical" className="mx-1 h-6" />;

export function TiptapEditor({ value, onChange, placeholder = "Start writing your post…", disabled }: TiptapEditorProps) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3, 4], HTMLAttributes: { class: "tiptap-heading" } },
        orderedList: { HTMLAttributes: { class: "list-decimal" } },
        bulletList: { HTMLAttributes: { class: "list-disc" } },
        code: { HTMLAttributes: { class: "bg-accent rounded-md p-1" } },
        horizontalRule: { HTMLAttributes: { class: "my-2" } },
        codeBlock: { HTMLAttributes: { class: "bg-primary text-primary-foreground p-2 text-sm rounded-md p-1" } },
      }),
      Underline,
      Link.configure({ openOnClick: false, autolink: true, HTMLAttributes: { rel: "noopener noreferrer", target: "_blank" } }),
      Placeholder.configure({ placeholder }),
      ImageExtension,
      ImagePlaceholder,
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content: value || "",
    editable: !disabled,
    editorProps: { attributes: { class: "blog-editor min-h-[360px] px-5 py-4 focus:outline-none" } },
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? "" : editor.getHTML()),
  });

  // Load a post that arrives after the editor was created (edit page)
  useEffect(() => {
    if (editor && value !== editor.getHTML() && !editor.isFocused) {
      editor.commands.setContent(value || "", false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, editor]);

  useEffect(() => {
    editor?.setEditable(!disabled);
  }, [disabled, editor]);

  if (!editor) return null;

  return (
    <TooltipProvider delayDuration={200}>
      <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
        <ToolbarProvider editor={editor}>
          <div className="flex flex-wrap items-center gap-0.5 border-b border-[#E5E7EB] bg-[#F9FAFB] px-2 py-1.5">
            <UndoToolbar />
            <RedoToolbar />
            <Sep />
            <BoldToolbar />
            <ItalicToolbar />
            <StrikeThroughToolbar />
            <CodeToolbar />
            <Sep />
            <HeadingToolbar />
            <Sep />
            <BulletListToolbar />
            <OrderedListToolbar />
            <BlockquoteToolbar />
            <CodeBlockToolbar />
            <HorizontalRuleToolbar />
            <HardBreakToolbar />
            <Sep />
            <LinkToolbar />
            <ImagePlaceholderToolbar />
            <TableToolbar />
          </div>
        </ToolbarProvider>
        <EditorContent editor={editor} />
      </div>
    </TooltipProvider>
  );
}
