import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import { getGoSendFlatFee } from "@/lib/shipping";
import { DirectCheckoutView } from "@/components/checkout/DirectCheckoutView";

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login?callbackUrl=/checkout&reason=checkout");
  }

  const gosendFlatFee = getGoSendFlatFee();

  return <DirectCheckoutView gosendFlatFee={gosendFlatFee} />;
}
