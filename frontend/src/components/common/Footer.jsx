import { Link } from "react-router-dom";

export const Footer = () => (
  <footer data-testid="site-footer" className="mx-auto max-w-5xl px-5 pb-8 pt-2 text-center text-xs text-slate-600">
    <Link to="/about" data-testid="footer-about-link" className="inline-flex min-h-[48px] items-center px-3 font-semibold text-[#1D4ED8] underline underline-offset-4">About SolveNet</Link>
    <p>Independent prototype, not an official BMC service.</p>
  </footer>
);
