import type { ComponentProps, ReactNode } from "react";

type TextInputProps = Omit<ComponentProps<"input">, "className"> & {
  className?: string;
  icon?: ReactNode;
  wrapperClassName?: string;
};

export function TextInput({
  className = "",
  icon,
  type = "text",
  wrapperClassName = "",
  ...props
}: TextInputProps) {
  return (
    <div className={`relative min-w-0 w-full ${wrapperClassName}`}>
      {icon && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 flex items-center text-muted"
        >
          {icon}
        </span>
      )}
      <input
        {...props}
        type={type}
        className={`underline-field block w-full min-w-0 border-0 border-b border-border bg-transparent py-2 text-sm text-foreground transition-colors placeholder:text-muted focus:border-b-accent focus:outline-none focus:ring-0 disabled:cursor-not-allowed disabled:opacity-60 ${icon ? "pl-8" : "px-0"} ${className}`}
      />
    </div>
  );
}
