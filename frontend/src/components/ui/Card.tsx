import type { HTMLAttributes, ReactNode } from "react";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  padding?: boolean;
}

export function Card({
  children,
  padding = true,
  className = "",
  ...rest
}: CardProps) {
  return (
    <div
      className={`rounded-lg border border-border bg-surface shadow-card
        ${padding ? "p-6" : ""} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

interface CardHeaderProps {
  title: string;
  action?: ReactNode;
}

export function CardHeader({ title, action }: CardHeaderProps) {
  return (
    <div className="mb-4 flex items-center justify-between">
      <h3 className="text-h4 font-semibold text-text-primary">{title}</h3>
      {action}
    </div>
  );
}
