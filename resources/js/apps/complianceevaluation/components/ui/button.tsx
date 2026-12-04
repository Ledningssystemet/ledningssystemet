import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";
import "../../../../components/ui/ui.css";

const buttonVariants = cva(
  "ls-button whitespace-nowrap text-sm transition-colors disabled:pointer-events-none [&_svg]:pointer-events-none [&_svg]:h-4 [&_svg]:w-4 [&_svg]:shrink-0 me-2",
  {
    variants: {
      variant: {
        default: "ls-button-primary",
        destructive: "ls-button-danger",
        outline: "ls-button-outline",
        secondary: "ls-button-outline",
        ghost: "ls-button-ghost",
        link: "ls-button-ghost underline-offset-4 hover:underline",
      },
      size: {
        default: "",
        sm: "text-xs",
        lg: "min-h-10 px-8",
        icon: "w-9 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  ),
);
Button.displayName = "Button";

export { Button, buttonVariants };
