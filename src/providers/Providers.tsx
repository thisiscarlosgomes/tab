"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { applyDocumentTheme, isDinnerPath } from "@/lib/dinner/theme";
import { usePathname } from "next/navigation";
import { PrivyProvider } from "@privy-io/react-auth";
import { Toaster } from "sonner";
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

  if (!hasMounted) return null;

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
