import { Link } from "react-router-dom";
import { LanguageSwitcher } from "@/components/common/LanguageSwitcher";
import { BrandLogo } from "@/components/common/BrandLogo";
import { LoginWaves } from "@/components/common/LoginArt";

export function AuthShell({ logoTestId, top = false, children }) {
  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-gradient-to-br from-[#F3FAF6] via-[#F5FAFD] to-[#EEF8F2]">
      <LoginWaves />
      <header className="relative z-10 flex items-center justify-between gap-3 px-4 py-4 sm:px-8">
        <Link to="/" data-testid={logoTestId}><BrandLogo /></Link>
        <LanguageSwitcher />
      </header>
      <main className={`relative z-10 flex flex-1 justify-center px-4 pb-10 pt-2 ${top ? "items-start" : "items-center"}`}>{children}</main>
    </div>
  );
}
