import fs from "node:fs";
import path from "node:path";
import { StorefrontView } from "@/components/storefront/StorefrontView";

export default function HomePage() {
  const imagesDir = path.join(process.cwd(), "public", "images");
  const hasLightClay = fs.existsSync(path.join(imagesDir, "hero-clay-light.webp"));
  const hasDarkClay = fs.existsSync(path.join(imagesDir, "hero-clay-dark.webp"));

  return <StorefrontView hasLightClay={hasLightClay} hasDarkClay={hasDarkClay} />;
}
