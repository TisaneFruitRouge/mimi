import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from "lucide-react"
import { useAppearance } from "@/features/appearance/appearance"
import { Toaster as Sonner, type ToasterProps } from "sonner"

const Toaster = ({ ...props }: ToasterProps) => {
  const { scheme } = useAppearance()
  return (
    <Sonner
      theme={scheme}
      className="toaster group"
      toastOptions={{
        classNames: {
          toast: "!shadow-[var(--shadow-float)] backdrop-blur-xl !text-[14px] !gap-2.5 !px-4 !py-3.5",
          description: "!text-muted-foreground",
          actionButton: "!rounded-[8px] !bg-foreground !text-background !font-medium",
        },
      }}
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={
        {
          "--normal-bg": "var(--material-thick)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "transparent",
          "--border-radius": "16px",
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster }
