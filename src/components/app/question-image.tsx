import { Sign, isSignImage } from "@/components/brand/signs";
import { SUPABASE_URL } from "@/lib/env";
import { cn } from "@/lib/utils";

export function QuestionImage({ path, className, alt = "" }: { path: string | null; className?: string; alt?: string }) {
  if (!path) return null;
  if (isSignImage(path)) {
    return <Sign sign={path.slice(5) as never} className={cn("size-24 sm:size-28", className)} title={alt || undefined} />;
  }
  const src = path.startsWith("http") ? path : `${SUPABASE_URL}/storage/v1/object/public/question-media/${path}`;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} loading="lazy" decoding="async" className={cn("max-h-64 w-auto rounded-sm border border-line object-contain", className)} />;
}
