import { ThemeShell } from "@oku/ui";
import type { ReactElement, ReactNode } from "react";
import { Suspense } from "react";
import { LibraryRail } from "@/components/library-rail";

interface AdminLayoutProps {
  children: ReactNode;
}

const AdminLayout = ({ children }: AdminLayoutProps): ReactElement => (
  <ThemeShell
    title="Digital Library"
    rail={
      <Suspense fallback={<nav aria-label="Library" className="flex flex-col" />}>
        <LibraryRail />
      </Suspense>
    }
  >
    {children}
  </ThemeShell>
);

export default AdminLayout;
