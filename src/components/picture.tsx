import Image, { type StaticImageData } from "next/image";

type Props = { src: StaticImageData; className?: string; preload?: boolean };

// The drawings in src/images are already small, so they are served as they are.
// They only decorate what the words next to them say, so screen readers skip them.
export function Picture({ src, className, preload }: Props) {
  return <Image src={src} alt="" unoptimized preload={preload} className={className} />;
}
