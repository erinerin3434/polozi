import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium select-none transition-[background,color,box-shadow,transform] duration-150 active:translate-y-px disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-ink text-white hover:bg-ink-2 shadow-[inset_0_-2px_0_rgb(0_0_0/0.25)]",
        signal: "bg-signal text-ink hover:bg-[#ffc21a] shadow-[inset_0_-2px_0_rgb(0_0_0/0.15)]",
        outline: "border border-line-strong bg-surface text-ink hover:border-ink hover:bg-paper",
        ghost: "text-ink-2 hover:bg-sunken hover:text-ink",
        danger: "bg-stop text-white hover:bg-[#a8261f]",
        link: "text-sign underline-offset-4 hover:underline px-0 h-auto",
        inverse: "bg-white text-ink hover:bg-paper",
      },
      size: {
        sm: "h-8 px-3 text-sm rounded-sm",
        md: "h-10 px-4 text-[15px] rounded-sm",
        lg: "h-12 px-5 text-base rounded-md",
        icon: "size-10 rounded-sm",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export function Button({ className, variant, size, asChild, ...props }: ButtonProps) {
  const Comp = asChild ? Slot.Root : "button";
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
