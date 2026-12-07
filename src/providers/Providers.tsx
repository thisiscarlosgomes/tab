"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { applyDocumentTheme, isDinnerPath } from "@/lib/dinner/theme";
import { usePathname } from "next/navigation";
import { PrivyProvider } from "@privy-io/react-auth";
import { Toaster } from "sonner";
import { DinnerFrame } from "@/components/dinner/DinnerFrame";
import { PageSkeleton } from "@/components/dinner/PageSkeleton";
import { base } from "viem/chains";

function Providers({ children }: React.PropsWithChildren) {
  const pathname = usePathname();
  const dinnerMode = isDinnerPath(pathname);
  useLayoutEffect(() => {
    applyDocumentTheme(document, dinnerMode);
  }, [dinnerMode]);
  const [hasMounted, setHasMounted] = useState(false);

  useEffect(() => {
    setHasMounted(true);
  }, []);

  // Send public loading feedback in the initial HTML while auth initializes.
  // Never render authenticated children outside the identity provider.
  if (!hasMounted) return dinnerMode ? (
    <DinnerFrame pathname={pathname} landing name="Account">
      <PageSkeleton />
    </DinnerFrame>
  ) : <div role="status" aria-label="Loading page">Loading…</div>;

  const content = (
    <>
      <Toaster
        theme={dinnerMode ? "dark" : undefined}
        richColors
        expand={false}
        position="top-center"
        offset={{ top: "20px" }}
        mobileOffset={{
          top: "calc(env(safe-area-inset-top) + 72px)",
        }}
        toastOptions={{
          classNames: {
            toast:
              "w-fit max-w-[calc(100vw-32px)] rounded-full px-4 py-3",
            content: "px-0",
            title: "text-sm",
            description: "text-sm",
          },
        }}
      />
      {children}
    </>
  );

  return (
    <PrivyProvider
      appId={process.env.NEXT_PUBLIC_PRIVY_APP_ID!}
      config={{
        loginMethods: ["twitter"],
        externalWallets: {
          disableAllExternalWallets: true,
        },
        embeddedWallets: {
          ethereum: {
            createOnLogin: "off",
          },
        },
        appearance: {
          accentColor: dinnerMode ? "#F1F1F1" : "#fff",
          theme: dinnerMode ? "#1B1B1B" : "#19191E",
          landingHeader: "Welcome to tab",
        },
        defaultChain: base,
        supportedChains: [base],
      }}
    >
      {content}
    </PrivyProvider>
  );
}

export { Providers };
