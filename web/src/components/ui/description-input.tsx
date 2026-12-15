import type { ComponentProps } from "react";

type DescriptionInputProps = ComponentProps<"textarea">;

export function DescriptionInput({
  className = "",
  ...props
}: DescriptionInputProps) {
  return (
    <textarea
      {...props}
      className={`underline-field w-full min-w-0 resize-y border-0 border-b border-border bg-transparent px-0 py-2 text-sm leading-relaxed text-foreground transition-colors placeholder:text-muted focus:border-b-accent focus:outline-none focus:ring-0 disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
    />
  );
}
